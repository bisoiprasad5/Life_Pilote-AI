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
  suggestedMitigation: string; // e.g. "Shift to 10:00 AM before lunch and limit duration to 20 minutes"
}

export interface ProductivePeriodPreference {
  chronotype: 'EARLY_BIRD' | 'NIGHT_OWL' | 'BALANCED_INTERMEDIATE';
  peakEnergyHours: string[]; // e.g. ["09:00 - 12:00", "15:00 - 17:00"]
  lowEnergyHours: string[];  // e.g. ["13:30 - 14:30", "22:00 - 23:30"]
}

export interface HabitPatternPreference {
  preferredHabitTime: 'MORNING' | 'AFTERNOON' | 'EVENING';
  habitStackingAnchor: string; // e.g. "Immediately after breakfast"
  targetHabitsPerDay: number;  // e.g. 5
  weekendHabitsActive: boolean;
}

export interface FoodPreference {
  dietType: 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'BALANCED';
  mealsPerDay: number;         // e.g. 3 or 4
  calorieTarget: number;       // e.g. 2200
  allergiesOrDislikes: string[]; // e.g. ["excessive sugar", "fried food"]
}

export interface SchedulePreference {
  bufferMinutesBetweenTasks: number; // e.g. 15
  maxTasksPerDay: number;            // e.g. 8
  autoRescheduleMissed: boolean;     // e.g. true
  allowWeekendPlanning: boolean;     // e.g. false
  focusDay: string | null;           // e.g. "Wednesday"
}

export interface PersonalizationProfileEntity {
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

export const DEFAULT_PERSONALIZATION_PROFILE: Omit<PersonalizationProfileEntity, 'id' | 'userId' | 'createdAt' | 'updatedAt'> = {
  enabled: true,
  workingHours: {
    start: '09:00',
    end: '18:00',
    activeDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
  },
  taskDuration: {
    defaultMinutes: 45,
    quickTaskMinutes: 15,
    deepWorkMinutes: 90,
  },
  studyPreferences: {
    sessionDurationMinutes: 50,
    breakDurationMinutes: 10,
    preferredStudyTime: 'MORNING',
    technique: 'POMODORO',
    dailyTargetHours: 3,
  },
  commonlyMissedTasks: [
    {
      categoryOrPattern: 'Late Evening Routine Admin',
      frequency: 'OCCASIONAL',
      suggestedMitigation: 'Schedule before 17:00 or bundle into a 20-minute morning sprint.',
    },
    {
      categoryOrPattern: 'Complex Math/Logic Study after 20:00',
      frequency: 'FREQUENT',
      suggestedMitigation: 'Move high-cognitive load study topics to 09:30 AM peak energy period.',
    },
  ],
  productivePeriods: {
    chronotype: 'EARLY_BIRD',
    peakEnergyHours: ['09:00 - 12:00', '15:30 - 17:30'],
    lowEnergyHours: ['13:30 - 14:30', '22:00 - 00:00'],
  },
  habitPatterns: {
    preferredHabitTime: 'MORNING',
    habitStackingAnchor: 'Right after morning tea or coffee',
    targetHabitsPerDay: 4,
    weekendHabitsActive: true,
  },
  foodPreferences: {
    dietType: 'BALANCED',
    mealsPerDay: 3,
    calorieTarget: 2200,
    allergiesOrDislikes: ['Excessive refined sugar', 'Late night heavy snacking'],
  },
  schedulePreferences: {
    bufferMinutesBetweenTasks: 15,
    maxTasksPerDay: 8,
    autoRescheduleMissed: true,
    allowWeekendPlanning: false,
    focusDay: 'Wednesday',
  },
  lastLearnedAt: null,
  learningConfidence: 85,
  privacyNotice: 'This information is used strictly and exclusively to optimize your personal daily planning and schedule. It is never used for advertising, profiling, or shared with third parties.',
};
