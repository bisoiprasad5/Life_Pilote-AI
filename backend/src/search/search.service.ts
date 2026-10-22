import {
  Injectable,
  Logger,
  ForbiddenException,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TasksService } from '../tasks/tasks.service';
import { NotesService } from '../notes/notes.service';
import { GoalsService } from '../goals/goals.service';
import { HabitsService } from '../habits/habits.service';
import { StudyService } from '../study/study.service';
import { DietService } from '../diet/diet.service';
import { CalendarService } from '../calendar/calendar.service';
import { SearchQueryDto } from './dto/search-query.dto';
import {
  GlobalSearchResponse,
  SearchResultItem,
  CategorizedSearchResults,
} from './entities/search-result.entity';

@Injectable()
export class SearchService {
  private readonly logger = new Logger(SearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly notesService: NotesService,
    private readonly goalsService: GoalsService,
    private readonly habitsService: HabitsService,
    private readonly studyService: StudyService,
    private readonly dietService: DietService,
    private readonly calendarService: CalendarService,
  ) {}

  /**
   * Fast, multi-entity global search across tasks, notes, goals, habits, study plans, meals, and calendar.
   * Strictly enforces user data isolation (only returns items owned by the authenticated userId).
   */
  async search(userId: string, query: SearchQueryDto): Promise<GlobalSearchResponse> {
    if (!userId) {
      throw new ForbiddenException('User authentication required for search');
    }

    const startTime = Date.now();
    const rawQ = (query.q || '').trim();
    const categoryFilter = (query.category || 'all').toLowerCase();
    const limit = Math.max(1, Math.min(50, query.limit || 10));

    // Empty state: Return fast empty response if no search string provided
    if (!rawQ) {
      return {
        query: '',
        totalCount: 0,
        tookMs: Date.now() - startTime,
        categories: {
          tasks: [],
          notes: [],
          goals: [],
          habits: [],
          study: [],
          meals: [],
          calendar: [],
        },
        countsByCategory: {
          tasks: 0,
          notes: 0,
          goals: 0,
          habits: 0,
          study: 0,
          meals: 0,
          calendar: 0,
        },
      };
    }

    const lowerQ = rawQ.toLowerCase();

    // Execute concurrent parallel queries across all 7 categories
    const [
      tasksRes,
      notesRes,
      goalsRes,
      habitsRes,
      studyRes,
      mealsRes,
      calendarRes,
    ] = await Promise.allSettled([
      // 1. Tasks
      categoryFilter === 'all' || categoryFilter === 'tasks'
        ? this.searchTasks(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 2. Notes
      categoryFilter === 'all' || categoryFilter === 'notes'
        ? this.searchNotes(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 3. Goals
      categoryFilter === 'all' || categoryFilter === 'goals'
        ? this.searchGoals(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 4. Habits
      categoryFilter === 'all' || categoryFilter === 'habits'
        ? this.searchHabits(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 5. Study Topics / Plans
      categoryFilter === 'all' || categoryFilter === 'study'
        ? this.searchStudy(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 6. Meals
      categoryFilter === 'all' || categoryFilter === 'meals'
        ? this.searchMeals(userId, lowerQ, limit)
        : Promise.resolve([]),

      // 7. Calendar Events
      categoryFilter === 'all' || categoryFilter === 'calendar'
        ? this.searchCalendar(userId, lowerQ, limit)
        : Promise.resolve([]),
    ]);

    const tasks = tasksRes.status === 'fulfilled' ? tasksRes.value : [];
    const notes = notesRes.status === 'fulfilled' ? notesRes.value : [];
    const goals = goalsRes.status === 'fulfilled' ? goalsRes.value : [];
    const habits = habitsRes.status === 'fulfilled' ? habitsRes.value : [];
    const study = studyRes.status === 'fulfilled' ? studyRes.value : [];
    const meals = mealsRes.status === 'fulfilled' ? mealsRes.value : [];
    const calendar = calendarRes.status === 'fulfilled' ? calendarRes.value : [];

    const totalCount =
      tasks.length +
      notes.length +
      goals.length +
      habits.length +
      study.length +
      meals.length +
      calendar.length;

    const tookMs = Date.now() - startTime;

    return {
      query: rawQ,
      totalCount,
      tookMs,
      categories: {
        tasks,
        notes,
        goals,
        habits,
        study,
        meals,
        calendar,
      },
      countsByCategory: {
        tasks: tasks.length,
        notes: notes.length,
        goals: goals.length,
        habits: habits.length,
        study: study.length,
        meals: meals.length,
        calendar: calendar.length,
      },
    };
  }

  // ===========================================================================
  // 1. SEARCH TASKS
  // ===========================================================================
  private async searchTasks(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const result = await this.tasksService.findAll(userId, {
        search: lowerQ,
        limit,
      });

      return (result.data || []).map((t) => {
        let subtitle = '';
        if (t.startTime) {
          subtitle += `At ${t.startTime}`;
        } else if (t.dueDate) {
          subtitle += `Due ${new Date(t.dueDate).toLocaleDateString()}`;
        }
        if (t.priority) {
          subtitle += subtitle ? ` • ${t.priority}` : `${t.priority} Priority`;
        }
        if (t.status === 'COMPLETED') {
          subtitle += ' (Completed)';
        }

        return {
          id: t.id,
          title: t.title,
          subtitle: subtitle || 'Task',
          snippet: t.description || t.notes || t.title,
          type: 'TASK',
          categoryName: 'Tasks',
          url: '/tasks',
          badge: t.category || 'TASK',
          priority: t.priority,
          status: t.status,
          date: t.dueDate || t.date || null,
          metadata: {
            estimatedMinutes: t.estimatedMinutes,
            isCompleted: t.status === 'COMPLETED',
          },
        };
      });
    } catch (err: any) {
      this.logger.warn(`Search tasks error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 2. SEARCH NOTES
  // ===========================================================================
  private async searchNotes(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const result = await this.notesService.findAll(userId, {
        search: lowerQ,
        limit,
      });

      return (result.data || []).map((n) => {
        let snippet = n.content || '';
        if (snippet.length > 120) {
          snippet = snippet.substring(0, 117) + '...';
        }

        return {
          id: n.id,
          title: n.title,
          subtitle: n.updatedAt
            ? `Updated ${new Date(n.updatedAt).toLocaleDateString()}`
            : 'Note',
          snippet: snippet || n.title,
          type: 'NOTE',
          categoryName: 'Notes',
          url: '/notes',
          badge: n.isPinned ? 'Pinned' : (n.tags?.[0] || 'Note'),
          date: n.updatedAt || n.createdAt,
          metadata: {
            isPinned: n.isPinned,
            tags: n.tags || [],
          },
        };
      });
    } catch (err: any) {
      this.logger.warn(`Search notes error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 3. SEARCH GOALS
  // ===========================================================================
  private async searchGoals(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const result = await this.goalsService.findAll(userId, {
        search: lowerQ,
      });

      const goals = (result.data || []).slice(0, limit);

      return goals.map((g) => ({
        id: g.id,
        title: g.title,
        subtitle: `Progress: ${g.progress ?? 0}% • ${g.timeframe || 'Active'}`,
        snippet: g.description || `${g.category || 'Goal'} with ${g.milestones?.length || 0} milestones`,
        type: 'GOAL',
        categoryName: 'Goals',
        url: '/goals',
        badge: `${g.progress ?? 0}%`,
        priority: g.priority,
        date: g.targetDate || null,
        metadata: {
          progress: g.progress,
          timeframe: g.timeframe,
        },
      }));
    } catch (err: any) {
      this.logger.warn(`Search goals error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 4. SEARCH HABITS
  // ===========================================================================
  private async searchHabits(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const result = await this.habitsService.findAll(userId, {
        search: lowerQ,
      });

      const habits = (result.data || []).slice(0, limit);

      return habits.map((h) => ({
        id: h.id,
        title: h.title,
        subtitle: `Streak: ${h.currentStreak || 0} days • ${h.frequency || 'Daily'}`,
        snippet: `Target: ${h.targetCount || 1} ${h.unit || 'times'}${h.description ? ' • ' + h.description : ''}`,
        type: 'HABIT',
        categoryName: 'Habits',
        url: '/habits',
        badge: `${h.currentStreak || 0}d streak`,
        metadata: {
          currentStreak: h.currentStreak,
          frequency: h.frequency,
          isCompletedToday: h.isCompletedToday,
        },
      }));
    } catch (err: any) {
      this.logger.warn(`Search habits error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 5. SEARCH STUDY TOPICS & PLANS
  // ===========================================================================
  private async searchStudy(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const results: SearchResultItem[] = [];

      // 1) Study plans
      const studyPlans = await this.studyService.getStudyPlans(userId);
      for (const p of studyPlans || []) {
        const matchesCourse = (p.course || '').toLowerCase().includes(lowerQ);
        const matchesSubjects = (p.subjects || []).some((s) => s.toLowerCase().includes(lowerQ));
        const matchingSessions = (p.timetable || []).filter(
          (s) =>
            (s.title || '').toLowerCase().includes(lowerQ) ||
            (s.subject || '').toLowerCase().includes(lowerQ) ||
            (s.chapterOrTopic || '').toLowerCase().includes(lowerQ),
        );
        const matchingTargets = (p.dailyTargets || []).filter(
          (t) =>
            (t.subject || '').toLowerCase().includes(lowerQ) ||
            (t.targetChapter || '').toLowerCase().includes(lowerQ),
        );

        if (matchesCourse || matchesSubjects || matchingSessions.length > 0 || matchingTargets.length > 0) {
          const detail = matchingSessions.length > 0
            ? `Matched topic: ${matchingSessions[0].chapterOrTopic || matchingSessions[0].title}`
            : (matchingTargets.length > 0 ? `Target: ${matchingTargets[0].targetChapter}` : 'Study Plan');

          const mainTitle = p.course || (p.subjects && p.subjects[0]) || 'Study Plan';

          results.push({
            id: p.id,
            title: mainTitle,
            subtitle: detail,
            snippet: `Study plan with ${p.timetable?.length || 0} sessions and ${p.dailyTargets?.length || 0} daily targets`,
            type: 'STUDY',
            categoryName: 'Study Topics',
            url: '/study',
            badge: p.currentKnowledgeLevel || 'STUDY',
            date: p.examDate || null,
          });
        }
      }

      // 2) Exam plans
      const examPlans = await this.studyService.getExamPlans(userId);
      for (const ep of examPlans || []) {
        const matchesExam = (ep.examName || '').toLowerCase().includes(lowerQ);
        const matchesSubjects = (ep.subjects || []).some((s) => s.toLowerCase().includes(lowerQ));
        const matchingWeeks = (ep.weeklyPlan || []).filter(
          (w) =>
            (w.weekTitle || '').toLowerCase().includes(lowerQ) ||
            (w.focusArea || '').toLowerCase().includes(lowerQ) ||
            (w.unitsCovered || []).some((u) => u.toLowerCase().includes(lowerQ)),
        );

        if (matchesExam || matchesSubjects || matchingWeeks.length > 0) {
          results.push({
            id: ep.id,
            title: ep.examName || (ep.subjects && ep.subjects[0]) || 'Exam Plan',
            subtitle: `Exam Prep • ${ep.difficulty || 'Medium'}`,
            snippet: `Preparation plan for ${ep.examName} with ${ep.weeklyPlan?.length || 0} weekly milestones`,
            type: 'STUDY',
            categoryName: 'Study Topics',
            url: '/study',
            badge: ep.difficulty || 'EXAM',
            date: ep.examDate || null,
          });
        }
      }

      return results.slice(0, limit);
    } catch (err: any) {
      this.logger.warn(`Search study error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 6. SEARCH MEALS
  // ===========================================================================
  private async searchMeals(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const results: SearchResultItem[] = [];
      const mealPlans = await this.dietService.getMealPlans(userId);

      for (const plan of mealPlans || []) {
        // Search in plan title or goal
        if (
          (plan.title || '').toLowerCase().includes(lowerQ) ||
          (plan.goal || '').toLowerCase().includes(lowerQ)
        ) {
          results.push({
            id: plan.id,
            title: plan.title || 'Daily Meal Plan',
            subtitle: `Meal Plan • ${plan.totalDailyCalories || 0} kcal`,
            snippet: `Wellness goal: ${plan.goal || 'General healthy eating'}`,
            type: 'MEAL',
            categoryName: 'Meals',
            url: '/diet',
            badge: `${plan.totalDailyCalories || 0} kcal`,
          });
        }

        // Search individual meal items in plan.meals array
        for (const m of plan.meals || []) {
          const name = m.recipeName || '';
          const desc = m.foodDescription || '';
          const portion = m.approximatePortion || '';

          if (
            name.toLowerCase().includes(lowerQ) ||
            desc.toLowerCase().includes(lowerQ) ||
            portion.toLowerCase().includes(lowerQ)
          ) {
            results.push({
              id: m.id || `${plan.id}_${m.mealType.toLowerCase()}`,
              title: name || `${m.mealType} Meal`,
              subtitle: `${m.mealType} • ${m.calories || 0} kcal`,
              snippet: `${portion ? portion + ' • ' : ''}${desc || 'Healthy wellness meal'}`,
              type: 'MEAL',
              categoryName: 'Meals',
              url: '/diet',
              badge: `${m.calories || 0} kcal`,
            });
          }
        }
      }

      return results.slice(0, limit);
    } catch (err: any) {
      this.logger.warn(`Search meals error: ${err.message}`);
      return [];
    }
  }

  // ===========================================================================
  // 7. SEARCH CALENDAR EVENTS
  // ===========================================================================
  private async searchCalendar(
    userId: string,
    lowerQ: string,
    limit: number,
  ): Promise<SearchResultItem[]> {
    try {
      const allEvents = await this.calendarService.findAll(userId, {});

      const matched = (allEvents || []).filter((e) => {
        const titleMatch = (e.title || '').toLowerCase().includes(lowerQ);
        const descMatch = (e.description || '').toLowerCase().includes(lowerQ);
        const locMatch = (e.location || '').toLowerCase().includes(lowerQ);
        return titleMatch || descMatch || locMatch;
      });

      return matched.slice(0, limit).map((e) => {
        let timeStr = 'All day';
        if (e.startTime) {
          timeStr = new Date(e.startTime).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          });
        }

        return {
          id: e.id,
          title: e.title,
          subtitle: `${timeStr}${e.location ? ' • ' + e.location : ''}`,
          snippet: e.description || e.location || 'Calendar Event',
          type: 'CALENDAR',
          categoryName: 'Calendar Events',
          url: '/calendar',
          badge: e.category || 'EVENT',
          date: e.startTime,
        };
      });
    } catch (err: any) {
      this.logger.warn(`Search calendar error: ${err.message}`);
      return [];
    }
  }
}
