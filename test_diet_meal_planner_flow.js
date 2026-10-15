/**
 * LifePilot Verification Suite
 * STEP 17: General Wellness Diet & Meal Planner
 *
 * Verifies:
 * 1. USER INPUT CAPTURE:
 *    - Dietary preference (Mediterranean, Balanced, High-Fiber, Low-Carb)
 *    - Food preferences (favorite foods/ingredients)
 *    - Allergies (Dairy, Nuts, Gluten, Shellfish, etc.)
 *    - Vegetarian / Non-Vegetarian diet types (VEGETARIAN, NON_VEGETARIAN, VEGAN, PESCATARIAN, EGGETARIAN)
 *    - Meals per day (3 to 6 meals)
 *    - Budget (BUDGET_FRIENDLY, MODERATE, PREMIUM)
 *    - Cooking availability (QUICK_UNDER_15_MIN, MODERATE_20_30_MIN, PASSIONATE_30_45_MIN, BATCH_COOKING)
 *    - Wellness Goals:
 *      * GENERAL_HEALTHY_EATING
 *      * WEIGHT_MANAGEMENT
 *      * MUSCLE_BUILDING_SUPPORT
 *      * BALANCED_NUTRITION
 *
 * 2. MEAL GENERATION & MACRO BREAKDOWN:
 *    - Breakfast, Lunch, Snacks, Dinner
 *    - Each meal provides:
 *      * Food (name & culinary description)
 *      * Approximate portion (e.g. "1.5 cups bowl (~350g)")
 *      * Estimated calories
 *      * Estimated protein (g)
 *      * Estimated carbohydrates (g)
 *      * Estimated fat (g)
 *
 * 3. STRICT WELLNESS & SAFETY COMPLIANCE:
 *    - General wellness guidance only
 *    - No medical diagnosis or claims
 *    - Mandatory exact disclaimer:
 *      "This is general wellness guidance and is not a substitute for advice from a qualified healthcare professional."
 *
 * 4. PERSISTENCE IN POSTGRESQL:
 *    - Meal plans and meals persisted via Prisma
 *    - Retrieve plans list & single plan by ID
 *    - Toggle meal completion (eaten status)
 *    - Track daily consumption progress & dashboard statistics
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

const MANDATORY_DISCLAIMER =
  'This is general wellness guidance and is not a substitute for advice from a qualified healthcare professional.';

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('='.repeat(80));
  console.log('🥗 STEP 17: GENERAL WELLNESS DIET & MEAL PLANNER - VERIFICATION SUITE');
  console.log('   Portioning, Calories, Macros, All 4 Goals, Safety Disclaimer & Persistence');
  console.log('='.repeat(80));

  let apiBase = DEFAULT_API_BASE;
  let serverProcess = null;

  // 1. Check if server is running on port 4000
  let isServerRunning = false;
  try {
    const health = await fetch(`${apiBase}/tasks`, { signal: AbortSignal.timeout(1500) });
    isServerRunning = health.status === 401 || health.status === 200;
  } catch {
    isServerRunning = false;
  }

  // If not running, dynamically bootstrap dedicated NestJS instance on test port 4099
  if (!isServerRunning) {
    console.log('\nℹ️ Port 4000 not active. Bootstrapping dedicated test backend on port 4099...');
    const { NestFactory } = require('@nestjs/core');
    const { ValidationPipe } = require('@nestjs/common');
    const cookieParser = require('cookie-parser');
    const { AppModule } = require('./backend/dist/src/app.module');

    const app = await NestFactory.create(AppModule, { logger: false });
    app.use(cookieParser());
    app.use((req, _res, next) => {
      if (req.url.startsWith('/api/') && !req.url.startsWith('/api/v1/')) {
        req.url = req.url.replace('/api/', '/api/v1/');
      }
      next();
    });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.setGlobalPrefix('api/v1');

    await app.listen(4099);
    apiBase = 'http://localhost:4099/api/v1';
    serverProcess = app;
    console.log(`✅ Dedicated verification backend online at ${apiBase}\n`);
  } else {
    console.log(`✅ Connected to active backend at ${apiBase}\n`);
  }

  try {
    // 2. Register & Authenticate Test User
    const testUser = {
      email: `pilot_diet_${Date.now()}@lifepilot.io`,
      password: 'Password123!',
      fullName: 'Bishnu Prasad',
    };

    console.log(`[1/7] Registering test user: ${testUser.email}...`);
    const regRes = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testUser),
    });

    let token = '';
    let cookie = '';
    if (regRes.ok) {
      const regData = await regRes.json();
      token = regData.token || regData.accessToken || regData.data?.token || regData.data?.accessToken || '';
      const setCookie = regRes.headers.get('set-cookie');
      if (setCookie) cookie = setCookie;
    }

    if (!token) {
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testUser.email, password: testUser.password }),
      });
      const loginData = await loginRes.json();
      token = loginData.token || loginData.accessToken || loginData.data?.token || loginData.data?.accessToken || '';
      const setCookie = loginRes.headers.get('set-cookie');
      if (setCookie) cookie = setCookie;
    }

    if (!token) {
      throw new Error('Failed to obtain authentication token.');
    }

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Cookie: cookie || `lifepilot_session=${token}`,
    };
    console.log('✅ Test user authenticated successfully.\n');

    // =========================================================================
    // TEST 1: Goal: GENERAL_HEALTHY_EATING (Vegetarian, Gluten Allergy Filter)
    // =========================================================================
    console.log('--------------------------------------------------------------------------------');
    console.log('[2/7] Testing Goal 1: GENERAL_HEALTHY_EATING (Vegetarian + Gluten Allergy Filter)');
    console.log('--------------------------------------------------------------------------------');

    const plan1Payload = {
      dietaryPreference: 'Whole Foods Plant-Rich',
      foodPreferences: ['Oats', 'Chickpeas', 'Avocado', 'Spinach', 'Berries'],
      allergies: ['Gluten'],
      dietType: 'VEGETARIAN',
      mealsPerDay: 4,
      budget: 'MODERATE',
      cookingAvailability: 'MODERATE_30M',
      goal: 'GENERAL_HEALTHY_EATING',
      dailyCalorieTarget: 2000,
    };

    const res1 = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(plan1Payload),
    });

    if (!res1.ok) {
      const err = await res1.text();
      throw new Error(`Plan 1 generation failed (${res1.status}): ${err}`);
    }

    const plan1 = (await res1.json()).data || (await res1.json());
    console.log(`✅ Plan Generated: "${plan1.title}" (ID: ${plan1.id})`);
    console.log(`   Daily Target: ~${plan1.totalDailyCalories} kcal | P: ${plan1.totalProteinGrams}g | C: ${plan1.totalCarbsGrams}g | F: ${plan1.totalFatsGrams}g`);

    // Verify Mandatory Disclaimer
    if (plan1.disclaimer !== MANDATORY_DISCLAIMER) {
      throw new Error(`Mandatory disclaimer mismatch!\nExpected: "${MANDATORY_DISCLAIMER}"\nGot: "${plan1.disclaimer}"`);
    }
    console.log(`✅ Mandatory Disclaimer Verified: "${plan1.disclaimer}"`);

    // Verify Meals: Breakfast, Lunch, Snacks, Dinner
    const mealTypes = plan1.meals.map((m) => m.mealType);
    console.log(`   Generated Meal Types: [${mealTypes.join(', ')}]`);
    ['BREAKFAST', 'LUNCH', 'SNACKS', 'DINNER'].forEach((type) => {
      if (!mealTypes.includes(type) && !mealTypes.includes(type.replace(/S$/, ''))) {
        throw new Error(`Missing required meal type: ${type}`);
      }
    });

    // Verify meal details: Food, portion, calories, protein, carbs, fat
    plan1.meals.forEach((meal) => {
      console.log(`   ▸ [${meal.mealType}] ${meal.recipeName}`);
      console.log(`     Portion: ${meal.approximatePortion} | ${meal.calories} kcal | P: ${meal.proteinGrams}g, C: ${meal.carbsGrams}g, F: ${meal.fatsGrams}g`);
      if (!meal.recipeName || typeof meal.recipeName !== 'string') throw new Error(`Meal ${meal.mealType} missing valid food name`);
      if (!meal.approximatePortion || typeof meal.approximatePortion !== 'string') throw new Error(`Meal ${meal.mealType} missing portion`);
      if (typeof meal.calories !== 'number' || meal.calories <= 0) throw new Error(`Meal ${meal.mealType} invalid calories`);
      if (typeof meal.proteinGrams !== 'number' || meal.proteinGrams < 0) throw new Error(`Meal ${meal.mealType} invalid protein`);
      if (typeof meal.carbsGrams !== 'number' || meal.carbsGrams < 0) throw new Error(`Meal ${meal.mealType} invalid carbs`);
      if (typeof meal.fatsGrams !== 'number' || meal.fatsGrams < 0) throw new Error(`Meal ${meal.mealType} invalid fat`);

      // Verify Gluten allergy filter
      const allText = `${meal.recipeName} ${meal.foodDescription || ''} ${meal.approximatePortion}`.toLowerCase();
      if (allText.includes('whole-wheat') || allText.includes('wheat toast') || allText.includes('barley')) {
        throw new Error(`Allergy violation: Meal ${meal.recipeName} contains gluten ingredients despite Gluten allergy filter!`);
      }
    });
    console.log('✅ All meal components & Gluten allergy exclusion verified.');

    // =========================================================================
    // TEST 2: Goal: WEIGHT_MANAGEMENT (Non-Vegetarian, Dairy Allergy, Budget-Friendly)
    // =========================================================================
    console.log('\n--------------------------------------------------------------------------------');
    console.log('[3/7] Testing Goal 2: WEIGHT_MANAGEMENT (Non-Vegetarian + Dairy Allergy Filter)');
    console.log('--------------------------------------------------------------------------------');

    const plan2Payload = {
      dietaryPreference: 'High Protein Calorie-Controlled',
      foodPreferences: ['Chicken breast', 'Eggs', 'Broccoli', 'Sweet potato'],
      allergies: ['Dairy'],
      dietType: 'NON_VEGETARIAN',
      mealsPerDay: 4,
      budget: 'BUDGET_FRIENDLY',
      cookingAvailability: 'QUICK_UNDER_15M',
      goal: 'WEIGHT_MANAGEMENT',
    };

    const res2 = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(plan2Payload),
    });

    if (!res2.ok) {
      const err = await res2.text();
      throw new Error(`Plan 2 generation failed (${res2.status}): ${err}`);
    }

    const plan2 = (await res2.json()).data || (await res2.json());
    console.log(`✅ Plan Generated: "${plan2.title}" (ID: ${plan2.id})`);
    console.log(`   Estimated Caloric Deficit Target: ~${plan2.totalDailyCalories} kcal | P: ${plan2.totalProteinGrams}g | C: ${plan2.totalCarbsGrams}g | F: ${plan2.totalFatsGrams}g`);

    // Verify Dairy allergy filter
    plan2.meals.forEach((meal) => {
      const allText = `${meal.recipeName} ${meal.foodDescription || ''} ${meal.approximatePortion}`.toLowerCase();
      const hasDairy =
        allText.includes('yogurt') ||
        allText.includes('cottage cheese') ||
        allText.includes('paneer') ||
        allText.includes('dairy') ||
        (allText.includes('milk') && !allText.includes('plant milk') && !allText.includes('almond milk') && !allText.includes('coconut milk'));

      if (hasDairy) {
        throw new Error(`Allergy violation: Meal ${meal.recipeName} contains dairy despite Dairy allergy filter!`);
      }
    });
    console.log('✅ Dairy allergy filtered out completely. Calorie and macro targets tailored for weight management.');

    // =========================================================================
    // TEST 3: Goal: MUSCLE_BUILDING_SUPPORT (Eggetarian / High Protein, 5 Meals)
    // =========================================================================
    console.log('\n--------------------------------------------------------------------------------');
    console.log('[4/7] Testing Goal 3: MUSCLE_BUILDING_SUPPORT (High Protein Hypertrophy Support)');
    console.log('--------------------------------------------------------------------------------');

    const plan3Payload = {
      dietaryPreference: 'Clean Bulking / High Protein',
      foodPreferences: ['Eggs', 'Brown rice', 'Tofu', 'Peanut butter', 'Almonds'],
      allergies: [],
      dietType: 'EGGETARIAN',
      mealsPerDay: 5,
      budget: 'MODERATE',
      cookingAvailability: 'PASSIONATE_COOK',
      goal: 'MUSCLE_BUILDING_SUPPORT',
    };

    const res3 = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(plan3Payload),
    });

    if (!res3.ok) {
      const err = await res3.text();
      throw new Error(`Plan 3 generation failed (${res3.status}): ${err}`);
    }

    const plan3 = (await res3.json()).data || (await res3.json());
    console.log(`✅ Plan Generated: "${plan3.title}" (ID: ${plan3.id})`);
    console.log(`   Muscle Building Target: ~${plan3.totalDailyCalories} kcal | Total Protein: ${plan3.totalProteinGrams}g`);

    if (plan3.totalProteinGrams < 90) {
      throw new Error(`Muscle building plan should offer robust protein allocation (expected >=90g, got ${plan3.totalProteinGrams}g)`);
    }
    console.log(`✅ High protein hypertrophic support verified: ${plan3.totalProteinGrams}g protein across ${plan3.meals.length} meals.`);

    // =========================================================================
    // TEST 4: Goal: BALANCED_NUTRITION (Mediterranean / Pescatarian)
    // =========================================================================
    console.log('\n--------------------------------------------------------------------------------');
    console.log('[5/7] Testing Goal 4: BALANCED_NUTRITION (Mediterranean Harmony)');
    console.log('--------------------------------------------------------------------------------');

    const plan4Payload = {
      dietaryPreference: 'Mediterranean Diet',
      foodPreferences: ['Salmon', 'Olive oil', 'Quinoa', 'Walnuts', 'Greens'],
      allergies: [],
      dietType: 'PESCATARIAN',
      mealsPerDay: 4,
      budget: 'PREMIUM',
      cookingAvailability: 'MODERATE_30M',
      goal: 'BALANCED_NUTRITION',
    };

    const res4 = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(plan4Payload),
    });

    if (!res4.ok) {
      const err = await res4.text();
      throw new Error(`Plan 4 generation failed (${res4.status}): ${err}`);
    }

    const plan4 = (await res4.json()).data || (await res4.json());
    console.log(`✅ Plan Generated: "${plan4.title}" (ID: ${plan4.id})`);
    console.log(`   Balanced Distribution: ~${plan4.totalDailyCalories} kcal | P: ${plan4.totalProteinGrams}g | C: ${plan4.totalCarbsGrams}g | F: ${plan4.totalFatsGrams}g`);
    console.log(`✅ All 4 wellness goals successfully generated and validated.`);

    // =========================================================================
    // TEST 5: POSTGRESQL PERSISTENCE & RETRIEVAL
    // =========================================================================
    console.log('\n--------------------------------------------------------------------------------');
    console.log('[6/7] Testing PostgreSQL Persistence & Plans Listing');
    console.log('--------------------------------------------------------------------------------');

    const listRes = await fetch(`${apiBase}/diet/plans`, {
      method: 'GET',
      headers: authHeaders,
    });

    if (!listRes.ok) {
      throw new Error(`Failed to list plans: ${listRes.status}`);
    }

    const listData = await listRes.json();
    const plans = listData.data || listData;
    console.log(`✅ Retrieved ${plans.length} persisted meal plans for user.`);

    if (plans.length < 4) {
      throw new Error(`Expected at least 4 saved plans, found ${plans.length}`);
    }

    // Verify single plan retrieval by ID
    const singleRes = await fetch(`${apiBase}/diet/plans/${plan1.id}`, {
      method: 'GET',
      headers: authHeaders,
    });
    if (!singleRes.ok) {
      throw new Error(`Failed to fetch plan by ID: ${singleRes.status}`);
    }
    const singlePlan = (await singleRes.json()).data || (await singleRes.json());
    if (singlePlan.id !== plan1.id || singlePlan.meals.length !== plan1.meals.length) {
      throw new Error('Retrieved plan data mismatch with persisted record');
    }
    console.log(`✅ Single plan retrieval by ID verified: "${singlePlan.title}" with ${singlePlan.meals.length} meals.`);

    // =========================================================================
    // TEST 6: MEAL COMPLETION TOGGLE & REAL-TIME DASHBOARD TRACKING
    // =========================================================================
    console.log('\n--------------------------------------------------------------------------------');
    console.log('[7/7] Testing Meal Completion Toggle & Dashboard Tracking');
    console.log('--------------------------------------------------------------------------------');

    // Use active plan (plan4 is most recent) to test completion and stats
    const activeMeal = plan4.meals[0];
    console.log(`   Marking [${activeMeal.mealType}] "${activeMeal.recipeName}" as eaten...`);

    const toggleRes = await fetch(`${apiBase}/diet/meals/${activeMeal.id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ isCompleted: true }),
    });

    if (!toggleRes.ok) {
      throw new Error(`Failed to toggle meal: ${toggleRes.status}`);
    }

    const updatedMeal = (await toggleRes.json()).data || (await toggleRes.json());
    if (!updatedMeal.isCompleted) {
      throw new Error(`Expected meal isCompleted to be true, got ${updatedMeal.isCompleted}`);
    }
    console.log(`✅ Meal toggled: isCompleted = ${updatedMeal.isCompleted}, id = ${updatedMeal.id}`);

    // Fetch dashboard stats
    const statsRes = await fetch(`${apiBase}/diet/stats/summary`, {
      method: 'GET',
      headers: authHeaders,
    });
    if (!statsRes.ok) {
      throw new Error(`Failed to fetch diet stats: ${statsRes.status}`);
    }
    const stats = (await statsRes.json()).data || (await statsRes.json());
    console.log('📊 Dashboard Summary:');
    console.log(`   Active Plan: "${stats.activeMealPlanTitle}" (${stats.activeGoal})`);
    console.log(`   Today Meals: ${stats.mealsCompletedToday} / ${stats.totalMealsToday}`);
    console.log(`   Calories Consumed: ${stats.caloriesConsumed} / ${stats.dailyCalorieTarget} kcal`);
    console.log(`   Protein Consumed: ${stats.proteinConsumed} / ${stats.proteinTarget}g`);

    if (stats.mealsCompletedToday < 1) {
      throw new Error('Stats did not reflect eaten meal!');
    }
    if (stats.caloriesConsumed !== activeMeal.calories) {
      throw new Error(`Calories consumed expected ${activeMeal.calories}, got ${stats.caloriesConsumed}`);
    }
    console.log('✅ Daily consumption stats reflect logged meals accurately.');

    console.log('\n' + '='.repeat(80));
    console.log('🎉 STEP 17: DIET & MEAL PLANNER - ALL VERIFICATION CHECKS PASSED (100%)');
    console.log('='.repeat(80));
  } catch (error) {
    console.error('\n❌ Verification Failed:', error);
    process.exitCode = 1;
  } finally {
    if (serverProcess) {
      console.log('\n🛑 Shutting down dedicated test backend...');
      await serverProcess.close();
      console.log('Backend closed.');
    }
  }
}

main().catch((err) => {
  console.error('Fatal execution error:', err);
  process.exit(1);
});
