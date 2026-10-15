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
  startTime?: string; // HH:mm
  endTime?: string; // HH:mm
  durationMinutes: number;
  isCompleted: boolean;
  completedAt?: string | null;
  learningObjectives?: string[];
  notes?: string | null;
}

export interface DailyTargetItem {
  date: string; // YYYY-MM-DD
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
  spacedIntervalDay: number; // e.g. 1, 3, 7, 14, 21
  scheduledDate: string; // YYYY-MM-DD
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
  date: string; // YYYY-MM-DD
  startTime: string; // HH:mm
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
  difficulty: number; // 1-5
  recommendedAction: string;
  extraRevisionMinutes: number;
  scheduledBoosterDate: string;
}

export interface ExamPrepWeekItem {
  weekNumber: number;
  weekTitle: string; // e.g., "Week 1: Unit 1 + Unit 2"
  focusArea: 'FOUNDATION' | 'CORE_UNITS' | 'REVISION_PRACTICE' | 'MOCKS_WEAK_AREAS';
  unitsCovered: string[];
  keyDeliverables: string[];
  sessionsCount: number;
  totalPlannedHours: number;
  startDate: string;
  endDate: string;
}

export interface PlanAdjustmentSuggestionEntity {
  id: string;
  title: string;
  description: string;
  detectedLagMinutes: number;
  missedSessionsCount: number;
  missedChapters: string[];
  daysRemainingToExam: number;
  proposedChanges: string[];
  catchUpOptions: Array<{
    optionId: string;
    label: string;
    description: string;
    impact: string;
  }>;
  requiresUserConfirmation: boolean;
  createdAt: string;
}

export interface GeneratedStudyPlanEntity {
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

export interface GeneratedExamPlanEntity {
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
