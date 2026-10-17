export interface WaterLogEntity {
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
  dailyTarget: number; // in ml
  currentIntake: number; // in ml
  remainingAmount: number; // in ml
  percentage: number; // 0 - 100+%
  isTargetMet: boolean;
  todayLogsCount: number;
  logs: WaterLogEntity[];
  history7Days: WaterDayHistory[];
  reminderSettings: WaterReminderSettings;
}
