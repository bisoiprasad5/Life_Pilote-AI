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
  userId: string;
  taskId: string | null;
  task?: FocusSessionTaskSummary | null;
  focusType: FocusType;
  durationMinutes: number;
  distractions: number;
  notes: string | null;
  startedAt: string | Date;
  completedAt: string | Date;
  createdAt: string | Date;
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
