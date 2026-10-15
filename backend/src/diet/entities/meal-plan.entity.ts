export type WellnessGoal =
  | 'GENERAL_HEALTHY_EATING'
  | 'WEIGHT_MANAGEMENT'
  | 'MUSCLE_BUILDING_SUPPORT'
  | 'BALANCED_NUTRITION';

export type DietType = 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'EGGETARIAN';
export type BudgetTier = 'BUDGET_FRIENDLY' | 'MODERATE' | 'PREMIUM';
export type CookingTimeAvailability = 'QUICK_UNDER_15M' | 'MODERATE_30M' | 'PASSIONATE_COOK' | 'BATCH_COOKING';
export type MealCategory = 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';

export interface MealItemEntity {
  id: string;
  mealPlanId: string;
  mealType: MealCategory;
  recipeName: string;
  foodDescription: string;
  approximatePortion: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatsGrams: number;
  ingredients: string[];
  preparationMinutes: number;
  isCompleted: boolean;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DietMealPlanEntity {
  id: string;
  userId: string;
  title: string;
  goal: WellnessGoal;
  dietType: DietType;
  dietaryPreference?: string;
  foodPreferences: string[];
  allergies: string[];
  mealsPerDay: number;
  budget: BudgetTier;
  cookingAvailability: CookingTimeAvailability;
  totalDailyCalories: number;
  totalProteinGrams: number;
  totalCarbsGrams: number;
  totalFatsGrams: number;
  meals: MealItemEntity[];
  disclaimer: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface DietDashboardStats {
  dailyCalorieTarget: number;
  caloriesConsumed: number;
  proteinConsumed: number;
  proteinTarget: number;
  carbsConsumed: number;
  carbsTarget: number;
  fatsConsumed: number;
  fatsTarget: number;
  activeMealPlanTitle: string | null;
  activeGoal: WellnessGoal | null;
  mealsCompletedToday: number;
  totalMealsToday: number;
}
