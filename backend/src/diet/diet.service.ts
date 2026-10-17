import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  GenerateMealPlanDto,
  WellnessGoalDto,
  DietTypeDto,
  BudgetTierDto,
  CookingAvailabilityDto,
} from './dto/generate-meal-plan.dto';
import { ToggleMealDto } from './dto/toggle-meal.dto';
import {
  DietMealPlanEntity,
  MealItemEntity,
  DietDashboardStats,
  WellnessGoal,
  DietType,
  MealCategory,
} from './entities/meal-plan.entity';

export const MANDATORY_WELLNESS_DISCLAIMER =
  'This is general wellness guidance and is not a substitute for advice from a qualified healthcare professional.';

export interface RecipeTemplate {
  name: string;
  category: MealCategory;
  dietTypes: DietType[];
  allergens: string[];
  portion: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  prepTime: number;
  ingredients: string[];
  description: string;
}

@Injectable()
export class DietService {
  private readonly logger = new Logger(DietService.name);

  // In-memory resilient storage for offline resilience
  private memoryMealPlans = new Map<string, DietMealPlanEntity>();
  private memoryMeals = new Map<string, MealItemEntity>();

  public getRecipeCatalog(): RecipeTemplate[] {
    return this.recipeCatalog;
  }

  public getRecipeByName(name: string): RecipeTemplate | undefined {
    return this.recipeCatalog.find(
      (r) => r.name.toLowerCase() === name.toLowerCase(),
    );
  }

  // Curated catalog of whole-food, nutrient-dense recipe templates
  private recipeCatalog: RecipeTemplate[] = [
    // --- BREAKFAST ---
    {
      name: 'Blueberry Oatmeal with Chia Seeds & Almond Butter',
      category: 'BREAKFAST',
      dietTypes: ['VEGETARIAN', 'VEGAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Nuts'],
      portion: '1 medium bowl (350g)',
      calories: 420,
      protein: 14,
      carbs: 62,
      fats: 14,
      prepTime: 10,
      ingredients: ['Rolled oats', 'Almond milk', 'Blueberries', 'Chia seeds', 'Almond butter', 'Cinnamon'],
      description: 'Fiber-rich rolled oats simmered with plant milk and topped with antioxidant-packed fresh blueberries.',
    },
    {
      name: 'Fluffy Spinach & Mushroom Egg Scramble with Whole Wheat Toast',
      category: 'BREAKFAST',
      dietTypes: ['EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Eggs', 'Gluten'],
      portion: '2 large eggs + 2 slices toast (280g)',
      calories: 390,
      protein: 24,
      carbs: 34,
      fats: 16,
      prepTime: 12,
      ingredients: ['Whole eggs', 'Baby spinach', 'Button mushrooms', 'Whole wheat bread', 'Olive oil', 'Black pepper'],
      description: 'Savory farm-fresh eggs scrambled with leafy baby spinach and paired with toasted artisan sourdough.',
    },
    {
      name: 'High-Protein Greek Yogurt Parfait with Walnuts & Honey',
      category: 'BREAKFAST',
      dietTypes: ['VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Dairy', 'Nuts'],
      portion: '1 large cup (300g)',
      calories: 380,
      protein: 26,
      carbs: 42,
      fats: 12,
      prepTime: 5,
      ingredients: ['Greek yogurt', 'Crushed walnuts', 'Raw honey', 'Sliced strawberries', 'Ground flaxseed'],
      description: 'Probiotic Greek yogurt layered with omega-3 rich walnuts and seasonal orchard berries.',
    },
    {
      name: 'Tofu Scramble with Turmeric, Avocado & Seeded Bread',
      category: 'BREAKFAST',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Soy', 'Gluten'],
      portion: '1 plate (320g)',
      calories: 410,
      protein: 22,
      carbs: 38,
      fats: 18,
      prepTime: 15,
      ingredients: ['Firm organic tofu', 'Turmeric', 'Nutritional yeast', 'Bell peppers', 'Avocado', 'Rye bread'],
      description: 'Golden spiced crumbled tofu tossed with diced bell peppers and served with sliced ripe avocado.',
    },

    // --- LUNCH ---
    {
      name: 'Mediterranean Quinoa Salad with Roasted Chickpeas & Tahini',
      category: 'LUNCH',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Sesame'],
      portion: '1 large bowl (400g)',
      calories: 550,
      protein: 20,
      carbs: 74,
      fats: 18,
      prepTime: 20,
      ingredients: ['Cooked quinoa', 'Spiced chickpeas', 'Cucumbers', 'Cherry tomatoes', 'Kalamata olives', 'Lemon tahini'],
      description: 'Crisp Mediterranean vegetables and fluffy tri-color quinoa dressed in creamy garlic tahini.',
    },
    {
      name: 'Herb Grilled Chicken Breast with Sweet Potato & Steamed Broccoli',
      category: 'LUNCH',
      dietTypes: ['NON_VEGETARIAN'],
      allergens: [],
      portion: '1 plate (180g chicken, 150g sweet potato, 100g broccoli)',
      calories: 540,
      protein: 48,
      carbs: 52,
      fats: 12,
      prepTime: 25,
      ingredients: ['Free-range chicken breast', 'Baked sweet potato', 'Broccoli florets', 'Olive oil', 'Rosemary', 'Sea salt'],
      description: 'Lean marinated chicken breast grilled with rosemary and paired with beta-carotene rich roasted sweet potato.',
    },
    {
      name: 'Pan-Seared Wild Salmon with Brown Rice & Asparagus',
      category: 'LUNCH',
      dietTypes: ['PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Fish'],
      portion: '1 plate (160g salmon, 150g brown rice, 100g asparagus)',
      calories: 580,
      protein: 42,
      carbs: 50,
      fats: 22,
      prepTime: 20,
      ingredients: ['Wild-caught salmon', 'Steamed brown rice', 'Asparagus spears', 'Lemon butter', 'Dill', 'Garlic'],
      description: 'Crispy skin salmon filet rich in healthy omega-3 fatty acids with tender steamed green asparagus.',
    },
    {
      name: 'Paneer Tikka Brown Rice Bowl with Mint Yogurt Dressing',
      category: 'LUNCH',
      dietTypes: ['VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Dairy'],
      portion: '1 bowl (420g)',
      calories: 570,
      protein: 28,
      carbs: 64,
      fats: 22,
      prepTime: 25,
      ingredients: ['Fresh cottage cheese paneer', 'Brown basmati rice', 'Grilled onions', 'Bell peppers', 'Mint yogurt', 'Garam masala'],
      description: 'Tandoori-spiced golden paneer cubes served over aromatic whole grain rice with cooling herbal yogurt.',
    },

    // --- SNACKS ---
    {
      name: 'Apple Slices with Natural Peanut Butter',
      category: 'SNACKS',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Peanuts'],
      portion: '1 medium apple + 2 tbsp peanut butter (200g)',
      calories: 240,
      protein: 8,
      carbs: 28,
      fats: 14,
      prepTime: 3,
      ingredients: ['Crisp apple', '100% roasted peanut butter'],
      description: 'Crunchy sweet orchard apple wedges served with slow-roasted creamy natural peanut butter.',
    },
    {
      name: 'Roasted Edamame Beans & Pumpkin Seeds',
      category: 'SNACKS',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Soy'],
      portion: '1 handful cup (70g)',
      calories: 210,
      protein: 16,
      carbs: 14,
      fats: 11,
      prepTime: 5,
      ingredients: ['Dry roasted edamame', 'Raw pumpkin seeds', 'Sea salt', 'Smoked paprika'],
      description: 'Crunchy plant protein snack high in zinc, iron, and slow-burning energy.',
    },
    {
      name: 'Hard-Boiled Eggs with Everything Bagel Seasoning',
      category: 'SNACKS',
      dietTypes: ['EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Eggs', 'Sesame'],
      portion: '2 large eggs (100g)',
      calories: 150,
      protein: 13,
      carbs: 2,
      fats: 10,
      prepTime: 8,
      ingredients: ['Pasture-raised eggs', 'Flaky sea salt', 'Sesame seeds', 'Dried garlic', 'Poppy seeds'],
      description: 'Nutrient-rich hard-boiled eggs dusted with savory toasted garlic and poppy seeds.',
    },
    {
      name: 'Cottage Cheese with Sliced Cucumber & Cherry Tomatoes',
      category: 'SNACKS',
      dietTypes: ['VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Dairy'],
      portion: '1 small bowl (200g)',
      calories: 180,
      protein: 22,
      carbs: 10,
      fats: 4,
      prepTime: 4,
      ingredients: ['Low-fat cottage cheese', 'Persian cucumber', 'Cherry tomatoes', 'Cracked black pepper'],
      description: 'Slow-digesting casein protein bowl with refreshing water-rich farm vegetables.',
    },

    // --- DINNER ---
    {
      name: 'Lentil & Vegetable Coconut Curry with Jasmine Rice',
      category: 'DINNER',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: [],
      portion: '1 bowl (420g)',
      calories: 520,
      protein: 18,
      carbs: 76,
      fats: 14,
      prepTime: 25,
      ingredients: ['Red lentils', 'Light coconut milk', 'Zucchini', 'Carrots', 'Jasmine rice', 'Ginger', 'Curry powder'],
      description: 'Comforting turmeric and ginger scented yellow dal infused with coconut milk and garden vegetables.',
    },
    {
      name: 'Baked Lemon Herb Cod with Garlic Green Beans & Baby Potatoes',
      category: 'DINNER',
      dietTypes: ['PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Fish'],
      portion: '1 plate (180g cod, 120g green beans, 120g potatoes)',
      calories: 460,
      protein: 38,
      carbs: 42,
      fats: 12,
      prepTime: 22,
      ingredients: ['Pacific cod fillet', 'French green beans', 'Roasted baby potatoes', 'Extra virgin olive oil', 'Lemon zest'],
      description: 'Flaky white fish baked en papillote with aromatic herbs, roasted potatoes, and tender green beans.',
    },
    {
      name: 'Turkey Quinoa Stuffed Bell Peppers with Salsa Verde',
      category: 'DINNER',
      dietTypes: ['NON_VEGETARIAN'],
      allergens: [],
      portion: '2 stuffed halves (380g)',
      calories: 490,
      protein: 42,
      carbs: 48,
      fats: 14,
      prepTime: 30,
      ingredients: ['Lean ground turkey', 'Tri-color quinoa', 'Red bell peppers', 'Black beans', 'Corn', 'Fresh cilantro'],
      description: 'Oven-roasted sweet bell peppers stuffed with seasoned lean turkey, black beans, and fluffy quinoa.',
    },
    {
      name: 'Stir-Fried Tempeh with Rainbow Vegetables & Soba Noodles',
      category: 'DINNER',
      dietTypes: ['VEGAN', 'VEGETARIAN', 'EGGETARIAN', 'PESCATARIAN', 'NON_VEGETARIAN'],
      allergens: ['Soy', 'Gluten'],
      portion: '1 large plate (380g)',
      calories: 480,
      protein: 26,
      carbs: 58,
      fats: 16,
      prepTime: 18,
      ingredients: ['Fermented tempeh', 'Buckwheat soba noodles', 'Snap peas', 'Shredded carrots', 'Tamari soy', 'Sesame oil'],
      description: 'Fermented plant protein sautéed with crisp snap peas and nutty Japanese buckwheat noodles.',
    },
  ];

  constructor(private readonly prisma: PrismaService) {}

  // ===========================================================================
  // 1. GENERATE GENERAL WELLNESS DIET & MEAL PLAN
  // ===========================================================================
  async generateMealPlan(
    userId: string,
    dto: GenerateMealPlanDto,
  ): Promise<DietMealPlanEntity> {
    const mealPlanId = crypto.randomUUID();
    const now = new Date();
    const startDate = dto.startDate ? new Date(dto.startDate) : now;
    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + (dto.daysDuration || 7));

    // Determine Caloric and Macro Targets based on Wellness Goal
    let targetCalories = dto.dailyCalorieTarget;
    let proteinRatio = 0.25;
    let carbsRatio = 0.50;
    let fatsRatio = 0.25;

    switch (dto.goal) {
      case 'WEIGHT_MANAGEMENT':
        targetCalories = targetCalories || 1650;
        proteinRatio = 0.32;
        carbsRatio = 0.40;
        fatsRatio = 0.28;
        break;
      case 'MUSCLE_BUILDING_SUPPORT':
        targetCalories = targetCalories || 2450;
        proteinRatio = 0.32;
        carbsRatio = 0.48;
        fatsRatio = 0.20;
        break;
      case 'BALANCED_NUTRITION':
        targetCalories = targetCalories || 2050;
        proteinRatio = 0.25;
        carbsRatio = 0.50;
        fatsRatio = 0.25;
        break;
      case 'GENERAL_HEALTHY_EATING':
      default:
        targetCalories = targetCalories || 1950;
        proteinRatio = 0.25;
        carbsRatio = 0.50;
        fatsRatio = 0.25;
        break;
    }

    const targetProteinGrams = Math.round((targetCalories * proteinRatio) / 4);
    const targetCarbsGrams = Math.round((targetCalories * carbsRatio) / 4);
    const targetFatsGrams = Math.round((targetCalories * fatsRatio) / 9);

    // Filter recipes respecting allergies and dietary type
    const userAllergies = (dto.allergies || []).map((a) => a.toLowerCase().trim());
    const userDietType = dto.dietType || 'NON_VEGETARIAN';
    const userPrefs = (dto.foodPreferences || []).map((p) => p.toLowerCase().trim());

    const filterRecipes = (category: MealCategory): RecipeTemplate[] => {
      let pool = this.recipeCatalog.filter((r) => r.category === category);

      // Filter by dietType
      pool = pool.filter((r) => r.dietTypes.includes(userDietType));

      // Filter by allergies
      if (userAllergies.length > 0) {
        pool = pool.filter((r) => {
          return !r.allergens.some((allergen) =>
            userAllergies.some((userAllergy) =>
              allergen.toLowerCase().includes(userAllergy) || userAllergy.includes(allergen.toLowerCase())
            )
          );
        });
      }

      // If filtering was too strict, fallback to matching dietType
      if (pool.length === 0) {
        pool = this.recipeCatalog.filter((r) => r.category === category && r.dietTypes.includes(userDietType));
      }
      if (pool.length === 0) {
        pool = this.recipeCatalog.filter((r) => r.category === category);
      }

      // Score and rank recipes by preference and wellness goal
      return pool.sort((a, b) => {
        let scoreA = 0;
        let scoreB = 0;

        // Preference score
        if (userPrefs.length > 0) {
          const aMatches = userPrefs.filter(
            (p) => a.name.toLowerCase().includes(p) || a.ingredients.some((i) => i.toLowerCase().includes(p))
          ).length;
          const bMatches = userPrefs.filter(
            (p) => b.name.toLowerCase().includes(p) || b.ingredients.some((i) => i.toLowerCase().includes(p))
          ).length;
          scoreA += aMatches * 20;
          scoreB += bMatches * 20;
        }

        // Cooking time alignment
        if (dto.cookingAvailability === 'QUICK_UNDER_15M') {
          if (a.prepTime <= 15) scoreA += 10;
          if (b.prepTime <= 15) scoreB += 10;
        }

        // Goal alignment
        if (dto.goal === 'MUSCLE_BUILDING_SUPPORT') {
          scoreA += a.protein * 1.5;
          scoreB += b.protein * 1.5;
        } else if (dto.goal === 'WEIGHT_MANAGEMENT') {
          scoreA += (a.protein / Math.max(a.calories, 1)) * 100;
          scoreB += (b.protein / Math.max(b.calories, 1)) * 100;
        }

        return scoreB - scoreA;
      });
    };

    const breakfastOptions = filterRecipes('BREAKFAST');
    const lunchOptions = filterRecipes('LUNCH');
    const snackOptions = filterRecipes('SNACKS');
    const dinnerOptions = filterRecipes('DINNER');

    const selectedBreakfast = breakfastOptions[0] || this.recipeCatalog[0];
    const selectedLunch = lunchOptions[0] || this.recipeCatalog[4];
    const selectedSnack1 = snackOptions[0] || this.recipeCatalog[8];
    const selectedDinner = dinnerOptions[0] || this.recipeCatalog[12];
    const selectedSnack2 = snackOptions[1] || snackOptions[0] || this.recipeCatalog[9];

    // Determine meal categories based on mealsPerDay
    const mealsCount = Math.min(Math.max(dto.mealsPerDay || 4, 3), 6);
    const mealCategories: Array<{ cat: MealCategory; template: RecipeTemplate; targetShare: number }> = [];

    if (mealsCount === 3) {
      mealCategories.push(
        { cat: 'BREAKFAST', template: selectedBreakfast, targetShare: 0.30 },
        { cat: 'LUNCH', template: selectedLunch, targetShare: 0.40 },
        { cat: 'DINNER', template: selectedDinner, targetShare: 0.30 }
      );
    } else if (mealsCount === 4) {
      mealCategories.push(
        { cat: 'BREAKFAST', template: selectedBreakfast, targetShare: 0.25 },
        { cat: 'LUNCH', template: selectedLunch, targetShare: 0.35 },
        { cat: 'SNACKS', template: selectedSnack1, targetShare: 0.15 },
        { cat: 'DINNER', template: selectedDinner, targetShare: 0.25 }
      );
    } else if (mealsCount === 5) {
      mealCategories.push(
        { cat: 'BREAKFAST', template: selectedBreakfast, targetShare: 0.25 },
        { cat: 'LUNCH', template: selectedLunch, targetShare: 0.30 },
        { cat: 'SNACKS', template: selectedSnack1, targetShare: 0.10 },
        { cat: 'DINNER', template: selectedDinner, targetShare: 0.25 },
        { cat: 'SNACKS', template: selectedSnack2, targetShare: 0.10 }
      );
    } else {
      // 6 meals
      mealCategories.push(
        { cat: 'BREAKFAST', template: selectedBreakfast, targetShare: 0.22 },
        { cat: 'SNACKS', template: selectedSnack1, targetShare: 0.10 },
        { cat: 'LUNCH', template: selectedLunch, targetShare: 0.28 },
        { cat: 'SNACKS', template: selectedSnack2, targetShare: 0.10 },
        { cat: 'DINNER', template: selectedDinner, targetShare: 0.22 },
        { cat: 'SNACKS', template: snackOptions[2] || selectedSnack1, targetShare: 0.08 }
      );
    }

    // Build Scaled Meal Items
    const meals: MealItemEntity[] = mealCategories.map(({ cat, template, targetShare }) => {
      const mealId = crypto.randomUUID();
      const mealTargetCal = Math.round(targetCalories * targetShare);
      const scale = Math.max(0.7, Math.min(2.0, mealTargetCal / Math.max(template.calories, 1)));

      const scaledCalories = Math.round(template.calories * scale);
      const scaledProtein = Math.round(template.protein * scale);
      const scaledCarbs = Math.round(template.carbs * scale);
      const scaledFats = Math.max(1, Math.round(template.fats * scale));

      // Calculate approximate portion description
      let portionDesc = template.portion;
      const gramMatch = template.portion.match(/(\d+)\s*g/i);
      if (gramMatch && gramMatch[1]) {
        const baseGrams = parseInt(gramMatch[1], 10);
        const scaledGrams = Math.round(baseGrams * scale);
        portionDesc = template.portion.replace(/(\d+)\s*g/i, `${scaledGrams}g`);
      } else if (Math.abs(scale - 1) >= 0.2) {
        portionDesc = `${template.portion} (${scale.toFixed(1)}x portion)`;
      }

      const entity: MealItemEntity = {
        id: mealId,
        mealPlanId,
        mealType: cat,
        recipeName: template.name,
        foodDescription: template.description,
        approximatePortion: portionDesc,
        calories: scaledCalories,
        proteinGrams: scaledProtein,
        carbsGrams: scaledCarbs,
        fatsGrams: scaledFats,
        ingredients: template.ingredients,
        preparationMinutes: template.prepTime,
        isCompleted: false,
        notes: null,
        createdAt: now.toISOString(),
        updatedAt: now.toISOString(),
      };
      this.memoryMeals.set(mealId, entity);
      return entity;
    });

    const totalActualCalories = meals.reduce((sum, m) => sum + m.calories, 0);
    const totalActualProtein = meals.reduce((sum, m) => sum + m.proteinGrams, 0);
    const totalActualCarbs = meals.reduce((sum, m) => sum + m.carbsGrams, 0);
    const totalActualFats = meals.reduce((sum, m) => sum + m.fatsGrams, 0);

    const goalDisplayNames: Record<WellnessGoal, string> = {
      GENERAL_HEALTHY_EATING: 'General Healthy Eating',
      WEIGHT_MANAGEMENT: 'Weight Management',
      MUSCLE_BUILDING_SUPPORT: 'Muscle-Building Support',
      BALANCED_NUTRITION: 'Balanced Nutrition',
    };

    const mealPlanEntity: DietMealPlanEntity = {
      id: mealPlanId,
      userId,
      title: `${goalDisplayNames[dto.goal]} Meal Plan`,
      goal: dto.goal,
      dietType: dto.dietType,
      dietaryPreference: dto.dietaryPreference || 'Whole-Food Nutrition',
      foodPreferences: dto.foodPreferences || [],
      allergies: dto.allergies || [],
      mealsPerDay: dto.mealsPerDay || 4,
      budget: dto.budget || 'MODERATE',
      cookingAvailability: dto.cookingAvailability || 'MODERATE_30M',
      totalDailyCalories: totalActualCalories,
      totalProteinGrams: totalActualProtein,
      totalCarbsGrams: totalActualCarbs,
      totalFatsGrams: totalActualFats,
      meals,
      disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
      startDate: startDate.toISOString().slice(0, 10),
      endDate: endDate.toISOString().slice(0, 10),
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    };

    // Auto-save to PostgreSQL via Prisma with resilient in-memory fallback
    if (dto.autoSave !== false) {
      if (this.prisma.isConnected) {
        try {
          // Prisma mealPlan model persistence
          const createdPlan = await this.prisma.mealPlan.create({
            data: {
              id: mealPlanId,
              userId,
              title: mealPlanEntity.title,
              startDate,
              endDate,
              dailyCalorieTarget: totalActualCalories,
              meals: {
                create: meals.map((m) => ({
                  id: m.id,
                  date: startDate,
                  mealType: (m.mealType === 'SNACKS' ? 'SNACK' : m.mealType) as any,
                  recipeName: m.recipeName,
                  calories: m.calories,
                  proteinGrams: m.proteinGrams,
                  carbsGrams: m.carbsGrams,
                  fatsGrams: m.fatsGrams,
                  notes: `Portion: ${m.approximatePortion}. ${m.foodDescription}`,
                  isCompleted: false,
                })),
              },
            },
            include: { meals: true },
          });
          this.logger.log(`Persisted MealPlan in PostgreSQL with ID: ${createdPlan.id}`);
        } catch (err: any) {
          this.logger.warn(`Prisma MealPlan persistence error: ${err.message}. Using resilient memory store.`);
        }
      }
    }

    this.memoryMealPlans.set(mealPlanId, mealPlanEntity);
    return mealPlanEntity;
  }

  // ===========================================================================
  // 2. GET MEAL PLANS
  // ===========================================================================
  async getMealPlans(userId: string): Promise<DietMealPlanEntity[]> {
    if (this.prisma.isConnected) {
      try {
        const plans = await this.prisma.mealPlan.findMany({
          where: { userId },
          include: { meals: true },
          orderBy: { createdAt: 'desc' },
        });

        if (plans.length > 0) {
          return plans.map((p) => {
            const mappedMeals: MealItemEntity[] = p.meals.map((m) => ({
              id: m.id,
              mealPlanId: p.id,
              mealType: (m.mealType === 'SNACK' ? 'SNACKS' : m.mealType) as MealCategory,
              recipeName: m.recipeName,
              foodDescription: m.notes || '',
              approximatePortion: m.notes?.includes('Portion: ') ? m.notes.split('Portion: ')[1]?.split('.')[0] || '1 serving' : '1 serving',
              calories: m.calories || 400,
              proteinGrams: m.proteinGrams || 25,
              carbsGrams: m.carbsGrams || 50,
              fatsGrams: m.fatsGrams || 15,
              ingredients: this.getRecipeByName(m.recipeName)?.ingredients || [],
              preparationMinutes: 15,
              isCompleted: m.isCompleted,
              notes: m.notes,
              createdAt: m.createdAt.toISOString(),
              updatedAt: m.updatedAt.toISOString(),
            }));

            return {
              id: p.id,
              userId: p.userId,
              title: p.title,
              goal: 'BALANCED_NUTRITION',
              dietType: 'NON_VEGETARIAN',
              foodPreferences: [],
              allergies: [],
              mealsPerDay: mappedMeals.length,
              budget: 'MODERATE',
              cookingAvailability: 'MODERATE_30M',
              totalDailyCalories: p.dailyCalorieTarget || 2000,
              totalProteinGrams: mappedMeals.reduce((acc, m) => acc + m.proteinGrams, 0),
              totalCarbsGrams: mappedMeals.reduce((acc, m) => acc + m.carbsGrams, 0),
              totalFatsGrams: mappedMeals.reduce((acc, m) => acc + m.fatsGrams, 0),
              meals: mappedMeals,
              disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
              startDate: p.startDate.toISOString().slice(0, 10),
              endDate: p.endDate.toISOString().slice(0, 10),
              createdAt: p.createdAt.toISOString(),
              updatedAt: p.updatedAt.toISOString(),
            };
          });
        }
      } catch (err: any) {
        this.logger.warn(`Prisma getMealPlans error: ${err.message}. Using memory store.`);
      }
    }

    return Array.from(this.memoryMealPlans.values())
      .filter((p) => p.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  // ===========================================================================
  // 3. GET MEAL PLAN BY ID
  // ===========================================================================
  async getMealPlanById(userId: string, id: string): Promise<DietMealPlanEntity> {
    if (this.prisma.isConnected) {
      try {
        const plan = await this.prisma.mealPlan.findFirst({
          where: { id, userId },
          include: { meals: true },
        });
        if (plan) {
          const mappedMeals: MealItemEntity[] = plan.meals.map((m) => ({
            id: m.id,
            mealPlanId: plan.id,
            mealType: (m.mealType === 'SNACK' ? 'SNACKS' : m.mealType) as MealCategory,
            recipeName: m.recipeName,
            foodDescription: m.notes || '',
            approximatePortion: m.notes?.includes('Portion: ') ? m.notes.split('Portion: ')[1]?.split('.')[0] || '1 serving' : '1 serving',
            calories: m.calories || 400,
            proteinGrams: m.proteinGrams || 25,
            carbsGrams: m.carbsGrams || 50,
            fatsGrams: m.fatsGrams || 15,
            ingredients: this.getRecipeByName(m.recipeName)?.ingredients || [],
            preparationMinutes: 15,
            isCompleted: m.isCompleted,
            notes: m.notes,
            createdAt: m.createdAt.toISOString(),
            updatedAt: m.updatedAt.toISOString(),
          }));
          return {
            id: plan.id,
            userId: plan.userId,
            title: plan.title,
            goal: 'BALANCED_NUTRITION',
            dietType: 'NON_VEGETARIAN',
            foodPreferences: [],
            allergies: [],
            mealsPerDay: mappedMeals.length,
            budget: 'MODERATE',
            cookingAvailability: 'MODERATE_30M',
            totalDailyCalories: plan.dailyCalorieTarget || 2000,
            totalProteinGrams: mappedMeals.reduce((acc, m) => acc + m.proteinGrams, 0),
            totalCarbsGrams: mappedMeals.reduce((acc, m) => acc + m.carbsGrams, 0),
            totalFatsGrams: mappedMeals.reduce((acc, m) => acc + m.fatsGrams, 0),
            meals: mappedMeals,
            disclaimer: MANDATORY_WELLNESS_DISCLAIMER,
            startDate: plan.startDate.toISOString().slice(0, 10),
            endDate: plan.endDate.toISOString().slice(0, 10),
            createdAt: plan.createdAt.toISOString(),
            updatedAt: plan.updatedAt.toISOString(),
          };
        }
      } catch (err: any) {
        this.logger.warn(`Prisma getMealPlanById error: ${err.message}. Using memory store.`);
      }
    }

    const plan = this.memoryMealPlans.get(id);
    if (!plan || plan.userId !== userId) {
      throw new NotFoundException(`Meal plan with ID '${id}' not found`);
    }
    return plan;
  }

  // ===========================================================================
  // 4. TOGGLE MEAL COMPLETION
  // ===========================================================================
  async toggleMeal(userId: string, mealId: string, dto: ToggleMealDto): Promise<MealItemEntity> {
    if (this.prisma.isConnected) {
      try {
        const nextState = dto.isCompleted !== undefined ? dto.isCompleted : true;
        const updated = await this.prisma.meal.update({
          where: { id: mealId },
          data: {
            isCompleted: nextState,
            ...(dto.notes ? { notes: dto.notes } : {}),
          },
        });
        const mapped: MealItemEntity = {
          id: updated.id,
          mealPlanId: updated.mealPlanId,
          mealType: (updated.mealType === 'SNACK' ? 'SNACKS' : updated.mealType) as MealCategory,
          recipeName: updated.recipeName,
          foodDescription: updated.notes || '',
          approximatePortion: '1 serving',
          calories: updated.calories || 400,
          proteinGrams: updated.proteinGrams || 25,
          carbsGrams: updated.carbsGrams || 50,
          fatsGrams: updated.fatsGrams || 15,
          ingredients: [],
          preparationMinutes: 15,
          isCompleted: updated.isCompleted,
          notes: updated.notes,
          createdAt: updated.createdAt.toISOString(),
          updatedAt: updated.updatedAt.toISOString(),
        };
        this.memoryMeals.set(mealId, mapped);
        const parentPlan = this.memoryMealPlans.get(mapped.mealPlanId);
        if (parentPlan) {
          const idx = parentPlan.meals.findIndex((m) => m.id === mealId);
          if (idx !== -1) parentPlan.meals[idx] = mapped;
        }
        return mapped;
      } catch (err: any) {
        this.logger.warn(`Prisma toggleMeal error: ${err.message}. Using memory store.`);
      }
    }

    const meal = this.memoryMeals.get(mealId);
    if (!meal) {
      throw new NotFoundException(`Meal with ID '${mealId}' not found`);
    }

    const nextState = dto.isCompleted !== undefined ? dto.isCompleted : !meal.isCompleted;
    meal.isCompleted = nextState;
    if (dto.notes) meal.notes = dto.notes;
    meal.updatedAt = new Date().toISOString();

    this.memoryMeals.set(mealId, meal);
    const parentPlan = this.memoryMealPlans.get(meal.mealPlanId);
    if (parentPlan) {
      const idx = parentPlan.meals.findIndex((m) => m.id === mealId);
      if (idx !== -1) parentPlan.meals[idx] = meal;
    }
    return meal;
  }

  // ===========================================================================
  // 5. DELETE MEAL PLAN
  // ===========================================================================
  async deleteMealPlan(userId: string, id: string): Promise<{ success: boolean; message: string }> {
    if (this.prisma.isConnected) {
      try {
        await this.prisma.mealPlan.delete({ where: { id } });
      } catch {}
    }
    this.memoryMealPlans.delete(id);
    return { success: true, message: 'Meal plan deleted successfully' };
  }

  // ===========================================================================
  // 6. GET DIET DASHBOARD STATS
  // ===========================================================================
  async getDashboardStats(userId: string): Promise<DietDashboardStats> {
    const plans = await this.getMealPlans(userId);
    const activePlan = plans[0] || null;

    const allMeals = activePlan ? activePlan.meals : Array.from(this.memoryMeals.values());
    const completedMeals = allMeals.filter((m) => m.isCompleted);

    const caloriesConsumed = completedMeals.reduce((acc, m) => acc + m.calories, 0);
    const proteinConsumed = completedMeals.reduce((acc, m) => acc + m.proteinGrams, 0);
    const carbsConsumed = completedMeals.reduce((acc, m) => acc + m.carbsGrams, 0);
    const fatsConsumed = completedMeals.reduce((acc, m) => acc + m.fatsGrams, 0);

    const targetCals = activePlan ? activePlan.totalDailyCalories : 2000;
    const targetProtein = activePlan ? activePlan.totalProteinGrams : 130;
    const targetCarbs = activePlan ? activePlan.totalCarbsGrams : 240;
    const targetFats = activePlan ? activePlan.totalFatsGrams : 60;

    return {
      dailyCalorieTarget: targetCals,
      caloriesConsumed,
      proteinConsumed,
      proteinTarget: targetProtein,
      carbsConsumed,
      carbsTarget: targetCarbs,
      fatsConsumed,
      fatsTarget: targetFats,
      activeMealPlanTitle: activePlan ? activePlan.title : null,
      activeGoal: activePlan ? activePlan.goal : null,
      mealsCompletedToday: completedMeals.length,
      totalMealsToday: allMeals.length,
    };
  }
}
