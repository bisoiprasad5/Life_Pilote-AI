import {
  IsBoolean,
  IsOptional,
  IsObject,
  IsString,
  IsArray,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class UpdatePersonalizationDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsObject()
  workingHours?: {
    start?: string;
    end?: string;
    activeDays?: string[];
  };

  @IsOptional()
  @IsObject()
  taskDuration?: {
    defaultMinutes?: number;
    quickTaskMinutes?: number;
    deepWorkMinutes?: number;
  };

  @IsOptional()
  @IsObject()
  studyPreferences?: {
    sessionDurationMinutes?: number;
    breakDurationMinutes?: number;
    preferredStudyTime?: 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';
    technique?: 'POMODORO' | 'FEYNMAN' | 'ACTIVE_RECALL' | 'SPACED_REPETITION' | 'DEEP_DIVE';
    dailyTargetHours?: number;
  };

  @IsOptional()
  @IsArray()
  commonlyMissedTasks?: Array<{
    categoryOrPattern: string;
    frequency: 'FREQUENT' | 'OCCASIONAL' | 'RARE';
    suggestedMitigation: string;
  }>;

  @IsOptional()
  @IsObject()
  productivePeriods?: {
    chronotype?: 'EARLY_BIRD' | 'NIGHT_OWL' | 'BALANCED_INTERMEDIATE';
    peakEnergyHours?: string[];
    lowEnergyHours?: string[];
  };

  @IsOptional()
  @IsObject()
  habitPatterns?: {
    preferredHabitTime?: 'MORNING' | 'AFTERNOON' | 'EVENING';
    habitStackingAnchor?: string;
    targetHabitsPerDay?: number;
    weekendHabitsActive?: boolean;
  };

  @IsOptional()
  @IsObject()
  foodPreferences?: {
    dietType?: 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'BALANCED';
    mealsPerDay?: number;
    calorieTarget?: number;
    allergiesOrDislikes?: string[];
  };

  @IsOptional()
  @IsObject()
  schedulePreferences?: {
    bufferMinutesBetweenTasks?: number;
    maxTasksPerDay?: number;
    autoRescheduleMissed?: boolean;
    allowWeekendPlanning?: boolean;
    focusDay?: string | null;
  };
}

export class TogglePersonalizationDto {
  @IsBoolean()
  enabled: boolean;
}
