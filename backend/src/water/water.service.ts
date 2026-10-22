import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';
import { NotificationCategory } from '../notifications/notifications.constants';
import {
  WaterLogEntity,
  WaterDailySummary,
  WaterDayHistory,
  WaterReminderSettings,
} from './entities/water-log.entity';
import { LogWaterDto } from './dto/log-water.dto';
import { WaterReminderDto } from './dto/water-reminder.dto';
import * as crypto from 'crypto';

@Injectable()
export class WaterService {
  private readonly logger = new Logger(WaterService.name);

  // In-memory resilient stores for offline development resilience
  private memoryWaterLogs = new Map<string, WaterLogEntity>();
  private memoryUserTargets = new Map<string, number>();
  private memoryReminderSettings = new Map<string, WaterReminderSettings>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
  ) {}

  /**
   * Helper to get user's daily water target (default 2500 ml)
   */
  async getDailyTarget(userId: string): Promise<number> {
    if (this.prisma.isConnected) {
      try {
        const pref = await this.prisma.userPreference.findUnique({
          where: { userId },
          select: { dailyWaterTargetMl: true },
        });
        if (pref && pref.dailyWaterTargetMl) {
          return pref.dailyWaterTargetMl;
        }
      } catch (err: any) {
        this.logger.warn(`Prisma getDailyTarget error: ${err.message}. Using memory target.`);
      }
    }

    return this.memoryUserTargets.get(userId) || 2500;
  }

  // ===========================================================================
  // 1. GET TODAY'S WATER TRACKING SUMMARY & METRICS
  // ===========================================================================
  async getTodaySummary(userId: string): Promise<WaterDailySummary> {
    const dailyTarget = await this.getDailyTarget(userId);

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    let todayLogs: WaterLogEntity[] = [];

    // Query Prisma PostgreSQL
    if (this.prisma.isConnected) {
      try {
        const dbLogs = await this.prisma.waterLog.findMany({
          where: {
            userId,
            loggedAt: {
              gte: startOfToday,
              lte: endOfToday,
            },
          },
          orderBy: { loggedAt: 'desc' },
        });

        todayLogs = dbLogs.map((l) => ({
          id: l.id,
          userId: l.userId,
          amountMl: l.amountMl,
          loggedAt: l.loggedAt.toISOString(),
          createdAt: l.createdAt.toISOString(),
        }));
      } catch (err: any) {
        this.logger.warn(`Prisma getTodayLogs error: ${err.message}. Using memory logs.`);
      }
    }

    if (todayLogs.length === 0) {
      todayLogs = Array.from(this.memoryWaterLogs.values())
        .filter((l) => l.userId === userId)
        .filter((l) => {
          const d = new Date(l.loggedAt);
          return d >= startOfToday && d <= endOfToday;
        })
        .sort((a, b) => new Date(b.loggedAt).getTime() - new Date(a.loggedAt).getTime());
    }

    // Compute metrics
    const currentIntake = todayLogs.reduce((sum, l) => sum + l.amountMl, 0);
    const remainingAmount = Math.max(0, dailyTarget - currentIntake);
    const percentage = dailyTarget > 0 ? Math.round((currentIntake / dailyTarget) * 100) : 0;
    const isTargetMet = currentIntake >= dailyTarget;

    // Compute 7-day history
    const history7Days = await this.get7DaysHistory(userId, dailyTarget);

    // Get Reminder Settings
    const reminderSettings = await this.getReminderSettings(userId);

    return {
      dailyTarget,
      currentIntake,
      remainingAmount,
      percentage,
      isTargetMet,
      todayLogsCount: todayLogs.length,
      logs: todayLogs,
      history7Days,
      reminderSettings,
    };
  }

  /**
   * Helper to calculate 7-day intake history
   */
  private async get7DaysHistory(userId: string, targetMl: number): Promise<WaterDayHistory[]> {
    const days: WaterDayHistory[] = [];
    const now = new Date();

    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const start = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
      const end = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
      const dateStr = start.toISOString().slice(0, 10);
      const dayName = d.toLocaleDateString('en-US', { weekday: 'short' });

      let dayTotal = 0;

      if (this.prisma.isConnected) {
        try {
          const aggregate = await this.prisma.waterLog.aggregate({
            _sum: { amountMl: true },
            where: {
              userId,
              loggedAt: { gte: start, lte: end },
            },
          });
          dayTotal = aggregate._sum.amountMl || 0;
        } catch {
          // fallback to memory
        }
      }

      if (dayTotal === 0) {
        const memLogs = Array.from(this.memoryWaterLogs.values()).filter(
          (l) => l.userId === userId && new Date(l.loggedAt) >= start && new Date(l.loggedAt) <= end,
        );
        dayTotal = memLogs.reduce((acc, l) => acc + l.amountMl, 0);
      }

      days.push({
        date: dateStr,
        dayName,
        totalMl: dayTotal,
        targetMl,
        isMet: dayTotal >= targetMl,
        percentage: targetMl > 0 ? Math.round((dayTotal / targetMl) * 100) : 0,
      });
    }

    return days;
  }

  // ===========================================================================
  // 2. LOG WATER INTAKE
  // ===========================================================================
  async logIntake(userId: string, dto: LogWaterDto): Promise<WaterDailySummary> {
    const id = crypto.randomUUID();
    const loggedAtDate = dto.loggedAt ? new Date(dto.loggedAt) : new Date();
    const now = new Date();

    const entity: WaterLogEntity = {
      id,
      userId,
      amountMl: dto.amountMl,
      loggedAt: loggedAtDate.toISOString(),
      createdAt: now.toISOString(),
    };

    if (this.prisma.isConnected) {
      try {
        const dbLog = await this.prisma.waterLog.create({
          data: {
            id,
            userId,
            amountMl: dto.amountMl,
            loggedAt: loggedAtDate,
          },
        });
        entity.createdAt = dbLog.createdAt.toISOString();
        this.logger.log(`Logged ${dto.amountMl}ml water for user ${userId} in PostgreSQL`);
      } catch (err: any) {
        this.logger.warn(`Prisma logIntake error: ${err.message}. Using memory fallback.`);
      }
    }

    this.memoryWaterLogs.set(id, entity);

    return this.getTodaySummary(userId);
  }

  // ===========================================================================
  // 3. DELETE WATER LOG
  // ===========================================================================
  async deleteLog(userId: string, id: string): Promise<WaterDailySummary> {
    if (this.prisma.isConnected) {
      try {
        await this.prisma.waterLog.deleteMany({
          where: { id, userId },
        });
      } catch (err: any) {
        this.logger.warn(`Prisma deleteLog error: ${err.message}. Using memory fallback.`);
      }
    }

    const log = this.memoryWaterLogs.get(id);
    if (log && log.userId === userId) {
      this.memoryWaterLogs.delete(id);
    }
    return this.getTodaySummary(userId);
  }

  // ===========================================================================
  // 4. SET DAILY WATER TARGET
  // ===========================================================================
  async setDailyTarget(userId: string, dailyTargetMl: number): Promise<WaterDailySummary> {
    this.memoryUserTargets.set(userId, dailyTargetMl);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.userPreference.upsert({
          where: { userId },
          update: { dailyWaterTargetMl: dailyTargetMl },
          create: {
            userId,
            dailyWaterTargetMl: dailyTargetMl,
          },
        });
        this.logger.log(`Updated daily water target to ${dailyTargetMl}ml for user ${userId}`);
      } catch (err: any) {
        this.logger.warn(`Prisma setDailyTarget error: ${err.message}. Target set in memory.`);
      }
    }

    return this.getTodaySummary(userId);
  }

  // ===========================================================================
  // 5. GET WATER REMINDER SETTINGS
  // ===========================================================================
  async getReminderSettings(userId: string): Promise<WaterReminderSettings> {
    let enabled = true;
    let channel = 'IN_APP';
    let quietHoursEnabled = false;
    let quietHoursStart = '22:00';
    let quietHoursEnd = '07:00';

    if (this.prisma.isConnected) {
      try {
        const notifPref = await this.prisma.notificationPreference.findUnique({
          where: { userId },
        });
        if (notifPref) {
          enabled = notifPref.waterReminder;
          channel = notifPref.browserEnabled ? 'PUSH' : notifPref.emailEnabled ? 'EMAIL' : 'IN_APP';
          quietHoursEnabled = notifPref.quietHoursEnabled;
          quietHoursStart = notifPref.quietHoursStart || '22:00';
          quietHoursEnd = notifPref.quietHoursEnd || '07:00';
        }
      } catch {
        // fallback
      }
    }

    const memorySettings = this.memoryReminderSettings.get(userId);
    return {
      enabled: memorySettings !== undefined ? memorySettings.enabled : enabled,
      intervalMinutes: memorySettings?.intervalMinutes || 120,
      channel: memorySettings?.channel || channel,
      quietHoursEnabled,
      quietHoursStart,
      quietHoursEnd,
    };
  }

  // ===========================================================================
  // 6. UPDATE WATER REMINDER SETTINGS
  // ===========================================================================
  async updateReminderSettings(
    userId: string,
    dto: WaterReminderDto,
  ): Promise<WaterReminderSettings> {
    const intervalMinutes = dto.intervalMinutes || 120;
    const channel = dto.channel || 'IN_APP';

    const settings: WaterReminderSettings = {
      enabled: dto.enabled,
      intervalMinutes,
      channel,
    };

    this.memoryReminderSettings.set(userId, settings);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.notificationPreference.upsert({
          where: { userId },
          update: { waterReminder: dto.enabled },
          create: {
            userId,
            waterReminder: dto.enabled,
          },
        });
      } catch (err: any) {
        this.logger.warn(`Prisma updateReminderSettings error: ${err.message}`);
      }
    }

    // If enabled, schedule recurring water reminder in notifications system
    if (dto.enabled) {
      try {
        await this.notificationsService.scheduleRecurringReminder(userId, {
          category: NotificationCategory.WATER_REMINDER,
          title: 'Hydration Check 💧',
          message: `Time to drink a fresh glass of water! Stay energized and meet your daily hydration target.`,
          intervalMinutes,
        });
      } catch (err: any) {
        this.logger.warn(`Failed to schedule recurring water reminder job: ${err.message}`);
      }
    }

    return settings;
  }
}
