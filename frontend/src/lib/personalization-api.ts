import { api } from './api';

export interface WorkingHoursPreference {
  start: string; // e.g. "09:00"
  end: string;   // e.g. "18:00"
  activeDays: string[]; // ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
}

export interface TaskDurationPreference {
  defaultMinutes: number;   // e.g. 45
  quickTaskMinutes: number; // e.g. 15
  deepWorkMinutes: number;  // e.g. 90
}

export interface StudyPreference {
  sessionDurationMinutes: number; // e.g. 50
  breakDurationMinutes: number;   // e.g. 10
  preferredStudyTime: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';
  technique: 'POMODORO' | 'FEYNMAN' | 'ACTIVE_RECALL' | 'SPACED_REPETITION' | 'DEEP_DIVE';
  dailyTargetHours: number; // e.g. 3
}

export interface MissedTaskPattern {
  categoryOrPattern: string; // e.g. "Late Evening Administrative Chores"
  frequency: 'FREQUENT' | 'OCCASIONAL' | 'RARE';
  suggestedMitigation: string; // e.g. "Shift to 10:00 AM before lunch"
}

export interface ProductivePeriodPreference {
  chronotype: 'EARLY_BIRD' | 'NIGHT_OWL' | 'BALANCED_INTERMEDIATE';
  peakEnergyHours: string[]; // e.g. ["09:00 - 12:00", "15:00 - 17:00"]
  lowEnergyHours: string[];  // e.g. ["13:30 - 14:30", "22:00 - 23:30"]
}

export interface HabitPatternPreference {
  preferredHabitTime: 'MORNING' | 'AFTERNOON' | 'EVENING';
  habitStackingAnchor: string; // e.g. "Immediately after morning coffee"
  targetHabitsPerDay: number;  // e.g. 4
  weekendHabitsActive: boolean;
}

export interface FoodPreference {
  dietType: 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'BALANCED';
  mealsPerDay: number;         // e.g. 3 or 4
  calorieTarget: number;       // e.g. 2200
  allergiesOrDislikes: string[]; // e.g. ["Excessive refined sugar"]
}

export interface SchedulePreference {
  bufferMinutesBetweenTasks: number; // e.g. 15
  maxTasksPerDay: number;            // e.g. 8
  autoRescheduleMissed: boolean;     // e.g. true
  allowWeekendPlanning: boolean;     // e.g. false
  focusDay: string | null;           // e.g. "Wednesday"
}

export interface PersonalizationProfile {
  id: string;
  userId: string;
  enabled: boolean;
  workingHours: WorkingHoursPreference;
  taskDuration: TaskDurationPreference;
  studyPreferences: StudyPreference;
  commonlyMissedTasks: MissedTaskPattern[];
  productivePeriods: ProductivePeriodPreference;
  habitPatterns: HabitPatternPreference;
  foodPreferences: FoodPreference;
  schedulePreferences: SchedulePreference;
  lastLearnedAt: string | null;
  learningConfidence: number; // 0 - 100%
  privacyNotice: string;
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePersonalizationDto {
  enabled?: boolean;
  workingHours?: Partial<WorkingHoursPreference>;
  taskDuration?: Partial<TaskDurationPreference>;
  studyPreferences?: Partial<StudyPreference>;
  commonlyMissedTasks?: MissedTaskPattern[];
  productivePeriods?: Partial<ProductivePeriodPreference>;
  habitPatterns?: Partial<HabitPatternPreference>;
  foodPreferences?: Partial<FoodPreference>;
  schedulePreferences?: Partial<SchedulePreference>;
}

export interface LearnInsightsResponse {
  success: boolean;
  message: string;
  data: PersonalizationProfile;
  insights: string[];
}

export const personalizationApi = {
  /**
   * GET /api/v1/personalization
   * Retrieve current stored personalization preferences
   */
  async getProfile(): Promise<PersonalizationProfile> {
    const res = await api.get('/personalization');
    return res.data.data;
  },

  /**
   * PUT /api/v1/personalization
   * Update personalization preferences
   */
  async updateProfile(dto: UpdatePersonalizationDto): Promise<PersonalizationProfile> {
    const res = await api.put('/personalization', dto);
    return res.data.data;
  },

  /**
   * PATCH /api/v1/personalization/toggle
   * Enable or disable AI personalization
   */
  async toggle(enabled: boolean): Promise<{ success: boolean; enabled: boolean; message: string; data: PersonalizationProfile }> {
    const res = await api.patch('/personalization/toggle', { enabled });
    return res.data;
  },

  /**
   * POST /api/v1/personalization/reset
   * Reset personalization to system defaults
   */
  async reset(): Promise<{ success: boolean; message: string; data: PersonalizationProfile }> {
    const res = await api.post('/personalization/reset');
    return res.data;
  },

  /**
   * POST /api/v1/personalization/learn
   * Calibrate preference model based on recent task completion and focus activity
   */
  async learnFromActivity(): Promise<LearnInsightsResponse> {
    const res = await api.post('/personalization/learn');
    return res.data;
  },
};
