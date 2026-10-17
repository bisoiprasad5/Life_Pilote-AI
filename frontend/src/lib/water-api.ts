import { api } from './api';

export interface WaterLog {
  id: string;
  userId: string;
  amountMl: number;
  loggedAt: string;
  createdAt: string;
}

export interface WaterDayHistory {
  date: string;
  dayName: string;
  totalMl: number;
  targetMl: number;
  isMet: boolean;
  percentage: number;
}

export interface WaterReminderSettings {
  enabled: boolean;
  intervalMinutes: number;
  channel: string;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
}

export interface WaterDailySummary {
  dailyTarget: number;
  currentIntake: number;
  remainingAmount: number;
  percentage: number;
  isTargetMet: boolean;
  todayLogsCount: number;
  logs: WaterLog[];
  history7Days: WaterDayHistory[];
  reminderSettings: WaterReminderSettings;
}

export const QUICK_ADD_AMOUNTS = [
  { label: 'Glass', amount: 250, icon: '🥛' },
  { label: 'Mug', amount: 350, icon: '☕' },
  { label: 'Bottle', amount: 500, icon: '🍶' },
  { label: 'Sports Flask', amount: 750, icon: '🚴' },
  { label: 'Large Jug', amount: 1000, icon: '💧' },
];

export const waterApi = {
  async getTodaySummary(): Promise<WaterDailySummary> {
    const res = await api.get('/water/today');
    return res.data?.data;
  },

  async logIntake(amountMl: number, loggedAt?: string): Promise<WaterDailySummary> {
    const res = await api.post('/water/log', { amountMl, loggedAt });
    return res.data?.data;
  },

  async quickAdd(amountMl: number): Promise<WaterDailySummary> {
    const res = await api.post('/water/quick-add', { amountMl });
    return res.data?.data;
  },

  async deleteLog(id: string): Promise<WaterDailySummary> {
    const res = await api.delete(`/water/log/${id}`);
    return res.data?.data;
  },

  async setDailyTarget(dailyTargetMl: number): Promise<WaterDailySummary> {
    const res = await api.patch('/water/target', { dailyTargetMl });
    return res.data?.data;
  },

  async getReminderSettings(): Promise<WaterReminderSettings> {
    const res = await api.get('/water/reminders');
    return res.data?.data;
  },

  async updateReminderSettings(payload: {
    enabled: boolean;
    intervalMinutes?: number;
    channel?: string;
  }): Promise<WaterReminderSettings> {
    const res = await api.post('/water/reminders', payload);
    return res.data?.data;
  },
};
