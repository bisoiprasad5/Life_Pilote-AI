import { api } from './api';

export type KnowledgeLevel = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type ExamDifficulty = 'EASY' | 'MEDIUM' | 'HARD' | 'CRITICAL';
export type StudySessionType = 'LEARNING' | 'REVISION' | 'PRACTICE' | 'MOCK_TEST' | 'WEAK_TOPIC';

export interface StudySessionItem {
  id: string;
  planId?: string;
  examId?: string;
  title: string;
  subject: string;
  chapterOrTopic: string;
  type: StudySessionType;
  date: string; // YYYY-MM-DD
  startTime?: string;
  endTime?: string;
  durationMinutes: number;
  isCompleted: boolean;
  completedAt?: string | null;
  learningObjectives?: string[];
  notes?: string | null;
}

export interface DailyTargetItem {
  date: string;
  dayOfWeek: string;
  subject: string;
  targetChapter: string;
  objectives: string[];
  plannedHours: number;
  sessionCount: number;
  isCompleted: boolean;
}

export interface RevisionScheduleItem {
  chapterOrTopic: string;
  subject: string;
  spacedIntervalDay: number;
  scheduledDate: string;
  reviewType: 'QUICK_RECAP' | 'ACTIVE_RECALL' | 'FORMULA_DRILL' | 'DEEP_REVISION';
  durationMinutes: number;
  isCompleted: boolean;
}

export interface PracticeSessionItem {
  chapterOrTopic: string;
  subject: string;
  date: string;
  practiceType: 'PROBLEM_SOLVING' | 'FLASHCARDS' | 'PAST_QUESTIONS' | 'CODING_EXERCISES';
  targetQuestionsCount: number;
  estimatedMinutes: number;
  isCompleted: boolean;
}

export interface MockTestItem {
  title: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  coveredSubjects: string[];
  coveredChapters: string[];
  diagnosticFocus: string;
  isCompleted: boolean;
  scoreAchieved?: number | null;
}

export interface WeakTopicItem {
  subject: string;
  chapterOrTopic: string;
  currentKnowledgeLevel: KnowledgeLevel;
  difficulty: number;
  recommendedAction: string;
  extraRevisionMinutes: number;
  scheduledBoosterDate: string;
}

export interface ExamPrepWeekItem {
  weekNumber: number;
  weekTitle: string;
  focusArea: 'FOUNDATION' | 'CORE_UNITS' | 'REVISION_PRACTICE' | 'MOCKS_WEAK_AREAS';
  unitsCovered: string[];
  keyDeliverables: string[];
  sessionsCount: number;
  totalPlannedHours: number;
  startDate: string;
  endDate: string;
}

export interface PlanAdjustmentOption {
  optionId: string;
  label: string;
  description: string;
  impact: string;
}

export interface PlanAdjustmentSuggestion {
  id: string;
  title: string;
  description: string;
  detectedLagMinutes: number;
  missedSessionsCount: number;
  missedChapters: string[];
  daysRemainingToExam: number;
  proposedChanges: string[];
  catchUpOptions: PlanAdjustmentOption[];
  requiresUserConfirmation: boolean;
  createdAt: string;
}

export interface GeneratedStudyPlan {
  id: string;
  userId: string;
  course: string;
  subjects: string[];
  examDate: string;
  availableStudyHoursPerDay: number;
  currentKnowledgeLevel: KnowledgeLevel;
  totalStudyDays: number;
  totalPlannedHours: number;
  timetable: StudySessionItem[];
  dailyTargets: DailyTargetItem[];
  revisionSchedule: RevisionScheduleItem[];
  practiceSessions: PracticeSessionItem[];
  mockTests: MockTestItem[];
  weakTopicRevision: WeakTopicItem[];
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedExamPlan {
  id: string;
  userId: string;
  examName: string;
  examDate: string;
  daysRemaining: number;
  difficulty: ExamDifficulty;
  subjects: string[];
  topicsCount: number;
  weeklyPlan: ExamPrepWeekItem[];
  scheduledSessions: StudySessionItem[];
  progressPercent: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudyDashboardStats {
  activeStudyPlansCount: number;
  upcomingExamsCount: number;
  nextExamDaysRemaining: number | null;
  nextExamTitle: string | null;
  totalStudyHoursLogged: number;
  weeklyHoursLogged: number;
  weeklyHoursTarget: number;
  sessionsCompletedThisWeek: number;
  activeRevisionTopicsCount: number;
  pendingAdjustmentsCount: number;
}

export interface GenerateStudyPlanPayload {
  course: string;
  subjects: Array<string | { name: string; chapters?: Array<string | { name: string; difficulty?: number; currentKnowledgeLevel?: KnowledgeLevel }> }>;
  chapters?: Array<string | { name: string; subject?: string; difficulty?: number; currentKnowledgeLevel?: KnowledgeLevel }>;
  examDate: string;
  availableStudyHours?: number;
  currentKnowledgeLevel?: KnowledgeLevel;
  startDate?: string;
  preferredStudySlots?: string[];
  autoSave?: boolean;
}

export interface GenerateExamPlanPayload {
  examName: string;
  examDate: string;
  subjects: string[];
  topics?: Array<string | { name: string; subject?: string; unit?: string; difficulty?: ExamDifficulty }>;
  difficulty?: ExamDifficulty;
  availableHoursPerDay?: number;
  startDate?: string;
  autoSave?: boolean;
}

export const studyApi = {
  async generateStudyPlan(payload: GenerateStudyPlanPayload): Promise<GeneratedStudyPlan> {
    const res = await api.post('/study/generate-study-plan', payload);
    return res.data?.data;
  },

  async generateExamPlan(payload: GenerateExamPlanPayload): Promise<GeneratedExamPlan> {
    const res = await api.post('/study/generate-exam-plan', payload);
    return res.data?.data;
  },

  async checkAdjustment(params?: { planId?: string; examId?: string }): Promise<PlanAdjustmentSuggestion | { status: 'ON_TRACK'; message: string }> {
    const res = await api.get('/study/adjustments/check', { params });
    return res.data?.data;
  },

  async applyAdjustment(payload: {
    planId?: string;
    examId?: string;
    adjustmentOptionId: string;
    confirmedByUser: boolean;
  }): Promise<{ success: boolean; message: string; adjustedSessionsCount: number }> {
    const res = await api.post('/study/adjustments/apply', payload);
    return res.data?.data;
  },

  async applyPlanAdjustment(payload: {
    planId?: string;
    examId?: string;
    adjustmentOptionId: string;
    confirmedByUser: boolean;
  }): Promise<{ success: boolean; message: string; adjustedSessionsCount: number }> {
    return this.applyAdjustment(payload);
  },

  async getStudyPlans(): Promise<GeneratedStudyPlan[]> {
    const res = await api.get('/study/plans');
    return res.data?.data || [];
  },

  async getExamPlans(): Promise<GeneratedExamPlan[]> {
    const res = await api.get('/study/exams');
    return res.data?.data || [];
  },

  async toggleSession(sessionId: string, payload?: { isCompleted?: boolean; notes?: string }): Promise<StudySessionItem> {
    const res = await api.patch(`/study/sessions/${sessionId}/toggle`, payload || {});
    return res.data?.data;
  },

  async getDashboardStats(): Promise<StudyDashboardStats> {
    const res = await api.get('/study/stats/summary');
    return res.data?.data;
  },
};
