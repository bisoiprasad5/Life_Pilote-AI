export interface BriefingPriorityItem {
  id: string;
  title: string;
  category: string;
  priority: string;
  startTime?: string | null;
  estimatedMinutes?: number | null;
  dueDate?: string | null;
  role: 'important' | 'study' | 'project';
}

export interface BriefingUpcomingItem {
  time: string; // e.g. "09:00 AM"
  task: string; // Task title
  taskId: string;
  category: string;
  priority: string;
}

export interface MorningBriefingResponse {
  greeting: string; // "Good morning!"
  userName?: string;
  date: string;
  priorities: {
    importantTask: BriefingPriorityItem | null;
    studyTask: BriefingPriorityItem | null;
    projectTask: BriefingPriorityItem | null;
  };
  prioritiesList: BriefingPriorityItem[];
  upcoming: BriefingUpcomingItem[];
  aiRecommendation: {
    recommendedTaskId?: string;
    recommendedTaskTitle?: string;
    explanation: string;
  };
  isDismissed: boolean;
  totalPendingCount: number;
}
