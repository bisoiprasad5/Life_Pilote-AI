import { api } from './api';

export interface GoalMilestoneItem {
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

export interface GoalItem {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  category: 'CAREER' | 'FITNESS' | 'FINANCE' | 'LEARNING' | 'PERSONAL' | 'RELATIONSHIPS' | 'HEALTH' | 'OTHER';
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'ABANDONED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT' | 'CRITICAL';
  timeframe: 'SHORT_TERM' | 'LONG_TERM';
  progress: number;
  targetDate?: string | null;
  completedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  milestones: GoalMilestoneItem[];
  milestonesTotal: number;
  milestonesCompleted: number;
}

export interface CreateGoalPayload {
  title: string;
  description?: string;
  category?: string;
  priority?: string;
  timeframe?: 'SHORT_TERM' | 'LONG_TERM';
  targetDate?: string;
  initialMilestones?: Array<string | { title: string; dueDate?: string }>;
}

export interface UpdateGoalPayload {
  title?: string;
  description?: string;
  category?: string;
  priority?: string;
  timeframe?: 'SHORT_TERM' | 'LONG_TERM';
  targetDate?: string;
  status?: string;
  progress?: number;
}

export interface CreateMilestonePayload {
  title: string;
  dueDate?: string;
  order?: number;
}

export interface UpdateMilestonePayload {
  title?: string;
  dueDate?: string;
  isCompleted?: boolean;
  order?: number;
}

export interface AiConvertGoalPayload {
  autoSave?: boolean;
  tasksPerMilestone?: number;
  startDate?: string;
  milestoneIds?: string[];
}

export interface GeneratedTaskPreview {
  title: string;
  description: string;
  category: string;
  priority: string;
  estimatedMinutes: number;
  milestoneTitle: string;
  milestoneId: string;
  date?: string;
  subtasks?: string[];
}

export interface AiConvertGoalResult {
  success: boolean;
  goalTitle: string;
  milestonesCount: number;
  generatedTasksCount: number;
  savedTasksCount: number;
  tasks: GeneratedTaskPreview[];
  savedTasks?: any[];
  message: string;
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

export const goalsApi = {
  async getGoals(params?: { timeframe?: string; status?: string; search?: string }): Promise<GoalItem[]> {
    const res = await api.get('/goals', { params });
    return res.data?.data || [];
  },

  async getGoal(id: string): Promise<GoalItem> {
    const res = await api.get(`/goals/${id}`);
    return res.data?.data;
  },

  async createGoal(payload: CreateGoalPayload): Promise<GoalItem> {
    const res = await api.post('/goals', payload);
    return res.data?.data;
  },

  async updateGoal(id: string, payload: UpdateGoalPayload): Promise<GoalItem> {
    const res = await api.put(`/goals/${id}`, payload);
    return res.data?.data;
  },

  async deleteGoal(id: string): Promise<{ success: boolean; message: string }> {
    const res = await api.delete(`/goals/${id}`);
    return res.data;
  },

  async addMilestone(goalId: string, payload: CreateMilestonePayload): Promise<GoalItem> {
    const res = await api.post(`/goals/${goalId}/milestones`, payload);
    return res.data?.data;
  },

  async updateMilestone(goalId: string, milestoneId: string, payload: UpdateMilestonePayload): Promise<GoalItem> {
    const res = await api.patch(`/goals/${goalId}/milestones/${milestoneId}`, payload);
    return res.data?.data;
  },

  async deleteMilestone(goalId: string, milestoneId: string): Promise<GoalItem> {
    const res = await api.delete(`/goals/${goalId}/milestones/${milestoneId}`);
    return res.data?.data;
  },

  async convertGoalToTasks(goalId: string, payload?: AiConvertGoalPayload): Promise<AiConvertGoalResult> {
    const res = await api.post(`/goals/${goalId}/convert-to-tasks`, payload || {});
    return res.data;
  },

  async getStatsSummary(): Promise<GoalStatsSummary> {
    const res = await api.get('/goals/stats/summary');
    return res.data?.data;
  },
};
