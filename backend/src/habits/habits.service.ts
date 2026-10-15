import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHabitDto, HabitFrequencyDto } from './dto/create-habit.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { LogHabitDto } from './dto/log-habit.dto';
import { QueryHabitsDto } from './dto/query-habits.dto';
import {
  HabitEntity,
  HabitLogEntity,
  HabitStatsSummary,
} from './entities/habit.entity';
import * as crypto from 'crypto';

@Injectable()
export class HabitsService {
  private readonly logger = new Logger(HabitsService.name);

  // In-memory fallback stores for offline/local resilience
  private memoryHabits = new Map<string, any>();
  private memoryLogs = new Map<string, HabitLogEntity>(); // key: `${habitId}_${dateStr}`

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Helper: Normalize date to YYYY-MM-DD midnight
   */
  private normalizeDateKey(d?: string | Date): string {
    const dt = d ? new Date(d) : new Date();
    return dt.toISOString().split('T')[0];
  }

  /**
   * Helper: Compute consecutive streaks and consistency metrics from habit logs
   */
  private computeMetrics(
    habit: any,
    logs: HabitLogEntity[],
    targetDateStr: string = this.normalizeDateKey(),
  ): {
    currentStreak: number;
    bestStreak: number;
    isCompletedToday: boolean;
    todayCompletedCount: number;
    weeklyConsistency: number;
    monthlyConsistency: number;
    weekLogs: boolean[];
  } {
    // Map logs by date
    const logMap = new Map<string, HabitLogEntity>();
    for (const log of logs) {
      logMap.set(log.date.slice(0, 10), log);
    }

    const todayLog = logMap.get(targetDateStr);
    const isCompletedToday = !!(todayLog && todayLog.completedCount >= (habit.targetCount || 1));
    const todayCompletedCount = todayLog ? todayLog.completedCount : 0;

    // 1. Calculate Current Streak (consecutive days backward from today or yesterday)
    let currentStreak = 0;
    const refDate = new Date(`${targetDateStr}T00:00:00.000Z`);

    // Check today first; if not done today, start checking from yesterday
    let checkDate = new Date(refDate);
    const todayStr = checkDate.toISOString().slice(0, 10);
    const doneToday = logMap.has(todayStr) && (logMap.get(todayStr)!.completedCount >= (habit.targetCount || 1));

    if (doneToday) {
      currentStreak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      // If not done today, check if yesterday was done (active streak)
      checkDate.setDate(checkDate.getDate() - 1);
    }

    while (true) {
      const dStr = checkDate.toISOString().slice(0, 10);
      const l = logMap.get(dStr);
      if (l && l.completedCount >= (habit.targetCount || 1)) {
        currentStreak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    // 2. Calculate Best Streak across all logs
    const sortedDates = Array.from(logMap.keys())
      .filter((k) => logMap.get(k)!.completedCount >= (habit.targetCount || 1))
      .sort();

    let bestStreak = Math.max(habit.bestStreak || 0, currentStreak);
    let tempStreak = 0;
    let prevDt: Date | null = null;

    for (const dStr of sortedDates) {
      const curDt = new Date(`${dStr}T00:00:00.000Z`);
      if (!prevDt) {
        tempStreak = 1;
      } else {
        const diffDays = Math.round((curDt.getTime() - prevDt.getTime()) / (1000 * 3600 * 24));
        if (diffDays === 1) {
          tempStreak++;
        } else if (diffDays > 1) {
          tempStreak = 1;
        }
      }
      prevDt = curDt;
      if (tempStreak > bestStreak) bestStreak = tempStreak;
    }

    // 3. Weekly Consistency (past 7 days)
    let weekHits = 0;
    const weekLogs: boolean[] = [];
    // Current week Monday through Sunday
    const nowDt = new Date(`${targetDateStr}T00:00:00.000Z`);
    const dayOfWeek = nowDt.getUTCDay(); // 0 is Sunday, 1 is Monday
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(nowDt);
    monday.setDate(monday.getDate() + mondayOffset);

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(d.getDate() + i);
      const dStr = d.toISOString().slice(0, 10);
      const l = logMap.get(dStr);
      const hit = !!(l && l.completedCount >= (habit.targetCount || 1));
      weekLogs.push(hit);
      if (hit) weekHits++;
    }
    const weeklyConsistency = Math.round((weekHits / 7) * 100);

    // 4. Monthly Consistency (past 30 days)
    let monthHits = 0;
    for (let i = 0; i < 30; i++) {
      const d = new Date(refDate);
      d.setDate(d.getDate() - i);
      const dStr = d.toISOString().slice(0, 10);
      const l = logMap.get(dStr);
      if (l && l.completedCount >= (habit.targetCount || 1)) {
        monthHits++;
      }
    }
    const monthlyConsistency = Math.round((monthHits / 30) * 100);

    return {
      currentStreak,
      bestStreak,
      isCompletedToday,
      todayCompletedCount,
      weeklyConsistency,
      monthlyConsistency,
      weekLogs,
    };
  }

  /**
   * Format habit entity with dynamic metrics
   */
  private formatHabitEntity(habit: any, logs: HabitLogEntity[], targetDateStr?: string): HabitEntity {
    const metrics = this.computeMetrics(habit, logs, targetDateStr);
    return {
      id: habit.id,
      userId: habit.userId,
      title: habit.title,
      description: habit.description || null,
      frequency: habit.frequency || 'DAILY',
      targetCount: habit.targetCount || 1,
      unit: habit.unit || 'times',
      color: habit.color || 'blue',
      icon: habit.icon || 'Flame',
      reminderTime: habit.reminderTime || null,
      currentStreak: metrics.currentStreak,
      bestStreak: metrics.bestStreak,
      isArchived: !!habit.isArchived,
      createdAt: habit.createdAt ? new Date(habit.createdAt).toISOString() : new Date().toISOString(),
      updatedAt: habit.updatedAt ? new Date(habit.updatedAt).toISOString() : new Date().toISOString(),
      isCompletedToday: metrics.isCompletedToday,
      todayCompletedCount: metrics.todayCompletedCount,
      weeklyConsistency: metrics.weeklyConsistency,
      monthlyConsistency: metrics.monthlyConsistency,
      weekLogs: metrics.weekLogs,
      recentLogs: logs.slice(0, 14),
    };
  }

  // ===========================================================================
  // 1. GET ALL HABITS
  // ===========================================================================
  async findAll(userId: string, query?: QueryHabitsDto): Promise<{ success: boolean; data: HabitEntity[] }> {
    const todayStr = this.normalizeDateKey();

    if (this.prisma.isConnected) {
      try {
        const whereClause: any = { userId };
        if (!query?.includeArchived) {
          whereClause.isArchived = false;
        }
        if (query?.frequency) {
          whereClause.frequency = query.frequency;
        }
        if (query?.search) {
          whereClause.title = { contains: query.search, mode: 'insensitive' };
        }

        const rawHabits = await this.prisma.habit.findMany({
          where: whereClause,
          include: {
            logs: {
              orderBy: { date: 'desc' },
              take: 60,
            },
          },
          orderBy: { createdAt: 'asc' },
        });

        const formatted = rawHabits.map((h) => {
          const logs: HabitLogEntity[] = h.logs.map((l) => ({
            id: l.id,
            habitId: l.habitId,
            date: l.date.toISOString().slice(0, 10),
            completedCount: l.completedCount,
            notes: l.notes,
            createdAt: l.createdAt.toISOString(),
          }));
          return this.formatHabitEntity(h, logs, todayStr);
        });

        return { success: true, data: formatted };
      } catch (err: any) {
        this.logger.warn(`Prisma findHabits error: ${err.message}. Using memory store.`);
      }
    }

    // Memory store fallback
    const userHabits = Array.from(this.memoryHabits.values()).filter((h) => {
      if (h.userId !== userId) return false;
      if (!query?.includeArchived && h.isArchived) return false;
      if (query?.frequency && h.frequency !== query.frequency) return false;
      if (query?.search && !h.title.toLowerCase().includes(query.search.toLowerCase())) return false;
      return true;
    });

    const formatted = userHabits.map((h) => {
      const logs = Array.from(this.memoryLogs.values())
        .filter((l) => l.habitId === h.id)
        .sort((a, b) => b.date.localeCompare(a.date));
      return this.formatHabitEntity(h, logs, todayStr);
    });

    return { success: true, data: formatted };
  }

  // ===========================================================================
  // 2. CREATE HABIT
  // ===========================================================================
  async create(userId: string, dto: CreateHabitDto): Promise<HabitEntity> {
    const id = crypto.randomUUID();
    const now = new Date();

    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.habit.create({
          data: {
            id,
            userId,
            title: dto.title,
            description: dto.description,
            frequency: (dto.frequency as any) || 'DAILY',
            targetCount: dto.targetCount || 1,
            unit: dto.unit || 'times',
            color: dto.color || 'blue',
            icon: dto.icon || 'Flame',
            currentStreak: 0,
            bestStreak: 0,
          },
          include: { logs: true },
        });
        return this.formatHabitEntity(created, []);
      } catch (err: any) {
        this.logger.warn(`Prisma createHabit error: ${err.message}. Using memory store.`);
      }
    }

    const memoryHabit = {
      id,
      userId,
      title: dto.title,
      description: dto.description || null,
      frequency: dto.frequency || 'DAILY',
      targetCount: dto.targetCount || 1,
      unit: dto.unit || 'times',
      color: dto.color || 'blue',
      icon: dto.icon || 'Flame',
      reminderTime: dto.reminderTime || null,
      currentStreak: 0,
      bestStreak: 0,
      isArchived: false,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    this.memoryHabits.set(id, memoryHabit);
    return this.formatHabitEntity(memoryHabit, []);
  }

  // ===========================================================================
  // 3. GET HABIT BY ID
  // ===========================================================================
  async findById(userId: string, id: string): Promise<HabitEntity> {
    if (this.prisma.isConnected) {
      try {
        const habit = await this.prisma.habit.findUnique({
          where: { id },
          include: { logs: { orderBy: { date: 'desc' } } },
        });
        if (!habit) throw new NotFoundException(`Habit with ID '${id}' not found`);
        if (habit.userId !== userId) throw new ForbiddenException('Access denied');

        const logs: HabitLogEntity[] = habit.logs.map((l) => ({
          id: l.id,
          habitId: l.habitId,
          date: l.date.toISOString().slice(0, 10),
          completedCount: l.completedCount,
          notes: l.notes,
          createdAt: l.createdAt.toISOString(),
        }));
        return this.formatHabitEntity(habit, logs);
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) throw err;
        this.logger.warn(`Prisma findHabitById error: ${err.message}. Using memory store.`);
      }
    }

    const memoryHabit = this.memoryHabits.get(id);
    if (!memoryHabit) throw new NotFoundException(`Habit with ID '${id}' not found`);
    if (memoryHabit.userId !== userId) throw new ForbiddenException('Access denied');

    const logs = Array.from(this.memoryLogs.values())
      .filter((l) => l.habitId === id)
      .sort((a, b) => b.date.localeCompare(a.date));

    return this.formatHabitEntity(memoryHabit, logs);
  }

  // ===========================================================================
  // 4. UPDATE HABIT
  // ===========================================================================
  async update(userId: string, id: string, dto: UpdateHabitDto): Promise<HabitEntity> {
    await this.findById(userId, id); // Verify ownership

    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.habit.update({
          where: { id },
          data: {
            ...(dto.title !== undefined ? { title: dto.title } : {}),
            ...(dto.description !== undefined ? { description: dto.description } : {}),
            ...(dto.frequency !== undefined ? { frequency: dto.frequency as any } : {}),
            ...(dto.targetCount !== undefined ? { targetCount: dto.targetCount } : {}),
            ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
            ...(dto.color !== undefined ? { color: dto.color } : {}),
            ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
            ...(dto.isArchived !== undefined ? { isArchived: dto.isArchived } : {}),
          },
          include: { logs: { orderBy: { date: 'desc' } } },
        });

        const logs: HabitLogEntity[] = updated.logs.map((l) => ({
          id: l.id,
          habitId: l.habitId,
          date: l.date.toISOString().slice(0, 10),
          completedCount: l.completedCount,
          notes: l.notes,
          createdAt: l.createdAt.toISOString(),
        }));
        return this.formatHabitEntity(updated, logs);
      } catch (err: any) {
        this.logger.warn(`Prisma updateHabit error: ${err.message}. Using memory store.`);
      }
    }

    const existing = this.memoryHabits.get(id);
    if (dto.title !== undefined) existing.title = dto.title;
    if (dto.description !== undefined) existing.description = dto.description;
    if (dto.frequency !== undefined) existing.frequency = dto.frequency;
    if (dto.targetCount !== undefined) existing.targetCount = dto.targetCount;
    if (dto.unit !== undefined) existing.unit = dto.unit;
    if (dto.color !== undefined) existing.color = dto.color;
    if (dto.icon !== undefined) existing.icon = dto.icon;
    if (dto.reminderTime !== undefined) existing.reminderTime = dto.reminderTime;
    if (dto.isArchived !== undefined) existing.isArchived = dto.isArchived;
    existing.updatedAt = new Date().toISOString();
    this.memoryHabits.set(id, existing);

    const logs = Array.from(this.memoryLogs.values())
      .filter((l) => l.habitId === id)
      .sort((a, b) => b.date.localeCompare(a.date));

    return this.formatHabitEntity(existing, logs);
  }

  // ===========================================================================
  // 5. DELETE HABIT
  // ===========================================================================
  async delete(userId: string, id: string): Promise<{ success: boolean; message: string }> {
    await this.findById(userId, id);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.habit.delete({ where: { id } });
        return { success: true, message: 'Habit deleted successfully' };
      } catch (err: any) {
        this.logger.warn(`Prisma deleteHabit error: ${err.message}. Using memory store.`);
      }
    }

    this.memoryHabits.delete(id);
    // Remove related logs
    for (const [k, l] of this.memoryLogs.entries()) {
      if (l.habitId === id) this.memoryLogs.delete(k);
    }
    return { success: true, message: 'Habit deleted successfully' };
  }

  // ===========================================================================
  // 6. TOGGLE DAILY COMPLETION / LOG HABIT
  // ===========================================================================
  async toggleDailyCompletion(
    userId: string,
    id: string,
    dto?: LogHabitDto,
  ): Promise<{ success: boolean; habit: HabitEntity; isCompleted: boolean }> {
    const habit = await this.findById(userId, id);
    const dateStr = this.normalizeDateKey(dto?.date);
    const dateObj = new Date(`${dateStr}T00:00:00.000Z`);

    if (this.prisma.isConnected) {
      try {
        const existingLog = await this.prisma.habitLog.findUnique({
          where: { habitId_date: { habitId: id, date: dateObj } },
        });

        let nextCompleted = false;
        if (dto?.completedCount !== undefined) {
          nextCompleted = dto.completedCount >= habit.targetCount;
          await this.prisma.habitLog.upsert({
            where: { habitId_date: { habitId: id, date: dateObj } },
            update: { completedCount: dto.completedCount, notes: dto.notes },
            create: {
              habitId: id,
              date: dateObj,
              completedCount: dto.completedCount,
              notes: dto.notes,
            },
          });
        } else if (existingLog && existingLog.completedCount >= habit.targetCount) {
          // Toggle OFF (delete or set to 0)
          nextCompleted = false;
          await this.prisma.habitLog.delete({
            where: { id: existingLog.id },
          });
        } else {
          // Toggle ON
          nextCompleted = true;
          await this.prisma.habitLog.upsert({
            where: { habitId_date: { habitId: id, date: dateObj } },
            update: { completedCount: habit.targetCount, notes: dto?.notes },
            create: {
              habitId: id,
              date: dateObj,
              completedCount: habit.targetCount,
              notes: dto?.notes,
            },
          });
        }

        // Fetch refreshed logs to recalculate streaks
        const allLogs = await this.prisma.habitLog.findMany({
          where: { habitId: id },
          orderBy: { date: 'desc' },
        });
        const logEntities: HabitLogEntity[] = allLogs.map((l) => ({
          id: l.id,
          habitId: l.habitId,
          date: l.date.toISOString().slice(0, 10),
          completedCount: l.completedCount,
          notes: l.notes,
          createdAt: l.createdAt.toISOString(),
        }));

        const metrics = this.computeMetrics(habit, logEntities, dateStr);

        // Update streaks in habit record
        await this.prisma.habit.update({
          where: { id },
          data: {
            currentStreak: metrics.currentStreak,
            bestStreak: metrics.bestStreak,
          },
        });

        const refreshed = await this.findById(userId, id);
        return { success: true, habit: refreshed, isCompleted: nextCompleted };
      } catch (err: any) {
        this.logger.warn(`Prisma toggleHabit error: ${err.message}. Using memory store.`);
      }
    }

    // Memory Store Toggle
    const logKey = `${id}_${dateStr}`;
    const existingLog = this.memoryLogs.get(logKey);
    let nextCompleted = false;

    if (dto?.completedCount !== undefined) {
      nextCompleted = dto.completedCount >= habit.targetCount;
      this.memoryLogs.set(logKey, {
        id: crypto.randomUUID(),
        habitId: id,
        date: dateStr,
        completedCount: dto.completedCount,
        notes: dto.notes || null,
        createdAt: new Date().toISOString(),
      });
    } else if (existingLog && existingLog.completedCount >= habit.targetCount) {
      // Toggle OFF
      nextCompleted = false;
      this.memoryLogs.delete(logKey);
    } else {
      // Toggle ON
      nextCompleted = true;
      this.memoryLogs.set(logKey, {
        id: crypto.randomUUID(),
        habitId: id,
        date: dateStr,
        completedCount: habit.targetCount,
        notes: dto?.notes || null,
        createdAt: new Date().toISOString(),
      });
    }

    const allLogs = Array.from(this.memoryLogs.values())
      .filter((l) => l.habitId === id)
      .sort((a, b) => b.date.localeCompare(a.date));

    const metrics = this.computeMetrics(habit, allLogs, dateStr);
    const memHabit = this.memoryHabits.get(id);
    if (memHabit) {
      memHabit.currentStreak = metrics.currentStreak;
      memHabit.bestStreak = metrics.bestStreak;
    }

    const formatted = this.formatHabitEntity(memHabit || habit, allLogs, dateStr);
    return { success: true, habit: formatted, isCompleted: nextCompleted };
  }

  // ===========================================================================
  // 7. GET HABIT DASHBOARD STATS SUMMARY
  // ===========================================================================
  async getStatsSummary(userId: string): Promise<{ success: boolean; data: HabitStatsSummary }> {
    const habitsResult = await this.findAll(userId);
    const habits = habitsResult.data || [];

    const totalHabits = habits.length;
    const completedToday = habits.filter((h) => h.isCompletedToday).length;
    const completionRate = totalHabits > 0 ? Math.round((completedToday / totalHabits) * 100) : 0;

    let totalWeekly = 0;
    let totalMonthly = 0;
    let longestStreak = 0;

    for (const h of habits) {
      totalWeekly += h.weeklyConsistency;
      totalMonthly += h.monthlyConsistency;
      if (h.currentStreak > longestStreak) longestStreak = h.currentStreak;
    }

    const avgWeekly = totalHabits > 0 ? Math.round(totalWeekly / totalHabits) : 0;
    const avgMonthly = totalHabits > 0 ? Math.round(totalMonthly / totalHabits) : 0;

    return {
      success: true,
      data: {
        totalHabits,
        completedTodayCount: completedToday,
        completionRateToday: completionRate,
        averageWeeklyConsistency: avgWeekly,
        averageMonthlyConsistency: avgMonthly,
        longestActiveStreak: longestStreak,
        totalCompletionsAllTime: habits.reduce((acc, h) => acc + (h.recentLogs?.length || 0), 0),
      },
    };
  }
}
