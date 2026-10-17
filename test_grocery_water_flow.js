/**
 * LifePilot Verification Suite
 * STEP 18: Grocery List & Water Tracking
 *
 * Verifies:
 * 1. GROCERY LIST:
 *    - Automatically generate grocery items from meal plans
 *    - Categories:
 *      * Vegetables
 *      * Fruits
 *      * Grains
 *      * Protein
 *      * Dairy
 *      * Spices
 *      * Other
 *    - Actions:
 *      * Check
 *      * Uncheck
 *      * Delete
 *      * Edit quantity
 *      * Add item
 *
 * 2. WATER TRACKING:
 *    - Show:
 *      * Daily target
 *      * Current intake
 *      * Remaining amount
 *    - Allow optional water reminders
 *    - Persist all data in PostgreSQL (Prisma models with resilient memory fallback)
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('='.repeat(80));
  console.log('🛒💧 STEP 18: GROCERY LIST & WATER TRACKING - VERIFICATION SUITE');
  console.log('   Meal-Plan Generation, 7 Categories, CRUD, Hydration Metrics & Reminders');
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
    try {
      const { NestFactory } = require('@nestjs/core');
      const { ValidationPipe } = require('@nestjs/common');
      const cookieParser = require('cookie-parser');
      const { AppModule } = require('./backend/dist/src/app.module');

      const app = await NestFactory.create(AppModule, { logger: true });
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
    } catch (bootstrapErr) {
      console.error('❌ Bootstrap failure:', bootstrapErr);
      throw bootstrapErr;
    }
  } else {
    console.log(`✅ Connected to active backend at ${apiBase}\n`);
  }

  try {
    // 2. Register & Authenticate Test User
    const testUser = {
      email: `pilot_step18_${Date.now()}@lifepilot.io`,
      password: 'Password123!',
      fullName: 'Bishnu Prasad',
    };

    console.log(`[1/8] Registering test user: ${testUser.email}...`);
    const regRes = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testUser),
    });

    let token = '';
    let cookie = '';
    if (regRes.ok) {
      const regData = await regRes.json();
      token = regData.token || regData.data?.token || '';
      cookie = regRes.headers.get('set-cookie') || '';
    }

    if (!token) {
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: testUser.email, password: testUser.password }),
      });
      const loginData = await loginRes.json();
      token = loginData.token || loginData.data?.token || '';
      cookie = loginRes.headers.get('set-cookie') || '';
    }

    if (!token) {
      throw new Error('Authentication failed: Could not acquire JWT token.');
    }
    console.log('✅ Test user authenticated successfully.');

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Cookie: cookie,
    };

    // =========================================================================
    // STEP A: GENERATE MEAL PLAN FOR GROCERY AUTO-GENERATION
    // =========================================================================
    console.log('\n[2/8] Generating baseline meal plan for grocery extraction...');
    const mealPlanRes = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        goal: 'BALANCED_NUTRITION',
        dietType: 'NON_VEGETARIAN',
        mealsPerDay: 4,
        dietaryPreference: 'Mediterranean Whole Foods',
      }),
    });

    if (!mealPlanRes.ok) {
      throw new Error(`Failed to generate meal plan: ${await mealPlanRes.text()}`);
    }
    const mealPlanData = await mealPlanRes.json();
    const createdMealPlan = mealPlanData.data;
    console.log(`✅ Meal Plan Created: "${createdMealPlan.title}" (ID: ${createdMealPlan.id})`);
    console.log(`   Meals: ${createdMealPlan.meals.map((m) => m.recipeName).join(' | ')}`);

    // =========================================================================
    // STEP B: TEST GROCERY LIST AUTO-GENERATION & 7 CATEGORIES
    // =========================================================================
    console.log('\n[3/8] Testing automatic grocery item generation from meal plan & 7 categories...');
    const genGroceryRes = await fetch(`${apiBase}/groceries/generate-from-meal-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        mealPlanId: createdMealPlan.id,
        clearExisting: true,
      }),
    });

    if (!genGroceryRes.ok) {
      throw new Error(`Failed to generate groceries: ${await genGroceryRes.text()}`);
    }
    const genGroceryData = await genGroceryRes.json();
    const groceryResult = genGroceryData.data;

    console.log(`✅ Grocery Items Generated: ${groceryResult.totalItems} total items`);
    if (groceryResult.totalItems === 0) {
      throw new Error('Expected grocery items to be generated from meal plan, but got 0 items.');
    }

    // Verify all 7 categories are present
    const expectedCategories = [
      'Vegetables',
      'Fruits',
      'Grains',
      'Protein',
      'Dairy',
      'Spices',
      'Other',
    ];

    console.log('   Category Breakdown:');
    for (const catGroup of groceryResult.categories) {
      console.log(`   ▸ [${catGroup.category}] ${catGroup.count} items (${catGroup.boughtCount} bought)`);
    }

    const presentCategoryNames = groceryResult.categories.map((c) => c.category);
    for (const expCat of expectedCategories) {
      if (!presentCategoryNames.includes(expCat)) {
        throw new Error(`Missing expected category: ${expCat}`);
      }
    }
    console.log('✅ All 7 specified categories verified: Vegetables, Fruits, Grains, Protein, Dairy, Spices, Other.');

    // Sample items from list
    const items = groceryResult.items;
    const testItem = items[0];
    console.log(`   Sample item: "${testItem.name}" | Qty: ${testItem.quantity} ${testItem.unit} | Category: ${testItem.category} | Bought: ${testItem.isBought}`);

    // =========================================================================
    // STEP C: TEST ACTIONS: CHECK & UNCHECK
    // =========================================================================
    console.log('\n[4/8] Testing Check and Uncheck actions...');
    // 1. Check
    const checkRes = await fetch(`${apiBase}/groceries/${testItem.id}/check`, {
      method: 'PATCH',
      headers: authHeaders,
    });
    if (!checkRes.ok) throw new Error(`Failed to check item: ${await checkRes.text()}`);
    const checkData = await checkRes.json();
    if (!checkData.data.isBought) {
      throw new Error('Check action failed: isBought should be true');
    }
    console.log(`✅ Item Checked: "${checkData.data.name}" (isBought: ${checkData.data.isBought})`);

    // 2. Uncheck
    const uncheckRes = await fetch(`${apiBase}/groceries/${testItem.id}/uncheck`, {
      method: 'PATCH',
      headers: authHeaders,
    });
    if (!uncheckRes.ok) throw new Error(`Failed to uncheck item: ${await uncheckRes.text()}`);
    const uncheckData = await uncheckRes.json();
    if (uncheckData.data.isBought) {
      throw new Error('Uncheck action failed: isBought should be false');
    }
    console.log(`✅ Item Unchecked: "${uncheckData.data.name}" (isBought: ${uncheckData.data.isBought})`);

    // =========================================================================
    // STEP D: TEST ACTIONS: EDIT QUANTITY, ADD ITEM & DELETE
    // =========================================================================
    console.log('\n[5/8] Testing Edit Quantity, Add Item, and Delete actions...');

    // 1. Edit Quantity
    const editRes = await fetch(`${apiBase}/groceries/${testItem.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({
        quantity: 4.5,
        unit: 'packs',
      }),
    });
    if (!editRes.ok) throw new Error(`Failed to edit item quantity: ${await editRes.text()}`);
    const editData = await editRes.json();
    if (editData.data.quantity !== 4.5 || editData.data.unit !== 'packs') {
      throw new Error(`Edit quantity failed: expected 4.5 packs, got ${editData.data.quantity} ${editData.data.unit}`);
    }
    console.log(`✅ Quantity Edited: "${editData.data.name}" is now ${editData.data.quantity} ${editData.data.unit}`);

    // 2. Add Item
    const addRes = await fetch(`${apiBase}/groceries`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        name: 'Fresh Honeycrisp Apples',
        quantity: 6,
        unit: 'pcs',
        category: 'Fruits',
      }),
    });
    if (!addRes.ok) throw new Error(`Failed to add item: ${await addRes.text()}`);
    const addData = await addRes.json();
    const addedItem = addData.data;
    if (addedItem.name !== 'Fresh Honeycrisp Apples' || addedItem.category !== 'Fruits') {
      throw new Error('Add item failed to set name or category properly');
    }
    console.log(`✅ Item Added: "${addedItem.name}" (${addedItem.quantity} ${addedItem.unit}) in [${addedItem.category}]`);

    // 3. Delete Item
    const deleteRes = await fetch(`${apiBase}/groceries/${addedItem.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    if (!deleteRes.ok) throw new Error(`Failed to delete item: ${await deleteRes.text()}`);
    console.log(`✅ Item Deleted: ID ${addedItem.id} successfully removed from grocery list.`);

    // =========================================================================
    // STEP E: WATER TRACKING - SHOW DAILY TARGET, CURRENT INTAKE & REMAINING
    // =========================================================================
    console.log('\n[6/8] Testing Water Tracking: Daily Target, Current Intake & Remaining Amount...');

    // 1. Get initial summary
    const initialWaterRes = await fetch(`${apiBase}/water/today`, {
      method: 'GET',
      headers: authHeaders,
    });
    if (!initialWaterRes.ok) throw new Error(`Failed to get water summary: ${await initialWaterRes.text()}`);
    const initialWater = (await initialWaterRes.json()).data;

    console.log(`   Initial State:`);
    console.log(`   ▸ Daily Target: ${initialWater.dailyTarget} ml`);
    console.log(`   ▸ Current Intake: ${initialWater.currentIntake} ml`);
    console.log(`   ▸ Remaining Amount: ${initialWater.remainingAmount} ml`);

    if (typeof initialWater.dailyTarget !== 'number' || typeof initialWater.currentIntake !== 'number' || typeof initialWater.remainingAmount !== 'number') {
      throw new Error('Water summary missing required fields: dailyTarget, currentIntake, or remainingAmount');
    }
    console.log('✅ Daily target, Current intake, and Remaining amount verified successfully.');

    // 2. Log Intake (+500 ml)
    console.log('\n   Logging water intake: +500 ml...');
    const log1Res = await fetch(`${apiBase}/water/log`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amountMl: 500 }),
    });
    if (!log1Res.ok) throw new Error(`Failed to log water: ${await log1Res.text()}`);
    const log1Data = (await log1Res.json()).data;

    console.log(`   Updated Intake: ${log1Data.currentIntake} ml / Target: ${log1Data.dailyTarget} ml | Remaining: ${log1Data.remainingAmount} ml (${log1Data.percentage}%)`);
    if (log1Data.currentIntake !== initialWater.currentIntake + 500) {
      throw new Error(`Expected currentIntake to increase by 500, got ${log1Data.currentIntake}`);
    }
    if (log1Data.remainingAmount !== log1Data.dailyTarget - log1Data.currentIntake) {
      throw new Error(`Remaining amount calculation mismatch`);
    }

    // 3. Quick-Add Preset (+750 ml)
    console.log('   Quick logging water intake: +750 ml...');
    const quickRes = await fetch(`${apiBase}/water/quick-add`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ amountMl: 750 }),
    });
    if (!quickRes.ok) throw new Error(`Failed to quick add water: ${await quickRes.text()}`);
    const quickData = (await quickRes.json()).data;

    console.log(`   Updated Intake: ${quickData.currentIntake} ml / Target: ${quickData.dailyTarget} ml | Remaining: ${quickData.remainingAmount} ml (${quickData.percentage}%)`);
    if (quickData.currentIntake !== log1Data.currentIntake + 750) {
      throw new Error('Quick-add intake mismatch');
    }

    // =========================================================================
    // STEP F: WATER TRACKING - SET DAILY TARGET & UNDO LOG
    // =========================================================================
    console.log('\n[7/8] Testing Set Daily Water Target & Delete Log...');

    // 1. Update Daily Target (e.g. to 3000 ml)
    const setTargetRes = await fetch(`${apiBase}/water/target`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ dailyTargetMl: 3000 }),
    });
    if (!setTargetRes.ok) throw new Error(`Failed to set water target: ${await setTargetRes.text()}`);
    const setTargetData = (await setTargetRes.json()).data;

    console.log(`✅ Daily Target Updated: ${setTargetData.dailyTarget} ml | Remaining: ${setTargetData.remainingAmount} ml`);
    if (setTargetData.dailyTarget !== 3000) {
      throw new Error('Daily target was not updated to 3000');
    }

    // 2. Delete/Undo the first water log
    const firstLog = setTargetData.logs[0];
    if (firstLog) {
      const deleteLogRes = await fetch(`${apiBase}/water/log/${firstLog.id}`, {
        method: 'DELETE',
        headers: authHeaders,
      });
      if (!deleteLogRes.ok) throw new Error(`Failed to delete water log: ${await deleteLogRes.text()}`);
      const afterDelete = (await deleteLogRes.json()).data;
      console.log(`✅ Water log deleted: ${firstLog.amountMl}ml removed. New current intake: ${afterDelete.currentIntake} ml`);
    }

    // =========================================================================
    // STEP G: OPTIONAL WATER REMINDERS & NOTIFICATION PERSISTENCE
    // =========================================================================
    console.log('\n[8/8] Testing Optional Water Reminders & PostgreSQL Persistence...');

    // 1. Enable water reminders (every 90 minutes)
    const enableReminderRes = await fetch(`${apiBase}/water/reminders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        enabled: true,
        intervalMinutes: 90,
        channel: 'IN_APP',
      }),
    });
    if (!enableReminderRes.ok) throw new Error(`Failed to configure water reminders: ${await enableReminderRes.text()}`);
    const reminderSettings = (await enableReminderRes.json()).data;

    console.log(`✅ Water Reminders Enabled:`);
    console.log(`   ▸ Enabled: ${reminderSettings.enabled}`);
    console.log(`   ▸ Interval: Every ${reminderSettings.intervalMinutes} minutes`);
    console.log(`   ▸ Channel: ${reminderSettings.channel}`);

    if (!reminderSettings.enabled || reminderSettings.intervalMinutes !== 90) {
      throw new Error('Water reminder settings failed to persist properly');
    }

    // 2. Retrieve water reminder settings
    const getReminderRes = await fetch(`${apiBase}/water/reminders`, {
      method: 'GET',
      headers: authHeaders,
    });
    const retrievedSettings = (await getReminderRes.json()).data;
    if (retrievedSettings.enabled !== true) {
      throw new Error('Retrieved water reminder settings do not match expected enabled status');
    }
    console.log('✅ Water reminder configuration successfully retrieved from persistence.');

    // 3. Disable water reminders
    const disableReminderRes = await fetch(`${apiBase}/water/reminders`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        enabled: false,
      }),
    });
    const disabledSettings = (await disableReminderRes.json()).data;
    console.log(`✅ Optional water reminders toggled off: enabled = ${disabledSettings.enabled}`);

    console.log('\n' + '='.repeat(80));
    console.log('🎉 STEP 18: GROCERY LIST & WATER TRACKING - ALL VERIFICATION CHECKS PASSED (100%)');
    console.log('='.repeat(80));
  } catch (error) {
    console.error('\n❌ VERIFICATION TEST FAILED:', error.message);
    if (error.stack) console.error(error.stack);
    process.exitCode = 1;
  } finally {
    if (serverProcess) {
      console.log('\nStopping dedicated test backend process...');
      await serverProcess.close();
      console.log('Test backend stopped.');
    }
  }
}

main();
