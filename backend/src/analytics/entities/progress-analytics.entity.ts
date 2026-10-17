export type AnalyticsTimeRange = 'today' | 'week' | 'month' | 'custom';

export interface AnalyticsSummary {
  tasksCompleted: number;
  tasksMissed: number;
  totalTasksPlanned: number;
  completionRate: number; // 0 to 100%
  focusHours: number;
  focusMinutes: number;
  studyHours: number;
  studyMinutes: number;
  bestHabitStreak: number;
  activeHabitCount: number;
  habitCheckinsCount: number;
  averageGoalProgress: number; // 0 to 100%
  activeGoalsCount: number;
  completedGoalsCount: number;
}

export interface DailyProductivityItem {
  date: string;
  dayName: string;
  tasksCompleted: number;
  tasksMissed: number;
  focusMinutes: number;
  studyMinutes: number;
  completionRate: number;
}

export interface HourlyProductivityItem {
  hour: number; // 0 to 23
  label: string; // e.g. "9 AM", "6 PM"
  completions: number;
  focusMinutes: number;
  isPeakPeriod?: boolean;
  isLateNight?: boolean;
}

export interface PeakPeriodInsight {
  startHour: number;
  endHour: number;
  label: string; // e.g. "6 PM–9 PM"
  percentage: number;
  description: string;
}

export interface LateNightPattern {
  afterHour: number;
  label: string; // "After 10 PM"
  scheduledCount: number;
  missedOrPostponedCount: number;
  postponeRate: number; // 0 to 100%
  observation: string;
}

export interface CategoryBreakdownItem {
  category: string;
  tasksCompleted: number;
  focusMinutes: number;
  studyMinutes: number;
  percentage: number;
}

export interface AiInsightItem {
  id: string;
  type: 'completion' | 'peak_hour' | 'postpone_pattern' | 'focus' | 'habit' | 'study';
  title: string;
  message: string;
  actionableTip?: string;
  sentiment: 'neutral' | 'positive' | 'informative';
}

export interface WeeklyProductivityData {
  weekLabel: string;
  tasksCompleted: number;
  tasksMissed: number;
  completionRate: number;
  focusHours: number;
  studyHours: number;
  dailyBreakdown: DailyProductivityItem[];
}

export interface MonthlyProductivityData {
  monthLabel: string;
  tasksCompleted: number;
  tasksMissed: number;
  completionRate: number;
  focusHours: number;
  studyHours: number;
  weeklyTrend: {
    weekLabel: string;
    completed: number;
    completionRate: number;
    focusHours: number;
  }[];
}

export interface ProgressAnalyticsResponse {
  timeRange: AnalyticsTimeRange;
  dateRange: {
    from: string;
    to: string;
    formatted: string;
  };
  summary: AnalyticsSummary;
  dailyProductivity: DailyProductivityItem[];
  weeklyProductivity: WeeklyProductivityData;
  monthlyProductivity: MonthlyProductivityData;
  hourlyDistribution: HourlyProductivityItem[];
  peakPeriod: PeakPeriodInsight;
  lateNightPattern: LateNightPattern;
  categoryBreakdown: CategoryBreakdownItem[];
  aiInsights: AiInsightItem[];
}
