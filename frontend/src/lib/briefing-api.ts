import { api } from './api';

export interface BriefingPriorityItem {
  id: string;
  title: string;
  category: string;
  priority: string;
  startTime?: string | null;
  estimatedMinutes?: number | null;
  dueDate?: string | null;
  role: 'important' | 'study' | 'project';
}

export interface BriefingUpcomingItem {
  time: string;
  task: string;
  taskId?: string;
  category?: string;
  priority?: string;
}

export interface MorningBriefingData {
  greeting: string;
  userName?: string;
  date: string;
  priorities: {
    importantTask: BriefingPriorityItem | null;
    studyTask: BriefingPriorityItem | null;
    projectTask: BriefingPriorityItem | null;
  };
  prioritiesList: BriefingPriorityItem[];
  upcoming: BriefingUpcomingItem[];
  aiRecommendation: {
    recommendedTaskId?: string;
    recommendedTaskTitle?: string;
    explanation: string;
  };
  isDismissed: boolean;
  totalPendingCount: number;
}

export interface NightReviewTaskItem {
  id: string;
  title: string;
  category: string;
  priority: string;
  status?: string;
  startTime?: string | null;
  endTime?: string | null;
  estimatedMinutes?: number | null;
  actualMinutes?: number | null;
  completedAt?: string | null;
  dueDate?: string | null;
  date?: string | null;
}

export interface NightReviewStudyTime {
  minutes: number;
  formatted: string;
  focusStudyMinutes: number;
  studyTasksMinutes: number;
  sessionsCount: number;
}

export interface NightReviewFocusTime {
  minutes: number;
  formatted: string;
  completedSessionsCount: number;
  deepWorkMinutes: number;
  distractions: number;
}

export interface NightReviewHabitItem {
  id: string;
  title: string;
  icon?: string | null;
  color?: string | null;
  targetCount: number;
  completedCount: number;
  unit?: string | null;
  isCompleted: boolean;
  currentStreak: number;
}

export interface NightReviewHabitCompletion {
  totalHabits: number;
  completedHabits: number;
  completionRate: number;
  habits: NightReviewHabitItem[];
}

export interface NightReviewData {
  date: string;
  formattedDate: string;
  greeting: string;
  userName?: string;
  completedTasks: NightReviewTaskItem[];
  completedTasksCount: number;
  missedTasks: NightReviewTaskItem[];
  missedTasksCount: number;
  studyTime: NightReviewStudyTime;
  focusTime: NightReviewFocusTime;
  habitCompletion: NightReviewHabitCompletion;
  tomorrowImportantTasks: NightReviewTaskItem[];
  tomorrowDate: string;
  tomorrowFormattedDate: string;
  reschedulePrompt: string; // "What would you like to move to tomorrow?"
  existingReview?: any;
}

export interface RescheduleResult {
  success: boolean;
  requiresConfirmation: boolean;
  rescheduledCount: number;
  rescheduledTasks: NightReviewTaskItem[];
  message: string;
  prompt?: string;
  targetDate?: string;
}

export interface SaveNightReviewPayload {
  date?: string;
  completedTasksCount?: number;
  missedTasksCount?: number;
  rescheduledTasksCount?: number;
  rescheduledTaskIds?: string[];
  studyMinutes?: number;
  focusMinutes?: number;
  habitCompletedCount?: number;
  habitTotalCount?: number;
  habitCompletionRate?: number;
  notes?: string;
  reflection?: string;
  mood?: string;
  data?: any;
}

export const briefingApi = {
  /**
   * GET /api/v1/briefing/morning
   * Retrieves today's personalized morning briefing using real user tasks.
   */
  async getMorningBriefing(date?: string): Promise<MorningBriefingData> {
    const params = date ? { date } : {};
    try {
      const res = await api.get('/briefing/morning', { params });
      return res.data.data;
    } catch (err) {
      // Fallback try /ai/morning-briefing
      const fallbackRes = await api.get('/ai/morning-briefing', { params });
      return fallbackRes.data.data;
    }
  },

  /**
   * POST /api/v1/briefing/dismiss
   * Dismisses the morning briefing for the day.
   */
  async dismissBriefing(date?: string): Promise<{ success: boolean; message: string }> {
    try {
      const res = await api.post('/briefing/dismiss', { date });
      return res.data;
    } catch (err) {
      const fallbackRes = await api.post('/ai/morning-briefing/dismiss', { date });
      return fallbackRes.data;
    }
  },

  /**
   * POST /api/v1/briefing/reset
   * Restores a previously dismissed morning briefing.
   */
  async resetDismissal(): Promise<{ success: boolean; message: string }> {
    const res = await api.post('/briefing/reset');
    return res.data;
  },

  // =========================================================================
  // STEP 23: NIGHT REVIEW API METHODS
  // =========================================================================

  /**
   * GET /api/v1/briefing/night
   * Retrieves today's end-of-day night review.
   */
  async getNightReview(date?: string): Promise<NightReviewData> {
    const params = date ? { date } : {};
    try {
      const res = await api.get('/briefing/night', { params });
      return res.data.data;
    } catch (err) {
      const fallback = await api.get('/ai/night-review', { params });
      return fallback.data.data;
    }
  },

  /**
   * POST /api/v1/briefing/night/reschedule
   * Reschedules selected missed tasks to tomorrow with confirmation.
   */
  async rescheduleNightTasks(
    taskIds: string[],
    confirmed: boolean,
    targetDate?: string,
  ): Promise<RescheduleResult> {
    try {
      const res = await api.post('/briefing/night/reschedule', {
        taskIds,
        confirmed,
        targetDate,
      });
      return res.data;
    } catch (err) {
      const fallback = await api.post('/ai/night-review/reschedule', {
        taskIds,
        confirmed,
        targetDate,
      });
      return fallback.data;
    }
  },

  /**
   * POST /api/v1/briefing/night/save
   * Persists night review data for analytics.
   */
  async saveNightReview(
    payload: SaveNightReviewPayload,
  ): Promise<{ success: boolean; message: string; data: any }> {
    try {
      const res = await api.post('/briefing/night/save', payload);
      return res.data;
    } catch (err) {
      const fallback = await api.post('/ai/night-review/save', payload);
      return fallback.data;
    }
  },

  /**
   * GET /api/v1/briefing/night/analytics
   * Retrieves historical night review analytics and recap trends.
   */
  async getNightReviewAnalytics(): Promise<any> {
    const res = await api.get('/briefing/night/analytics');
    return res.data.data;
  },
};
