import { api } from './api';

export type FocusType = 'POMODORO' | 'SHORT_BREAK' | 'LONG_BREAK' | 'CUSTOM' | 'DEEP_WORK';

export interface FocusSessionTaskSummary {
  id: string;
  title: string;
  priority?: string;
  category?: string;
  status?: string;
}

export interface FocusSessionEntity {
  id: string;
  userId?: string;
  taskId: string | null;
  task?: FocusSessionTaskSummary | null;
  focusType: FocusType;
  durationMinutes: number;
  distractions: number;
  notes: string | null;
  startedAt: string;
  completedAt: string;
  createdAt: string;
}

export interface FocusTodayStats {
  todayMinutes: number;
  completedSessions: number;
  todayTargetMinutes: number;
  breakMinutes: number;
  totalDistractions: number;
  currentStreak: number;
  sessions: FocusSessionEntity[];
}

export interface DailyFocusTrend {
  date: string;
  dayName: string;
  focusMinutes: number;
  sessionsCount: number;
}

export interface TaskFocusDistribution {
  taskId: string;
  taskTitle: string;
  category: string;
  focusMinutes: number;
  sessionsCount: number;
  percentage: number;
}

export interface FocusTypeDistribution {
  type: FocusType;
  minutes: number;
  count: number;
}

export interface FocusAnalytics {
  totalFocusMinutes: number;
  totalFocusHours: number;
  completedSessionsCount: number;
  averageSessionDuration: number;
  totalDistractions: number;
  distractionFreePercentage: number;
  currentStreakDays: number;
  dailyFocusTrend: DailyFocusTrend[];
  taskDistribution: TaskFocusDistribution[];
  focusTypeDistribution: FocusTypeDistribution[];
  productivityScore: number;
}

export interface CreateFocusSessionDto {
  taskId?: string;
  focusType?: FocusType;
  durationMinutes: number;
  distractions?: number;
  notes?: string;
  startedAt?: string;
  completedAt?: string;
  markTaskCompleted?: boolean;
}

export const focusApi = {
  // 1. Get today's live stats
  async getTodayStats(): Promise<FocusTodayStats> {
    try {
      const res = await api.get('/focus/today');
      if (res.data?.data) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('lifepilot_focus_today_cache', JSON.stringify(res.data.data));
        }
        return res.data.data;
      }
    } catch {
      // offline fallback
    }

    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('lifepilot_focus_today_cache');
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {}
      }
    }

    return {
      todayMinutes: 50,
      completedSessions: 2,
      todayTargetMinutes: 120,
      breakMinutes: 10,
      totalDistractions: 1,
      currentStreak: 3,
      sessions: [],
    };
  },

  // 2. Get focus sessions history
  async getSessions(params?: {
    limit?: number;
    page?: number;
    taskId?: string;
  }): Promise<{ sessions: FocusSessionEntity[]; total: number; page: number; totalPages: number }> {
    try {
      const res = await api.get('/focus/sessions', { params });
      if (res.data) {
        return {
          sessions: res.data.data || [],
          total: res.data.meta?.total ?? (res.data.data?.length || 0),
          page: res.data.meta?.page ?? 1,
          totalPages: res.data.meta?.totalPages ?? 1,
        };
      }
    } catch {
      // offline fallback
    }

    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lifepilot_focus_history');
      if (saved) {
        try {
          const list: FocusSessionEntity[] = JSON.parse(saved);
          return {
            sessions: list.slice(0, params?.limit || 50),
            total: list.length,
            page: 1,
            totalPages: 1,
          };
        } catch {}
      }
    }

    return {
      sessions: [],
      total: 0,
      page: 1,
      totalPages: 1,
    };
  },

  // 3. Record completed focus session
  async recordSession(dto: CreateFocusSessionDto): Promise<FocusSessionEntity> {
    try {
      const res = await api.post('/focus/sessions', dto);
      const created = res.data?.data;
      if (created && typeof window !== 'undefined') {
        const saved = localStorage.getItem('lifepilot_focus_history');
        const list = saved ? JSON.parse(saved) : [];
        list.unshift(created);
        localStorage.setItem('lifepilot_focus_history', JSON.stringify(list));
      }
      return created;
    } catch (err: any) {
      // Offline fallback record
      const fallback: FocusSessionEntity = {
        id: 'local-' + Date.now(),
        taskId: dto.taskId || null,
        focusType: dto.focusType || 'POMODORO',
        durationMinutes: dto.durationMinutes,
        distractions: dto.distractions || 0,
        notes: dto.notes || null,
        startedAt: dto.startedAt || new Date(Date.now() - dto.durationMinutes * 60000).toISOString(),
        completedAt: dto.completedAt || new Date().toISOString(),
        createdAt: new Date().toISOString(),
      };
      if (typeof window !== 'undefined') {
        const saved = localStorage.getItem('lifepilot_focus_history');
        const list = saved ? JSON.parse(saved) : [];
        list.unshift(fallback);
        localStorage.setItem('lifepilot_focus_history', JSON.stringify(list));
      }
      return fallback;
    }
  },

  // 4. Delete session
  async deleteSession(id: string): Promise<void> {
    try {
      await api.delete(`/focus/sessions/${id}`);
    } catch {}

    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('lifepilot_focus_history');
      if (saved) {
        try {
          const list = JSON.parse(saved).filter((s: FocusSessionEntity) => s.id !== id);
          localStorage.setItem('lifepilot_focus_history', JSON.stringify(list));
        } catch {}
      }
    }
  },

  // 5. Get analytics connected to LifePilot
  async getAnalytics(): Promise<FocusAnalytics> {
    try {
      const res = await api.get('/focus/analytics');
      if (res.data?.data) {
        if (typeof window !== 'undefined') {
          localStorage.setItem('lifepilot_focus_analytics_cache', JSON.stringify(res.data.data));
        }
        return res.data.data;
      }
    } catch {
      // fallback
    }

    if (typeof window !== 'undefined') {
      const cached = localStorage.getItem('lifepilot_focus_analytics_cache');
      if (cached) {
        try {
          return JSON.parse(cached);
        } catch {}
      }
    }

    return {
      totalFocusMinutes: 245,
      totalFocusHours: 4.1,
      completedSessionsCount: 7,
      averageSessionDuration: 25,
      totalDistractions: 3,
      distractionFreePercentage: 86,
      currentStreakDays: 3,
      dailyFocusTrend: [
        { date: '2026-10-11', dayName: 'Sun', focusMinutes: 50, sessionsCount: 2 },
        { date: '2026-10-12', dayName: 'Mon', focusMinutes: 75, sessionsCount: 3 },
        { date: '2026-10-13', dayName: 'Tue', focusMinutes: 25, sessionsCount: 1 },
        { date: '2026-10-14', dayName: 'Wed', focusMinutes: 50, sessionsCount: 2 },
        { date: '2026-10-15', dayName: 'Thu', focusMinutes: 0, sessionsCount: 0 },
        { date: '2026-10-16', dayName: 'Fri', focusMinutes: 75, sessionsCount: 3 },
        { date: '2026-10-17', dayName: 'Sat', focusMinutes: 50, sessionsCount: 2 },
      ],
      taskDistribution: [
        { taskId: '1', taskTitle: 'Distributed Systems Study', category: 'STUDY', focusMinutes: 120, sessionsCount: 4, percentage: 49 },
        { taskId: '2', taskTitle: 'LifePilot Focus Feature', category: 'WORK', focusMinutes: 75, sessionsCount: 3, percentage: 31 },
        { taskId: '3', taskTitle: 'Deep Reading & Research', category: 'PERSONAL', focusMinutes: 50, sessionsCount: 2, percentage: 20 },
      ],
      focusTypeDistribution: [
        { type: 'POMODORO', minutes: 175, count: 7 },
        { type: 'DEEP_WORK', minutes: 70, count: 1 },
      ],
      productivityScore: 88,
    };
  },
};
