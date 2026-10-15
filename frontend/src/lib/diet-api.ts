import { api } from './api';

export const MANDATORY_WELLNESS_DISCLAIMER =
  'This is general wellness guidance and is not a substitute for advice from a qualified healthcare professional.';

export type WellnessGoal =
  | 'GENERAL_HEALTHY_EATING'
  | 'WEIGHT_MANAGEMENT'
  | 'MUSCLE_BUILDING_SUPPORT'
  | 'BALANCED_NUTRITION';

export type DietType = 'VEGETARIAN' | 'NON_VEGETARIAN' | 'VEGAN' | 'PESCATARIAN' | 'EGGETARIAN';
export type BudgetTier = 'BUDGET_FRIENDLY' | 'MODERATE' | 'PREMIUM';
export type CookingTimeAvailability = 'QUICK_UNDER_15M' | 'MODERATE_30M' | 'PASSIONATE_COOK' | 'BATCH_COOKING';
export type MealCategory = 'BREAKFAST' | 'LUNCH' | 'SNACKS' | 'DINNER';

export interface MealItem {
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

export interface DietMealPlan {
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
  meals: MealItem[];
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

export interface GenerateMealPlanPayload {
  goal: WellnessGoal;
  dietType: DietType;
  dietaryPreference?: string;
  foodPreferences?: string[];
  allergies?: string[];
  mealsPerDay?: number;
  budget?: BudgetTier;
  cookingAvailability?: CookingTimeAvailability;
  dailyCalorieTarget?: number;
  startDate?: string;
  daysDuration?: number;
  autoSave?: boolean;
}

export const dietApi = {
  async generateMealPlan(payload: GenerateMealPlanPayload): Promise<DietMealPlan> {
    const res = await api.post('/diet/generate-meal-plan', payload);
    return res.data?.data;
  },

  async getMealPlans(): Promise<DietMealPlan[]> {
    const res = await api.get('/diet/plans');
    return res.data?.data || [];
  },

  async getMealPlanById(id: string): Promise<DietMealPlan> {
    const res = await api.get(`/diet/plans/${id}`);
    return res.data?.data;
  },

  async toggleMeal(mealId: string, payload?: { isCompleted?: boolean; notes?: string }): Promise<MealItem> {
    const res = await api.patch(`/diet/meals/${mealId}/toggle`, payload || {});
    return res.data?.data;
  },

  async deleteMealPlan(id: string): Promise<{ success: boolean; message: string }> {
    const res = await api.delete(`/diet/plans/${id}`);
    return res.data;
  },

  async getDashboardStats(): Promise<DietDashboardStats> {
    const res = await api.get('/diet/stats/summary');
    return res.data?.data;
  },
};
