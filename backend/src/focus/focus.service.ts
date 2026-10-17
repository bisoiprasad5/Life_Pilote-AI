import {
  Injectable,
  Logger,
  NotFoundException,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { TaskStatusType } from '../tasks/dto/create-task.dto';
import { CreateFocusSessionDto } from './dto/create-focus-session.dto';
import { FocusFilterDto } from './dto/focus-filter.dto';
import {
  FocusSessionEntity,
  FocusTodayStats,
  FocusAnalytics,
  FocusType,
  DailyFocusTrend,
  TaskFocusDistribution,
  FocusTypeDistribution,
} from './entities/focus-session.entity';
import * as crypto from 'crypto';

@Injectable()
export class FocusService {
  private readonly logger = new Logger(FocusService.name);

  // In-memory fallback for resilience
  private memoryFocusSessions = new Map<string, FocusSessionEntity>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly tasksService?: TasksService,
  ) {}

  /**
   * Helper to format Prisma session into standard FocusSessionEntity
   */
  private formatSession(raw: any): FocusSessionEntity {
    return {
      id: raw.id,
      userId: raw.userId,
      taskId: raw.taskId || null,
      task: raw.task
        ? {
            id: raw.task.id,
            title: raw.task.title,
            priority: raw.task.priority,
            category: raw.task.category?.name || raw.task.taskCategory || 'OTHER',
            status: raw.task.status,
          }
        : null,
      focusType: raw.focusType as FocusType,
      durationMinutes: raw.durationMinutes,
      distractions: raw.distractions ?? 0,
      notes: raw.notes || null,
      startedAt: raw.startedAt instanceof Date ? raw.startedAt.toISOString() : raw.startedAt,
      completedAt: raw.completedAt instanceof Date ? raw.completedAt.toISOString() : raw.completedAt,
      createdAt: raw.createdAt instanceof Date ? raw.createdAt.toISOString() : (raw.createdAt || new Date().toISOString()),
    };
  }

  // ===========================================================================
  // 1. RECORD / LOG A FOCUS SESSION
  // ===========================================================================
  async recordSession(
    userId: string,
    dto: CreateFocusSessionDto,
  ): Promise<FocusSessionEntity> {
    const duration = Math.max(1, Math.round(dto.durationMinutes));
    const now = new Date();
    const completedAtDate = dto.completedAt ? new Date(dto.completedAt) : now;
    const startedAtDate = dto.startedAt
      ? new Date(dto.startedAt)
      : new Date(completedAtDate.getTime() - duration * 60 * 1000);

    const focusTypeInput = dto.focusType || 'POMODORO';

    // Prisma enum mapping: POMODORO, SHORT_BREAK, LONG_BREAK, DEEP_WORK
    const dbFocusType =
      focusTypeInput === 'CUSTOM'
        ? 'DEEP_WORK'
        : focusTypeInput;

    // Optional: If user marked task completed when focus finished
    if (dto.taskId && dto.markTaskCompleted && this.tasksService) {
      try {
        await this.tasksService.update(userId, dto.taskId, {
          status: TaskStatusType.COMPLETED,
        });
      } catch (err: any) {
        this.logger.warn(`Could not mark task ${dto.taskId} completed: ${err.message}`);
      }
    }

    // Try Prisma database first
    if (this.prisma.isConnected) {
      try {
        const created = await this.prisma.focusSession.create({
          data: {
            userId,
            taskId: dto.taskId || null,
            focusType: dbFocusType as any,
            durationMinutes: duration,
            distractions: dto.distractions || 0,
            notes: dto.notes || null,
            startedAt: startedAtDate,
            completedAt: completedAtDate,
          },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                priority: true,
                taskCategory: true,
                status: true,
              },
            },
          },
        });

        const formatted = this.formatSession(created);
        // If the original requested type was CUSTOM, maintain it in the entity response
        if (focusTypeInput === 'CUSTOM') {
          formatted.focusType = 'CUSTOM';
        }
        this.memoryFocusSessions.set(formatted.id, formatted);
        return formatted;
      } catch (err: any) {
        this.logger.warn(`Prisma focusSession create error: ${err.message}. Using memory fallback.`);
      }
    }

    // Fallback: In-memory store
    const id = crypto.randomUUID();
    let taskSummary = null;
    if (dto.taskId && this.tasksService) {
      try {
        const found = await this.tasksService.findById(userId, dto.taskId);
        if (found) {
          taskSummary = {
            id: found.id,
            title: found.title,
            priority: found.priority,
            category: found.category,
            status: found.status,
          };
        }
      } catch {
        // ignore
      }
    }

    const session: FocusSessionEntity = {
      id,
      userId,
      taskId: dto.taskId || null,
      task: taskSummary,
      focusType: focusTypeInput,
      durationMinutes: duration,
      distractions: dto.distractions || 0,
      notes: dto.notes || null,
      startedAt: startedAtDate.toISOString(),
      completedAt: completedAtDate.toISOString(),
      createdAt: now.toISOString(),
    };

    this.memoryFocusSessions.set(id, session);
    return session;
  }

  // ===========================================================================
  // 2. GET USER FOCUS SESSIONS (HISTORY)
  // ===========================================================================
  async getSessions(
    userId: string,
    filter?: FocusFilterDto,
  ): Promise<{ sessions: FocusSessionEntity[]; total: number; page: number; totalPages: number }> {
    const limit = Math.max(1, Math.min(100, filter?.limit || 50));
    const page = Math.max(1, filter?.page || 1);
    const skip = (page - 1) * limit;

    if (this.prisma.isConnected) {
      try {
        const whereClause: any = { userId };
        if (filter?.taskId) {
          whereClause.taskId = filter.taskId;
        }
        if (filter?.from || filter?.to) {
          whereClause.startedAt = {};
          if (filter.from) whereClause.startedAt.gte = new Date(filter.from);
          if (filter.to) whereClause.startedAt.lte = new Date(filter.to);
        }

        const [total, sessions] = await Promise.all([
          this.prisma.focusSession.count({ where: whereClause }),
          this.prisma.focusSession.findMany({
            where: whereClause,
            orderBy: { startedAt: 'desc' },
            skip,
            take: limit,
            include: {
              task: {
                select: {
                  id: true,
                  title: true,
                  priority: true,
                  taskCategory: true,
                  status: true,
                },
              },
            },
          }),
        ]);

        return {
          sessions: sessions.map((s) => this.formatSession(s)),
          total,
          page,
          totalPages: Math.ceil(total / limit) || 1,
        };
      } catch (err: any) {
        this.logger.warn(`Prisma getSessions error: ${err.message}. Using memory fallback.`);
      }
    }

    // In-memory fallback
    let userSessions = Array.from(this.memoryFocusSessions.values()).filter(
      (s) => s.userId === userId,
    );

    if (filter?.taskId) {
      userSessions = userSessions.filter((s) => s.taskId === filter.taskId);
    }
    if (filter?.from) {
      const fromTime = new Date(filter.from).getTime();
      userSessions = userSessions.filter((s) => new Date(s.startedAt).getTime() >= fromTime);
    }
    if (filter?.to) {
      const toTime = new Date(filter.to).getTime();
      userSessions = userSessions.filter((s) => new Date(s.startedAt).getTime() <= toTime);
    }

    userSessions.sort(
      (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
    );

    const total = userSessions.length;
    const paginated = userSessions.slice(skip, skip + limit);

    return {
      sessions: paginated,
      total,
      page,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // ===========================================================================
  // 3. GET TODAY'S FOCUS STATS & METRICS
  // ===========================================================================
  async getTodayStats(userId: string): Promise<FocusTodayStats> {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    let todaySessions: FocusSessionEntity[] = [];

    if (this.prisma.isConnected) {
      try {
        const raw = await this.prisma.focusSession.findMany({
          where: {
            userId,
            startedAt: {
              gte: startOfToday,
              lte: endOfToday,
            },
          },
          orderBy: { startedAt: 'desc' },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                priority: true,
                taskCategory: true,
                status: true,
              },
            },
          },
        });
        todaySessions = raw.map((s) => this.formatSession(s));
      } catch (err: any) {
        this.logger.warn(`Prisma getTodayStats error: ${err.message}. Using memory fallback.`);
      }
    }

    if (todaySessions.length === 0) {
      todaySessions = Array.from(this.memoryFocusSessions.values()).filter((s) => {
        if (s.userId !== userId) return false;
        const d = new Date(s.startedAt);
        return d >= startOfToday && d <= endOfToday;
      });
      todaySessions.sort(
        (a, b) => new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime(),
      );
    }

    // Tally metrics
    let todayMinutes = 0;
    let completedSessions = 0;
    let breakMinutes = 0;
    let totalDistractions = 0;

    for (const session of todaySessions) {
      totalDistractions += session.distractions || 0;
      if (session.focusType === 'SHORT_BREAK' || session.focusType === 'LONG_BREAK') {
        breakMinutes += session.durationMinutes;
      } else {
        // Pomodoro, Deep Work, Custom focus
        todayMinutes += session.durationMinutes;
        completedSessions += 1;
      }
    }

    // Calculate current streak in days
    const currentStreak = await this.calculateStreak(userId);

    return {
      todayMinutes,
      completedSessions,
      todayTargetMinutes: 120, // 2 hours default daily focus target
      breakMinutes,
      totalDistractions,
      currentStreak,
      sessions: todaySessions,
    };
  }

  // ===========================================================================
  // 4. GET ANALYTICS & INSIGHTS (CONNECTED TO LIFE-PILOT ANALYTICS)
  // ===========================================================================
  async getAnalytics(userId: string): Promise<FocusAnalytics> {
    const now = new Date();
    const sevenDaysAgo = new Date(now);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    let allSessions: FocusSessionEntity[] = [];

    if (this.prisma.isConnected) {
      try {
        const raw = await this.prisma.focusSession.findMany({
          where: { userId },
          orderBy: { startedAt: 'desc' },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                priority: true,
                taskCategory: true,
                status: true,
              },
            },
          },
        });
        allSessions = raw.map((s) => this.formatSession(s));
      } catch (err: any) {
        this.logger.warn(`Prisma getAnalytics error: ${err.message}. Using memory fallback.`);
      }
    }

    if (allSessions.length === 0) {
      allSessions = Array.from(this.memoryFocusSessions.values()).filter(
        (s) => s.userId === userId,
      );
    }

    // Filter to focus-only sessions (exclude breaks for productivity focus time)
    const focusSessions = allSessions.filter(
      (s) => s.focusType !== 'SHORT_BREAK' && s.focusType !== 'LONG_BREAK',
    );

    const totalFocusMinutes = focusSessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const totalFocusHours = Math.round((totalFocusMinutes / 60) * 10) / 10;
    const completedSessionsCount = focusSessions.length;
    const averageSessionDuration =
      completedSessionsCount > 0 ? Math.round(totalFocusMinutes / completedSessionsCount) : 25;

    const totalDistractions = allSessions.reduce((acc, s) => acc + (s.distractions || 0), 0);
    const zeroDistractionSessions = focusSessions.filter((s) => (s.distractions || 0) === 0).length;
    const distractionFreePercentage =
      completedSessionsCount > 0
        ? Math.round((zeroDistractionSessions / completedSessionsCount) * 100)
        : 100;

    // 7-Day Trend
    const dailyFocusTrend: DailyFocusTrend[] = [];
    const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    for (let i = 6; i >= 0; i--) {
      const targetDate = new Date(now);
      targetDate.setDate(targetDate.getDate() - i);
      const dateStr = targetDate.toISOString().split('T')[0];
      const dayName = dayNames[targetDate.getDay()];

      const sessionsOnDate = focusSessions.filter((s) => {
        const sessionDate = new Date(s.startedAt).toISOString().split('T')[0];
        return sessionDate === dateStr;
      });

      const dayMins = sessionsOnDate.reduce((acc, s) => acc + s.durationMinutes, 0);

      dailyFocusTrend.push({
        date: dateStr,
        dayName,
        focusMinutes: dayMins,
        sessionsCount: sessionsOnDate.length,
      });
    }

    // Task and Category Distribution
    const taskMap = new Map<string, { taskId: string; taskTitle: string; category: string; focusMinutes: number; sessionsCount: number }>();

    for (const s of focusSessions) {
      const key = s.taskId || 'unassigned';
      const title = s.task?.title || (s.taskId ? 'Associated Task' : 'General Focus');
      const cat = s.task?.category || 'DEEP_WORK';

      if (!taskMap.has(key)) {
        taskMap.set(key, {
          taskId: key,
          taskTitle: title,
          category: cat,
          focusMinutes: 0,
          sessionsCount: 0,
        });
      }
      const item = taskMap.get(key)!;
      item.focusMinutes += s.durationMinutes;
      item.sessionsCount += 1;
    }

    const taskDistribution: TaskFocusDistribution[] = Array.from(taskMap.values())
      .map((item) => ({
        ...item,
        percentage: totalFocusMinutes > 0 ? Math.round((item.focusMinutes / totalFocusMinutes) * 100) : 0,
      }))
      .sort((a, b) => b.focusMinutes - a.focusMinutes)
      .slice(0, 5);

    // Focus Type Distribution
    const typeCounts: Record<string, { minutes: number; count: number }> = {
      POMODORO: { minutes: 0, count: 0 },
      SHORT_BREAK: { minutes: 0, count: 0 },
      LONG_BREAK: { minutes: 0, count: 0 },
      DEEP_WORK: { minutes: 0, count: 0 },
      CUSTOM: { minutes: 0, count: 0 },
    };

    for (const s of allSessions) {
      const t = s.focusType || 'POMODORO';
      if (!typeCounts[t]) {
        typeCounts[t] = { minutes: 0, count: 0 };
      }
      typeCounts[t].minutes += s.durationMinutes;
      typeCounts[t].count += 1;
    }

    const focusTypeDistribution: FocusTypeDistribution[] = Object.entries(typeCounts)
      .filter(([_, val]) => val.count > 0)
      .map(([type, val]) => ({
        type: type as FocusType,
        minutes: val.minutes,
        count: val.count,
      }));

    // Productivity Score (0 - 100)
    // Based on consistency, completed sessions, and distraction-free %
    const streak = await this.calculateStreak(userId);
    const streakScore = Math.min(30, streak * 5); // up to 30 pts
    const volumeScore = Math.min(40, (totalFocusMinutes / 600) * 40); // up to 40 pts for 10 hours
    const distractionScore = Math.round((distractionFreePercentage / 100) * 30); // up to 30 pts
    const productivityScore = Math.min(100, Math.max(20, Math.round(streakScore + volumeScore + distractionScore)));

    return {
      totalFocusMinutes,
      totalFocusHours,
      completedSessionsCount,
      averageSessionDuration,
      totalDistractions,
      distractionFreePercentage,
      currentStreakDays: streak,
      dailyFocusTrend,
      taskDistribution,
      focusTypeDistribution,
      productivityScore,
    };
  }

  // ===========================================================================
  // 5. DELETE A SESSION
  // ===========================================================================
  async deleteSession(userId: string, id: string): Promise<boolean> {
    if (this.prisma.isConnected) {
      try {
        const found = await this.prisma.focusSession.findUnique({
          where: { id },
        });
        if (!found) {
          throw new NotFoundException(`Focus session with ID ${id} not found`);
        }
        if (found.userId !== userId) {
          throw new ForbiddenException('You do not have permission to delete this session');
        }

        await this.prisma.focusSession.delete({
          where: { id },
        });
        this.memoryFocusSessions.delete(id);
        return true;
      } catch (err: any) {
        if (err instanceof NotFoundException || err instanceof ForbiddenException) throw err;
        this.logger.warn(`Prisma deleteSession error: ${err.message}`);
      }
    }

    const memSession = this.memoryFocusSessions.get(id);
    if (!memSession) {
      throw new NotFoundException(`Focus session with ID ${id} not found`);
    }
    if (memSession.userId !== userId) {
      throw new ForbiddenException('You do not have permission to delete this session');
    }
    this.memoryFocusSessions.delete(id);
    return true;
  }

  // ===========================================================================
  // HELPER: CALCULATE CONSECUTIVE FOCUS STREAK
  // ===========================================================================
  private async calculateStreak(userId: string): Promise<number> {
    let datesWithFocus = new Set<string>();

    if (this.prisma.isConnected) {
      try {
        const sessions = await this.prisma.focusSession.findMany({
          where: {
            userId,
            focusType: { in: ['POMODORO', 'DEEP_WORK'] },
          },
          select: { startedAt: true },
        });
        sessions.forEach((s) => {
          datesWithFocus.add(new Date(s.startedAt).toISOString().split('T')[0]);
        });
      } catch {
        // fallback
      }
    }

    if (datesWithFocus.size === 0) {
      Array.from(this.memoryFocusSessions.values())
        .filter((s) => s.userId === userId && s.focusType !== 'SHORT_BREAK' && s.focusType !== 'LONG_BREAK')
        .forEach((s) => {
          datesWithFocus.add(new Date(s.startedAt).toISOString().split('T')[0]);
        });
    }

    if (datesWithFocus.size === 0) return 0;

    let streak = 0;
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0];

    // Check if user has focused today
    let checkDate = new Date(now);
    if (!datesWithFocus.has(todayStr)) {
      // Check if streak is still alive from yesterday
      checkDate.setDate(checkDate.getDate() - 1);
      const yesterdayStr = checkDate.toISOString().split('T')[0];
      if (!datesWithFocus.has(yesterdayStr)) {
        return 0;
      }
    }

    // Count backwards
    while (true) {
      const dateKey = checkDate.toISOString().split('T')[0];
      if (datesWithFocus.has(dateKey)) {
        streak++;
        checkDate.setDate(checkDate.getDate() - 1);
      } else {
        break;
      }
    }

    return streak;
  }
}
