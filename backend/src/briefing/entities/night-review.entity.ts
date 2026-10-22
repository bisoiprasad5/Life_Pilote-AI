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
  completionRate: number; // 0 to 100
  habits: NightReviewHabitItem[];
}

export interface NightReviewResponse {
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

export interface NightReviewRecordEntity {
  id: string;
  userId: string;
  date: string;
  completedTasksCount: number;
  missedTasksCount: number;
  rescheduledTasksCount: number;
  rescheduledTaskIds: string[];
  studyMinutes: number;
  focusMinutes: number;
  habitCompletedCount: number;
  habitTotalCount: number;
  habitCompletionRate: number;
  notes?: string | null;
  reflection?: string | null;
  mood?: string | null;
  data?: any;
  createdAt: string;
  updatedAt: string;
}
