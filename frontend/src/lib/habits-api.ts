import { api } from './api';

export interface HabitLogItem {
  id: string;
  habitId: string;
  date: string;
  completedCount: number;
  notes?: string | null;
  createdAt: string;
}

export interface HabitItem {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetCount: number;
  unit: string;
  color: string;
  icon: string;
  currentStreak: number;
  bestStreak: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;

  isCompletedToday: boolean;
  todayCompletedCount: number;
  weeklyConsistency: number; // 0 to 100%
  monthlyConsistency: number; // 0 to 100%
  weekLogs: boolean[]; // 7 days of current week [Mon..Sun]
  recentLogs?: HabitLogItem[];
}

export interface CreateHabitPayload {
  title: string;
  description?: string;
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetCount?: number;
  unit?: string;
  color?: string;
  icon?: string;
  reminderTime?: string;
}

export interface UpdateHabitPayload {
  title?: string;
  description?: string;
  frequency?: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetCount?: number;
  unit?: string;
  color?: string;
  icon?: string;
  reminderTime?: string;
  isArchived?: boolean;
}

export interface HabitStatsSummary {
  totalHabits: number;
  completedTodayCount: number;
  completionRateToday: number;
  averageWeeklyConsistency: number;
  averageMonthlyConsistency: number;
  longestActiveStreak: number;
  totalCompletionsAllTime: number;
}

export const habitsApi = {
  async getHabits(params?: { frequency?: string; search?: string }): Promise<HabitItem[]> {
    const res = await api.get('/habits', { params });
    return res.data?.data || [];
  },

  async getHabit(id: string): Promise<HabitItem> {
    const res = await api.get(`/habits/${id}`);
    return res.data?.data;
  },

  async createHabit(payload: CreateHabitPayload): Promise<HabitItem> {
    const res = await api.post('/habits', payload);
    return res.data?.data;
  },

  async updateHabit(id: string, payload: UpdateHabitPayload): Promise<HabitItem> {
    const res = await api.put(`/habits/${id}`, payload);
    return res.data?.data;
  },

  async deleteHabit(id: string): Promise<{ success: boolean; message: string }> {
    const res = await api.delete(`/habits/${id}`);
    return res.data;
  },

  async toggleHabit(id: string, date?: string): Promise<{ habit: HabitItem; isCompleted: boolean }> {
    const res = await api.patch(`/habits/${id}/toggle`, { date });
    return { habit: res.data?.data, isCompleted: res.data?.isCompleted };
  },

  async getStatsSummary(): Promise<HabitStatsSummary> {
    const res = await api.get('/habits/stats/summary');
    return res.data?.data;
  },
};
