export interface HabitLogEntity {
  id: string;
  habitId: string;
  date: string; // ISO date YYYY-MM-DD
  completedCount: number;
  notes?: string | null;
  createdAt: string;
}

export interface HabitEntity {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  frequency: 'DAILY' | 'WEEKLY' | 'MONTHLY';
  targetCount: number;
  unit?: string | null; // e.g. "minutes", "glasses", "pages"
  color?: string | null;
  icon?: string | null;
  reminderTime?: string | null;
  currentStreak: number;
  bestStreak: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;

  // Dynamic consistency metrics
  isCompletedToday: boolean;
  todayCompletedCount: number;
  weeklyConsistency: number; // 0 to 100%
  monthlyConsistency: number; // 0 to 100%
  weekLogs: boolean[]; // 7 days of current week [Mon, Tue, Wed, Thu, Fri, Sat, Sun]
  recentLogs?: HabitLogEntity[];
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
