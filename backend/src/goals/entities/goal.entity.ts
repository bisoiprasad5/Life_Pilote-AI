export interface GoalMilestoneEntity {
  id: string;
  goalId: string;
  title: string;
  dueDate?: string | null;
  isCompleted: boolean;
  completedAt?: string | null;
  order: number;
  createdAt: string;
  updatedAt: string;
  tasksCount?: number;
}

export interface GoalEntity {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  category: 'CAREER' | 'FITNESS' | 'FINANCE' | 'LEARNING' | 'PERSONAL' | 'RELATIONSHIPS' | 'HEALTH' | 'OTHER';
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'ABANDONED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'CRITICAL';
  timeframe: 'SHORT_TERM' | 'LONG_TERM';
  progress: number; // 0 to 100%
  targetDate?: string | null;
  completedAt?: string | null;
  color?: string | null;
  icon?: string | null;
  createdAt: string;
  updatedAt: string;

  milestones: GoalMilestoneEntity[];
  milestonesTotal: number;
  milestonesCompleted: number;
}

export interface GoalStatsSummary {
  totalGoals: number;
  shortTermCount: number;
  longTermCount: number;
  completedGoalsCount: number;
  averageProgress: number;
  totalMilestones: number;
  completedMilestones: number;
}
