import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsEnum,
  IsArray,
  IsInt,
  Min,
  Max,
  IsDateString,
  IsBoolean,
} from 'class-validator';

export enum WellnessGoalDto {
  GENERAL_HEALTHY_EATING = 'GENERAL_HEALTHY_EATING',
  WEIGHT_MANAGEMENT = 'WEIGHT_MANAGEMENT',
  MUSCLE_BUILDING_SUPPORT = 'MUSCLE_BUILDING_SUPPORT',
  BALANCED_NUTRITION = 'BALANCED_NUTRITION',
}

export enum DietTypeDto {
  VEGETARIAN = 'VEGETARIAN',
  NON_VEGETARIAN = 'NON_VEGETARIAN',
  VEGAN = 'VEGAN',
  PESCATARIAN = 'PESCATARIAN',
  EGGETARIAN = 'EGGETARIAN',
}

export enum BudgetTierDto {
  BUDGET_FRIENDLY = 'BUDGET_FRIENDLY',
  MODERATE = 'MODERATE',
  PREMIUM = 'PREMIUM',
}

export enum CookingAvailabilityDto {
  QUICK_UNDER_15M = 'QUICK_UNDER_15M',
  MODERATE_30M = 'MODERATE_30M',
  PASSIONATE_COOK = 'PASSIONATE_COOK',
  BATCH_COOKING = 'BATCH_COOKING',
}

export class GenerateMealPlanDto {
  @IsEnum(WellnessGoalDto, {
    message: 'Goal must be one of: GENERAL_HEALTHY_EATING, WEIGHT_MANAGEMENT, MUSCLE_BUILDING_SUPPORT, BALANCED_NUTRITION',
  })
  @IsNotEmpty({ message: 'Wellness goal is required' })
  goal: WellnessGoalDto;

  @IsEnum(DietTypeDto, {
    message: 'Diet type must be one of: VEGETARIAN, NON_VEGETARIAN, VEGAN, PESCATARIAN, EGGETARIAN',
  })
  @IsNotEmpty({ message: 'Vegetarian / non-vegetarian dietary preference is required' })
  dietType: DietTypeDto;

  @IsOptional()
  @IsString()
  dietaryPreference?: string; // e.g. "Mediterranean", "Low Carb", "High Fiber"

  @IsOptional()
  @IsArray()
  foodPreferences?: string[]; // e.g. ["Oats", "Paneer", "Salmon", "Avocado", "Quinoa", "Greek Yogurt"]

  @IsOptional()
  @IsArray()
  allergies?: string[]; // e.g. ["Peanuts", "Dairy", "Gluten", "Shellfish", "Soy"]

  @IsOptional()
  @IsInt()
  @Min(3)
  @Max(6)
  mealsPerDay?: number = 4; // Breakfast, Lunch, Snacks, Dinner

  @IsOptional()
  @IsEnum(BudgetTierDto)
  budget?: BudgetTierDto = BudgetTierDto.MODERATE;

  @IsOptional()
  @IsEnum(CookingAvailabilityDto)
  cookingAvailability?: CookingAvailabilityDto = CookingAvailabilityDto.MODERATE_30M;

  @IsOptional()
  @IsInt()
  @Min(1200)
  @Max(4500)
  dailyCalorieTarget?: number;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  daysDuration?: number = 7;

  @IsOptional()
  @IsBoolean()
  autoSave?: boolean = true;
}
