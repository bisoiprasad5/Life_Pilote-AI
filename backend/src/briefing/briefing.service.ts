import { Injectable, Logger, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { CalendarService } from '../calendar/calendar.service';
import { OllamaService } from '../ai/ollama.service';
import { UserService } from '../users/user.service';
import { MorningBriefingQueryDto, DismissBriefingDto } from './dto/morning-briefing.dto';
import {
  MorningBriefingResponse,
  BriefingPriorityItem,
  BriefingUpcomingItem,
} from './entities/morning-briefing.entity';
import { HabitsService } from '../habits/habits.service';
import { FocusService } from '../focus/focus.service';
import { StudyService } from '../study/study.service';
import {
  NightReviewQueryDto,
  RescheduleNightTasksDto,
  SaveNightReviewDto,
} from './dto/night-review.dto';
import {
  NightReviewResponse,
  NightReviewTaskItem,
  NightReviewStudyTime,
  NightReviewFocusTime,
  NightReviewHabitCompletion,
  NightReviewHabitItem,
  RescheduleResult,
  NightReviewRecordEntity,
} from './entities/night-review.entity';
import * as crypto from 'crypto';

@Injectable()
export class BriefingService {
  private readonly logger = new Logger(BriefingService.name);

  // In-memory dismissal tracking per user & date for offline/resilient storage
  private userDismissals = new Map<string, string>();
  // In-memory night reviews storage for offline/resilient storage
  private memoryNightReviews = new Map<string, NightReviewRecordEntity>();

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly tasksService?: TasksService,
    @Optional() private readonly calendarService?: CalendarService,
    @Optional() private readonly ollamaService?: OllamaService,
    @Optional() private readonly userService?: UserService,
    @Optional() private readonly habitsService?: HabitsService,
    @Optional() private readonly focusService?: FocusService,
    @Optional() private readonly studyService?: StudyService,
  ) {}

  /**
   * STEP 22: Generate Daily Morning Briefing using the user's actual database data
   */
  async getMorningBriefing(
    userId: string,
    query?: MorningBriefingQueryDto,
  ): Promise<MorningBriefingResponse> {
    const todayStr = query?.date || new Date().toISOString().split('T')[0];
    const isDismissed = this.userDismissals.get(userId) === todayStr;

    // 1. Fetch user's actual tasks from database / memory
    const [rawTasks, userProfile] = await Promise.all([
      this.fetchUserPendingTasks(userId, todayStr),
      this.fetchUserProfile(userId),
    ]);

    const userName = userProfile?.fullName?.split(' ')[0] || undefined;
    const greeting = userName ? `Good morning, ${userName}!` : 'Good morning!';

    // Format current date nicely (e.g. Wednesday, October 21)
    const todayDateObj = new Date(todayStr + 'T00:00:00');
    const formattedDate = todayDateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    // Priority weight helper: CRITICAL (4) > HIGH (3) > MEDIUM (2) > LOW (1)
    const priorityWeight = (p: string) => {
      switch ((p || '').toUpperCase()) {
        case 'CRITICAL':
          return 4;
        case 'HIGH':
          return 3;
        case 'MEDIUM':
          return 2;
        case 'LOW':
          return 1;
        default:
          return 0;
      }
    };

    // Sort raw tasks by priority weight descending, then by startTime ascending
    rawTasks.sort((a, b) => {
      const pDiff = priorityWeight(b.priority) - priorityWeight(a.priority);
      if (pDiff !== 0) return pDiff;
      if (a.startTime && b.startTime) return a.startTime.localeCompare(b.startTime);
      if (a.startTime) return -1;
      if (b.startTime) return 1;
      return 0;
    });

    // 2. Select Today's Priorities from actual user database tasks:
    // Priority 1: Important task (CRITICAL priority first, then highest remaining priority)
    // Priority 2: Study task (Category STUDY or exam/coursework)
    // Priority 3: Project task (Category WORK/PROJECT or next substantial task)
    const usedTaskIds = new Set<string>();

    // 2a. Find Important Task
    let importantTask = rawTasks.find((t) => t.priority === 'CRITICAL' && !usedTaskIds.has(t.id));
    if (!importantTask) {
      importantTask = rawTasks.find((t) => t.priority === 'HIGH' && !usedTaskIds.has(t.id));
    }
    if (!importantTask && rawTasks.length > 0) {
      importantTask = rawTasks.find((t) => !usedTaskIds.has(t.id)) || rawTasks[0];
    }
    if (importantTask) usedTaskIds.add(importantTask.id);

    // 2b. Find Study Task
    let studyTask = rawTasks.find((t) => {
      const cat = (t.category?.name || t.taskCategory || t.category || '').toUpperCase();
      const title = (t.title || '').toLowerCase();
      return (
        !usedTaskIds.has(t.id) &&
        (cat === 'STUDY' || title.includes('study') || title.includes('exam') || title.includes('course'))
      );
    });
    // Fallback if no study-specific task exists: select next highest priority
    if (!studyTask) {
      studyTask = rawTasks.find((t) => !usedTaskIds.has(t.id));
    }
    if (studyTask) usedTaskIds.add(studyTask.id);

    // 2c. Find Project Task
    let projectTask = rawTasks.find((t) => {
      const cat = (t.category?.name || t.taskCategory || t.category || '').toUpperCase();
      const title = (t.title || '').toLowerCase();
      return (
        !usedTaskIds.has(t.id) &&
        (cat === 'WORK' || title.includes('project') || title.includes('deploy') || title.includes('rfc') || title.includes('architecture'))
      );
    });
    // Fallback if no work/project-specific task exists: select next available task
    if (!projectTask) {
      projectTask = rawTasks.find((t) => !usedTaskIds.has(t.id));
    }
    if (projectTask) usedTaskIds.add(projectTask.id);

    // Format priority items
    const priority1Item: BriefingPriorityItem | null = importantTask
      ? this.toPriorityItem(importantTask, 'important')
      : null;

    const priority2Item: BriefingPriorityItem | null = studyTask
      ? this.toPriorityItem(studyTask, 'study')
      : null;

    const priority3Item: BriefingPriorityItem | null = projectTask
      ? this.toPriorityItem(projectTask, 'project')
      : null;

    const prioritiesList: BriefingPriorityItem[] = [
      priority1Item,
      priority2Item,
      priority3Item,
    ].filter(Boolean) as BriefingPriorityItem[];

    // 3. Build "Upcoming" schedule (Time + task)
    const upcoming: BriefingUpcomingItem[] = await this.buildUpcomingSchedule(
      userId,
      todayStr,
      rawTasks,
    );

    // 4. Generate AI recommendation explaining why the first recommended task is important
    const aiRecommendation = await this.generateAiRecommendation(
      priority1Item,
      rawTasks.length,
    );

    return {
      greeting,
      userName,
      date: formattedDate,
      priorities: {
        importantTask: priority1Item,
        studyTask: priority2Item,
        projectTask: priority3Item,
      },
      prioritiesList,
      upcoming,
      aiRecommendation,
      isDismissed,
      totalPendingCount: rawTasks.length,
    };
  }

  /**
   * Dismiss the morning briefing for the given date
   */
  async dismissBriefing(
    userId: string,
    dto?: DismissBriefingDto,
  ): Promise<{ success: boolean; date: string; message: string }> {
    const date = dto?.date || new Date().toISOString().split('T')[0];
    this.userDismissals.set(userId, date);

    if (this.prisma.isConnected) {
      try {
        await this.prisma.userPreference.upsert({
          where: { userId },
          update: { morningBriefingEnabled: false },
          create: { userId, morningBriefingEnabled: false },
        });
      } catch (err: any) {
        this.logger.warn(`Failed to persist dismissal in UserPreference: ${err.message}`);
      }
    }

    return {
      success: true,
      date,
      message: 'Morning briefing dismissed for today',
    };
  }

  /**
   * Reset / re-enable morning briefing dismissal
   */
  async resetDismissal(userId: string): Promise<{ success: boolean; message: string }> {
    this.userDismissals.delete(userId);
    return {
      success: true,
      message: 'Morning briefing restored',
    };
  }

  // ===========================================================================
  // HELPER: FETCH USER PENDING TASKS FROM DATABASE / MEMORY
  // ===========================================================================
  private async fetchUserPendingTasks(userId: string, todayStr: string): Promise<any[]> {
    if (this.prisma.isConnected) {
      try {
        const tasks = await this.prisma.task.findMany({
          where: {
            userId,
            status: { notIn: ['COMPLETED', 'CANCELLED', 'ARCHIVED'] },
          },
          include: { category: true },
          orderBy: [
            { priority: 'desc' },
            { dueDate: 'asc' },
            { startTime: 'asc' },
            { createdAt: 'desc' },
          ],
        });
        if (tasks && tasks.length > 0) return tasks;
      } catch (err: any) {
        this.logger.warn(`Prisma fetchUserPendingTasks error: ${err.message}. Checking TasksService.`);
      }
    }

    if (this.tasksService) {
      try {
        const res = await this.tasksService.findAll(userId, { limit: 100 });
        if (res && res.data) {
          const pending = res.data.filter(
            (t: any) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED' && t.status !== 'ARCHIVED',
          );
          if (pending.length > 0) return pending;
        }
      } catch (err: any) {
        this.logger.warn(`TasksService findAll error: ${err.message}`);
      }
    }

    return [];
  }

  // ===========================================================================
  // HELPER: FETCH USER PROFILE
  // ===========================================================================
  private async fetchUserProfile(userId: string): Promise<any | null> {
    if (this.prisma.isConnected) {
      try {
        return await this.prisma.user.findUnique({
          where: { id: userId },
          select: { fullName: true, email: true },
        });
      } catch {}
    }
    if (this.userService) {
      try {
        return await this.userService.findById(userId);
      } catch {}
    }
    return null;
  }

  // ===========================================================================
  // HELPER: FORMAT PRIORITY ITEM
  // ===========================================================================
  private toPriorityItem(
    t: any,
    role: 'important' | 'study' | 'project',
  ): BriefingPriorityItem {
    return {
      id: t.id,
      title: t.title,
      category: t.category?.name || t.taskCategory || t.category || 'GENERAL',
      priority: t.priority || 'MEDIUM',
      startTime: t.startTime || null,
      estimatedMinutes: t.estimatedMinutes || t.estimatedDuration || null,
      dueDate: t.dueDate || t.date || null,
      role,
    };
  }

  // ===========================================================================
  // HELPER: BUILD CHRONOLOGICAL UPCOMING SCHEDULE (Time + task)
  // ===========================================================================
  private async buildUpcomingSchedule(
    userId: string,
    todayStr: string,
    tasks: any[],
  ): Promise<BriefingUpcomingItem[]> {
    const list: BriefingUpcomingItem[] = [];

    // Filter tasks that have startTime or are for today
    const timedTasks = tasks.filter((t) => t.startTime && t.startTime.includes(':'));

    for (const t of timedTasks) {
      list.push({
        time: this.formatTimeDisplay(t.startTime),
        task: t.title,
        taskId: t.id,
        category: t.category?.name || t.taskCategory || t.category || 'WORK',
        priority: t.priority || 'MEDIUM',
      });
    }

    // If fewer than 2 timed tasks, add untimed high priority tasks with reasonable morning slots
    if (list.length < 2) {
      const untimed = tasks.filter((t) => !t.startTime);
      const defaultTimes = ['09:00', '11:30', '14:00', '16:30'];
      let timeIdx = 0;

      for (const t of untimed) {
        if (list.some((item) => item.taskId === t.id)) continue;
        list.push({
          time: this.formatTimeDisplay(defaultTimes[timeIdx % defaultTimes.length]),
          task: t.title,
          taskId: t.id,
          category: t.category?.name || t.taskCategory || t.category || 'GENERAL',
          priority: t.priority || 'MEDIUM',
        });
        timeIdx++;
        if (list.length >= 4) break;
      }
    }

    // Sort upcoming items chronologically by 24h representation
    list.sort((a, b) => {
      const parseMinutes = (tm: string) => {
        const clean = tm.replace(/\s*(AM|PM)/i, '');
        const [h, m] = clean.split(':').map(Number);
        const isPm = /PM/i.test(tm);
        const isAm = /AM/i.test(tm);
        let hr = h;
        if (isPm && hr < 12) hr += 12;
        if (isAm && hr === 12) hr = 0;
        return hr * 60 + (m || 0);
      };
      return parseMinutes(a.time) - parseMinutes(b.time);
    });

    return list;
  }

  // Format "09:30" to "09:30 AM", "14:00" to "02:00 PM"
  private formatTimeDisplay(timeStr: string): string {
    if (!timeStr) return '09:00 AM';
    if (timeStr.includes('AM') || timeStr.includes('PM')) return timeStr;

    const parts = timeStr.split(':');
    let h = parseInt(parts[0], 10);
    const m = parts[1] || '00';
    if (isNaN(h)) return '09:00 AM';

    const ampm = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    const padH = displayH < 10 ? `0${displayH}` : `${displayH}`;
    return `${padH}:${m} ${ampm}`;
  }

  // ===========================================================================
  // HELPER: GENERATE AI RECOMMENDATION
  // Explain why the first recommended task is important
  // ===========================================================================
  private async generateAiRecommendation(
    importantTask: BriefingPriorityItem | null,
    totalPending: number,
  ): Promise<{
    recommendedTaskId?: string;
    recommendedTaskTitle?: string;
    explanation: string;
  }> {
    if (!importantTask) {
      return {
        explanation:
          'You currently have no pending tasks in your schedule. Add your core objectives or generate a balanced schedule with the AI Daily Planner to kick off your day.',
      };
    }

    // Dynamic explanation based on the task's actual priority, category, and cognitive flow
    let urgencyFactor = '';
    if (importantTask.priority === 'CRITICAL' || importantTask.priority === 'HIGH') {
      urgencyFactor = `It carries ${importantTask.priority} priority, making it your highest leverage commitment.`;
    } else {
      urgencyFactor = 'It represents your foundational objective for today.';
    }

    const durationText = importantTask.estimatedMinutes
      ? ` Allocating a focused ${importantTask.estimatedMinutes}-minute block first thing capitalizes on morning cognitive freshness.`
      : ' Tackling it early creates psychological momentum and prevents downstream stress.';

    const timeWindowText = importantTask.startTime
      ? ` Scheduled at ${this.formatTimeDisplay(importantTask.startTime)}, starting promptly ensures your subsequent calendar commitments remain protected.`
      : ' Completing this before midday insulates your focus against afternoon meeting fatigue.';

    const explanation = `Starting with "${importantTask.title}" is your most important task today. ${urgencyFactor}${durationText}${timeWindowText}`;

    // If local Ollama is available, try enriching explanation
    if (this.ollamaService) {
      try {
        const prompt = `You are LifePilot morning AI briefing assistant. Explain in 2 concise, motivating sentences why the user should prioritize the following task first today.
Task: "${importantTask.title}"
Priority: ${importantTask.priority}
Category: ${importantTask.category}

Explain why this first recommended task is important.`;
        const res = await this.ollamaService.chat([
          { role: 'user', content: prompt },
        ]);
        if (res.reply && res.reply.trim().length > 20) {
          return {
            recommendedTaskId: importantTask.id,
            recommendedTaskTitle: importantTask.title,
            explanation: res.reply.trim(),
          };
        }
      } catch (err: any) {
        this.logger.debug(`Ollama recommendation fallback: ${err.message}`);
      }
    }

    return {
      recommendedTaskId: importantTask.id,
      recommendedTaskTitle: importantTask.title,
      explanation,
    };
  }

  // ===========================================================================
  // STEP 23: NIGHT REVIEW - END OF DAY WORKFLOW & ANALYTICS PERSISTENCE
  // ===========================================================================

  /**
   * Generates the end-of-day Night Review:
   * - Completed tasks
   * - Missed tasks
   * - Study time
   * - Focus time
   * - Habit completion
   * - Tomorrow's important tasks
   * - "What would you like to move to tomorrow?"
   */
  async getNightReview(
    userId: string,
    query?: NightReviewQueryDto,
  ): Promise<NightReviewResponse> {
    const todayStr = query?.date || new Date().toISOString().split('T')[0];

    // Calculate tomorrow's date safely in UTC
    const [y, m, d] = todayStr.split('-').map(Number);
    const tomorrowDateUtc = new Date(Date.UTC(y, m - 1, d + 1));
    const tomorrowStr = tomorrowDateUtc.toISOString().split('T')[0];

    const todayDateObj = new Date(`${todayStr}T12:00:00Z`);
    const tomorrowDateObj = new Date(`${tomorrowStr}T12:00:00Z`);

    const formattedToday = todayDateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    const formattedTomorrow = tomorrowDateObj.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
    });

    // Fetch user profile for greeting
    const userProfile = await this.fetchUserProfile(userId);
    const userName = userProfile?.fullName?.split(' ')[0] || undefined;
    const greeting = userName ? `Good evening, ${userName}!` : 'Good evening!';

    // Priority weight helper
    const priorityWeight = (p: string) => {
      switch ((p || '').toUpperCase()) {
        case 'CRITICAL':
          return 4;
        case 'HIGH':
          return 3;
        case 'MEDIUM':
          return 2;
        case 'LOW':
          return 1;
        default:
          return 0;
      }
    };

    // Parallel fetch: all tasks, focus stats, habit stats
    const [allTasks, focusSessions, userHabits] = await Promise.all([
      this.fetchAllUserTasks(userId),
      this.fetchUserFocusSessions(userId, todayStr),
      this.fetchUserHabitsWithLogs(userId, todayStr),
    ]);

    // 1. COMPLETED TASKS TODAY
    const completedTasksRaw = allTasks.filter((t) => {
      if (t.status !== 'COMPLETED') return false;
      const compDate = t.completedAt ? String(t.completedAt).slice(0, 10) : null;
      const taskDate = t.date ? (typeof t.date === 'string' ? t.date.slice(0, 10) : new Date(t.date).toISOString().slice(0, 10)) : null;
      const dueDate = t.dueDate ? (typeof t.dueDate === 'string' ? t.dueDate.slice(0, 10) : new Date(t.dueDate).toISOString().slice(0, 10)) : null;
      return compDate === todayStr || taskDate === todayStr || dueDate === todayStr;
    });

    const completedTasks: NightReviewTaskItem[] = completedTasksRaw.map((t) =>
      this.toNightReviewTaskItem(t),
    );

    // 2. MISSED TASKS TODAY (scheduled for today or past due, but not completed/cancelled)
    const missedTasksRaw = allTasks.filter((t) => {
      if (t.status === 'COMPLETED' || t.status === 'CANCELLED' || t.status === 'ARCHIVED') return false;
      const taskDate = t.date ? (typeof t.date === 'string' ? t.date.slice(0, 10) : new Date(t.date).toISOString().slice(0, 10)) : null;
      const dueDate = t.dueDate ? (typeof t.dueDate === 'string' ? t.dueDate.slice(0, 10) : new Date(t.dueDate).toISOString().slice(0, 10)) : null;
      const isToday = taskDate === todayStr || dueDate === todayStr;
      const isPastDue = (taskDate && taskDate < todayStr) || (dueDate && dueDate < todayStr);
      return isToday || isPastDue;
    });

    // Sort missed tasks: highest priority first
    missedTasksRaw.sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority));
    const missedTasks: NightReviewTaskItem[] = missedTasksRaw.map((t) =>
      this.toNightReviewTaskItem(t),
    );

    // 3. FOCUS TIME TODAY
    const deepFocusSessions = focusSessions.filter(
      (s) => s.focusType !== 'SHORT_BREAK' && s.focusType !== 'LONG_BREAK',
    );
    const focusMinutes = deepFocusSessions.reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const deepWorkMinutes = deepFocusSessions
      .filter((s) => s.focusType === 'DEEP_WORK')
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);
    const distractions = deepFocusSessions.reduce((acc, s) => acc + (s.distractions || 0), 0);

    const focusTime: NightReviewFocusTime = {
      minutes: focusMinutes,
      formatted: this.formatMinutes(focusMinutes),
      completedSessionsCount: deepFocusSessions.length,
      deepWorkMinutes,
      distractions,
    };

    // 4. STUDY TIME TODAY
    // Study focus sessions + completed tasks categorized as STUDY
    const focusStudyMinutes = deepFocusSessions
      .filter((s) => {
        const cat = (s.task?.taskCategory || s.task?.category?.name || s.task?.category || '').toUpperCase();
        const notes = (s.notes || '').toLowerCase();
        return cat === 'STUDY' || notes.includes('study') || notes.includes('exam');
      })
      .reduce((acc, s) => acc + (s.durationMinutes || 0), 0);

    const studyTasksMinutes = completedTasksRaw
      .filter((t) => {
        const cat = (t.taskCategory || t.category?.name || t.category || '').toUpperCase();
        const title = (t.title || '').toLowerCase();
        return cat === 'STUDY' || title.includes('study') || title.includes('exam');
      })
      .reduce((acc, t) => acc + (t.actualMinutes || t.estimatedMinutes || 45), 0);

    const totalStudyMinutes = focusStudyMinutes + studyTasksMinutes;
    const studyTime: NightReviewStudyTime = {
      minutes: totalStudyMinutes,
      formatted: this.formatMinutes(totalStudyMinutes),
      focusStudyMinutes,
      studyTasksMinutes,
      sessionsCount: deepFocusSessions.filter((s) => {
        const cat = (s.task?.taskCategory || s.task?.category?.name || s.task?.category || '').toUpperCase();
        return cat === 'STUDY';
      }).length,
    };

    // 5. HABIT COMPLETION TODAY
    const totalHabits = userHabits.length;
    const completedHabits = userHabits.filter((h) => h.isCompleted).length;
    const completionRate =
      totalHabits > 0 ? Math.round((completedHabits / totalHabits) * 100) : 0;

    const habitCompletion: NightReviewHabitCompletion = {
      totalHabits,
      completedHabits,
      completionRate,
      habits: userHabits,
    };

    // 6. TOMORROW'S IMPORTANT TASKS
    const tomorrowTasksRaw = allTasks.filter((t) => {
      if (t.status === 'COMPLETED' || t.status === 'CANCELLED' || t.status === 'ARCHIVED') return false;
      const taskDate = t.date ? (typeof t.date === 'string' ? t.date.slice(0, 10) : new Date(t.date).toISOString().slice(0, 10)) : null;
      const dueDate = t.dueDate ? (typeof t.dueDate === 'string' ? t.dueDate.slice(0, 10) : new Date(t.dueDate).toISOString().slice(0, 10)) : null;
      return taskDate === tomorrowStr || dueDate === tomorrowStr;
    });

    tomorrowTasksRaw.sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority));
    const tomorrowImportantTasks: NightReviewTaskItem[] = tomorrowTasksRaw.map((t) =>
      this.toNightReviewTaskItem(t),
    );

    // Existing review for today if previously saved
    const existingReview =
      (await this.fetchExistingNightReview(userId, todayStr)) ||
      this.memoryNightReviews.get(`${userId}_${todayStr}`) ||
      null;

    return {
      date: todayStr,
      formattedDate: formattedToday,
      greeting,
      userName,
      completedTasks,
      completedTasksCount: completedTasks.length,
      missedTasks,
      missedTasksCount: missedTasks.length,
      studyTime,
      focusTime,
      habitCompletion,
      tomorrowImportantTasks,
      tomorrowDate: tomorrowStr,
      tomorrowFormattedDate: formattedTomorrow,
      reschedulePrompt: 'What would you like to move to tomorrow?',
      existingReview,
    };
  }

  /**
   * Reschedules selected missed tasks to tomorrow with mandatory confirmation
   */
  async rescheduleTasksToTomorrow(
    userId: string,
    dto: RescheduleNightTasksDto,
  ): Promise<RescheduleResult> {
    const todayStr = new Date().toISOString().split('T')[0];
    const [y, m, d] = todayStr.split('-').map(Number);
    const tomorrowDateUtc = new Date(Date.UTC(y, m - 1, d + 1));
    const defaultTomorrowStr = tomorrowDateUtc.toISOString().split('T')[0];
    const tomorrowStr = dto.targetDate || defaultTomorrowStr;

    const taskIds = dto.taskIds || [];

    if (taskIds.length === 0) {
      return {
        success: true,
        requiresConfirmation: false,
        rescheduledCount: 0,
        rescheduledTasks: [],
        message: 'No tasks selected to move to tomorrow',
        targetDate: tomorrowStr,
      };
    }

    // STRICT SAFETY REQUIREMENT: Must require confirmation before rescheduling!
    if (!dto.confirmed) {
      return {
        success: false,
        requiresConfirmation: true,
        rescheduledCount: 0,
        rescheduledTasks: [],
        message: 'Confirmation required before rescheduling tasks to tomorrow',
        prompt: `Are you sure you want to move ${taskIds.length} selected task(s) to tomorrow (${tomorrowStr})?`,
        targetDate: tomorrowStr,
      };
    }

    // Confirmation received! Move tasks to tomorrow
    const allTasks = await this.fetchAllUserTasks(userId);
    const tasksToMove = allTasks.filter((t) => taskIds.includes(t.id));

    const updatedTasks: NightReviewTaskItem[] = [];
    for (const t of tasksToMove) {
      const updated = await this.updateTaskDate(userId, t.id, tomorrowStr);
      if (updated) {
        updatedTasks.push(this.toNightReviewTaskItem(updated));
      }
    }

    return {
      success: true,
      requiresConfirmation: false,
      rescheduledCount: updatedTasks.length,
      rescheduledTasks: updatedTasks,
      message: `Successfully moved ${updatedTasks.length} task(s) to tomorrow (${tomorrowStr})`,
      targetDate: tomorrowStr,
    };
  }

  /**
   * Store Night Review record for analytics persistence
   */
  async saveNightReview(
    userId: string,
    dto: SaveNightReviewDto,
  ): Promise<NightReviewRecordEntity> {
    const todayStr = dto.date || new Date().toISOString().split('T')[0];
    const recordId = `review_${userId}_${todayStr}_${Date.now()}`;

    const record: NightReviewRecordEntity = {
      id: recordId,
      userId,
      date: todayStr,
      completedTasksCount: dto.completedTasksCount ?? 0,
      missedTasksCount: dto.missedTasksCount ?? 0,
      rescheduledTasksCount: dto.rescheduledTasksCount ?? 0,
      rescheduledTaskIds: dto.rescheduledTaskIds || [],
      studyMinutes: dto.studyMinutes ?? 0,
      focusMinutes: dto.focusMinutes ?? 0,
      habitCompletedCount: dto.habitCompletedCount ?? 0,
      habitTotalCount: dto.habitTotalCount ?? 0,
      habitCompletionRate: dto.habitCompletionRate ?? 0,
      notes: dto.notes || null,
      reflection: dto.reflection || null,
      mood: dto.mood || null,
      data: dto.data || null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    if (this.prisma.isConnected) {
      try {
        await (this.prisma as any).nightReview.upsert({
          where: { userId_date: { userId, date: todayStr } },
          update: {
            completedTasksCount: record.completedTasksCount,
            missedTasksCount: record.missedTasksCount,
            rescheduledTasksCount: record.rescheduledTasksCount,
            rescheduledTaskIds: record.rescheduledTaskIds,
            studyMinutes: record.studyMinutes,
            focusMinutes: record.focusMinutes,
            habitCompletedCount: record.habitCompletedCount,
            habitTotalCount: record.habitTotalCount,
            habitCompletionRate: record.habitCompletionRate,
            notes: record.notes,
            reflection: record.reflection,
            mood: record.mood,
            data: record.data,
            updatedAt: new Date(),
          },
          create: {
            userId,
            date: todayStr,
            completedTasksCount: record.completedTasksCount,
            missedTasksCount: record.missedTasksCount,
            rescheduledTasksCount: record.rescheduledTasksCount,
            rescheduledTaskIds: record.rescheduledTaskIds,
            studyMinutes: record.studyMinutes,
            focusMinutes: record.focusMinutes,
            habitCompletedCount: record.habitCompletedCount,
            habitTotalCount: record.habitTotalCount,
            habitCompletionRate: record.habitCompletionRate,
            notes: record.notes,
            reflection: record.reflection,
            mood: record.mood,
            data: record.data,
          },
        });
      } catch (err: any) {
        this.logger.warn(`Prisma saveNightReview error: ${err.message}. Using resilient memory store.`);
      }
    }

    this.memoryNightReviews.set(`${userId}_${todayStr}`, record);
    return record;
  }

  /**
   * Returns Night Review history and recap statistics for analytics
   */
  async getNightReviewAnalytics(userId: string): Promise<any> {
    let reviews: NightReviewRecordEntity[] = [];

    if (this.prisma.isConnected) {
      try {
        const raw = await (this.prisma as any).nightReview.findMany({
          where: { userId },
          orderBy: { date: 'desc' },
          take: 30,
        });
        if (raw && raw.length > 0) {
          reviews = raw.map((r: any) => ({
            ...r,
            createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : r.createdAt,
            updatedAt: r.updatedAt instanceof Date ? r.updatedAt.toISOString() : r.updatedAt,
          }));
        }
      } catch (err: any) {
        this.logger.warn(`Prisma getNightReviewAnalytics error: ${err.message}. Using memory fallback.`);
      }
    }

    if (reviews.length === 0) {
      reviews = Array.from(this.memoryNightReviews.values())
        .filter((r) => r.userId === userId)
        .sort((a, b) => b.date.localeCompare(a.date));
    }

    const totalReviews = reviews.length;
    const totalStudyMinutes = reviews.reduce((acc, r) => acc + (r.studyMinutes || 0), 0);
    const totalFocusMinutes = reviews.reduce((acc, r) => acc + (r.focusMinutes || 0), 0);
    const totalRescheduled = reviews.reduce((acc, r) => acc + (r.rescheduledTasksCount || 0), 0);
    const avgHabitRate =
      totalReviews > 0
        ? Math.round(
            reviews.reduce((acc, r) => acc + (r.habitCompletionRate || 0), 0) / totalReviews,
          )
        : 0;

    return {
      totalReviews,
      totalStudyHours: Math.round((totalStudyMinutes / 60) * 10) / 10,
      totalFocusHours: Math.round((totalFocusMinutes / 60) * 10) / 10,
      totalRescheduledTasks: totalRescheduled,
      averageHabitCompletionRate: avgHabitRate,
      reviews,
    };
  }

  // ===========================================================================
  // PRIVATE HELPERS FOR DATA FETCHING & TRANSFORMATIONS
  // ===========================================================================

  private async fetchAllUserTasks(userId: string): Promise<any[]> {
    if (this.prisma.isConnected) {
      try {
        const tasks = await this.prisma.task.findMany({
          where: { userId },
          include: { category: true },
          orderBy: [{ createdAt: 'desc' }],
        });
        if (tasks && tasks.length > 0) return tasks;
      } catch (err: any) {
        this.logger.warn(`Prisma fetchAllUserTasks error: ${err.message}. Checking TasksService.`);
      }
    }

    if (this.tasksService) {
      try {
        const res = await this.tasksService.findAll(userId, { limit: 200 });
        if (res && res.data) {
          return res.data;
        }
      } catch (err: any) {
        this.logger.warn(`TasksService fetchAllUserTasks fallback error: ${err.message}`);
      }
    }

    return [];
  }

  private async updateTaskDate(userId: string, taskId: string, newDateStr: string): Promise<any> {
    const targetDateObj = new Date(`${newDateStr}T00:00:00.000Z`);
    const targetDueDateObj = new Date(`${newDateStr}T23:59:59.000Z`);

    if (this.prisma.isConnected) {
      try {
        const updated = await this.prisma.task.update({
          where: { id: taskId },
          data: {
            date: targetDateObj,
            dueDate: targetDueDateObj,
            status: 'TODO',
          },
          include: { category: true },
        });
        return updated;
      } catch (err: any) {
        this.logger.warn(`Prisma updateTaskDate error: ${err.message}. Using TasksService.`);
      }
    }

    if (this.tasksService) {
      try {
        const updated = await this.tasksService.update(userId, taskId, {
          date: newDateStr,
          dueDate: `${newDateStr}T23:59:59.000Z`,
          status: 'TODO' as any,
        });
        return updated;
      } catch (err: any) {
        this.logger.warn(`TasksService updateTaskDate fallback error: ${err.message}`);
      }
    }

    return null;
  }

  private async fetchUserFocusSessions(userId: string, dateStr: string): Promise<any[]> {
    if (this.focusService) {
      try {
        const stats = await this.focusService.getTodayStats(userId);
        if (stats && stats.sessions && stats.sessions.length > 0) {
          return stats.sessions;
        }
      } catch (err: any) {
        this.logger.warn(`FocusService getTodayStats error: ${err.message}`);
      }
    }

    if (this.prisma.isConnected) {
      try {
        const startOfDay = new Date(`${dateStr}T00:00:00.000Z`);
        const endOfDay = new Date(`${dateStr}T23:59:59.999Z`);
        const sessions = await this.prisma.focusSession.findMany({
          where: {
            userId,
            startedAt: { gte: startOfDay, lte: endOfDay },
          },
          include: { task: true },
        });
        return sessions;
      } catch (err: any) {
        this.logger.warn(`Prisma focusSession fetch error: ${err.message}`);
      }
    }

    return [];
  }

  private async fetchUserHabitsWithLogs(userId: string, dateStr: string): Promise<NightReviewHabitItem[]> {
    if (this.habitsService) {
      try {
        const res = await this.habitsService.findAll(userId, { includeArchived: false });
        if (res && res.data) {
          return res.data.map((h: any) => ({
            id: h.id,
            title: h.title,
            icon: h.icon || null,
            color: h.color || null,
            targetCount: h.targetCount || 1,
            completedCount: h.todayCompletedCount || (h.isCompletedToday ? h.targetCount || 1 : 0),
            unit: h.unit || null,
            isCompleted: !!h.isCompletedToday,
            currentStreak: h.currentStreak || 0,
          }));
        }
      } catch (err: any) {
        this.logger.warn(`HabitsService findAll error: ${err.message}`);
      }
    }

    if (this.prisma.isConnected) {
      try {
        const habits = await this.prisma.habit.findMany({
          where: { userId, isArchived: false },
          include: {
            logs: {
              where: {
                date: {
                  gte: new Date(`${dateStr}T00:00:00.000Z`),
                  lte: new Date(`${dateStr}T23:59:59.999Z`),
                },
              },
            },
          },
        });

        return habits.map((h) => {
          const log = h.logs && h.logs[0];
          const completedCount = log ? log.completedCount : 0;
          return {
            id: h.id,
            title: h.title,
            icon: h.icon,
            color: h.color,
            targetCount: h.targetCount,
            completedCount,
            unit: h.unit,
            isCompleted: completedCount >= h.targetCount,
            currentStreak: h.currentStreak,
          };
        });
      } catch (err: any) {
        this.logger.warn(`Prisma habits fetch error: ${err.message}`);
      }
    }

    return [];
  }

  private async fetchExistingNightReview(userId: string, dateStr: string): Promise<any> {
    if (this.prisma.isConnected) {
      try {
        const r = await (this.prisma as any).nightReview.findUnique({
          where: { userId_date: { userId, date: dateStr } },
        });
        return r;
      } catch {
        return null;
      }
    }
    return null;
  }

  private toNightReviewTaskItem(task: any): NightReviewTaskItem {
    const cat =
      task.taskCategory ||
      (typeof task.category === 'object' ? task.category?.name : task.category) ||
      'OTHER';

    const prio = task.priority || 'MEDIUM';

    return {
      id: task.id,
      title: task.title,
      category: String(cat).toUpperCase(),
      priority: String(prio).toUpperCase(),
      status: task.status,
      startTime: task.startTime || null,
      endTime: task.endTime || null,
      estimatedMinutes: task.estimatedMinutes ?? null,
      actualMinutes: task.actualMinutes ?? null,
      completedAt: task.completedAt ? String(task.completedAt) : null,
      dueDate: task.dueDate ? String(task.dueDate) : null,
      date: task.date ? String(task.date) : null,
    };
  }

  private formatMinutes(minutes: number): string {
    if (!minutes || minutes <= 0) return '0m';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
    if (hours > 0) return `${hours}h`;
    return `${mins}m`;
  }
}
