/**
 * LifePilot Verification Suite
 * STEP 26: AI Personalization
 *
 * Verifies the complete AI Personalization system:
 * 1. Learn & Store useful planning preferences across 8 dimensions:
 *    - Preferred working hours
 *    - Typical task duration
 *    - Study preferences
 *    - Commonly missed tasks
 *    - Productive periods
 *    - Habit patterns
 *    - Food preferences
 *    - Schedule preferences
 *
 * 2. Dedicated Settings > Personalization capabilities:
 *    - Enable/disable personalization
 *    - View stored preferences
 *    - Edit preferences
 *    - Reset personalization data
 *    - Re-learn from user activity
 *
 * 3. Security, Privacy & Tenant Isolation:
 *    - Unauthenticated requests rejected with 401 Unauthorized
 *    - Personalization strictly used for planning improvement only
 *    - Strict user data isolation (User B cannot see or mutate User A's profile)
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('🧠 STEP 26: AI PERSONALIZATION - VERIFICATION SUITE');
  console.log('   8 Planning Dimensions, Toggle, Edit, Reset, Activity Learning & Privacy');
  console.log('='.repeat(80));

  let apiBase = DEFAULT_API_BASE;
  let testApp = null;

  // Check if backend is active on port 4000
  let isServerRunning = false;
  try {
    const health = await fetch(`${apiBase}/tasks`, { signal: AbortSignal.timeout(1500) });
    isServerRunning = health.status === 401 || health.status === 200;
  } catch {
    isServerRunning = false;
  }

  // If not running, bootstrap dedicated NestJS instance on test port 4099
  if (!isServerRunning) {
    console.log('\nℹ️ Port 4000 not active. Bootstrapping dedicated test backend on port 4099...');
    try {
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
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          transform: true,
          forbidNonWhitelisted: false,
        }),
      );

      await app.listen(4099);
      testApp = app;
      apiBase = 'http://localhost:4099/api/v1';
      console.log('✅ Dedicated test backend successfully running on http://localhost:4099/api/v1');
    } catch (err) {
      console.error('❌ Failed to bootstrap test backend:', err.message);
      process.exit(1);
    }
  } else {
    console.log(`✅ Using active backend at ${apiBase}`);
  }

  let passedTests = 0;
  let failedTests = 0;

  function assert(condition, testName, details = '') {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passedTests++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${details ? `(${details})` : ''}`);
      failedTests++;
    }
  }

  const timestamp = Date.now();

  try {
    // -------------------------------------------------------------------------
    // 1. STRICT SECURITY: REJECT UNAUTHENTICATED REQUESTS (401)
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Testing Strict Authorization & Security ---');

    const unauthGet = await fetch(`${apiBase}/personalization`);
    assert(
      unauthGet.status === 401,
      'GET /personalization strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthGet.status}`,
    );

    const unauthPut = await fetch(`${apiBase}/personalization`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert(
      unauthPut.status === 401,
      'PUT /personalization strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthPut.status}`,
    );

    const unauthToggle = await fetch(`${apiBase}/personalization/toggle`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: false }),
    });
    assert(
      unauthToggle.status === 401,
      'PATCH /personalization/toggle strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthToggle.status}`,
    );

    const unauthReset = await fetch(`${apiBase}/personalization/reset`, {
      method: 'POST',
    });
    assert(
      unauthReset.status === 401,
      'POST /personalization/reset strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthReset.status}`,
    );

    const unauthLearn = await fetch(`${apiBase}/personalization/learn`, {
      method: 'POST',
    });
    assert(
      unauthLearn.status === 401,
      'POST /personalization/learn strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthLearn.status}`,
    );

    // -------------------------------------------------------------------------
    // 2. REGISTER USER A & USER B
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Registering Users for Multi-tenant Testing ---');

    const userAEmail = `person_a_${timestamp}@example.com`;
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        fullName: 'Alice Personalization Pilot',
      }),
    });
    const regDataA = await regResA.json();
    let tokenA = regDataA.token || regDataA.accessToken || regDataA.data?.tokens?.accessToken;
    if (!tokenA) {
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userAEmail, password: 'Password123!' }),
      });
      const loginData = await loginRes.json();
      tokenA = loginData.token || loginData.accessToken;
    }
    assert(!!tokenA, 'User A successfully registered and authenticated');

    const userBEmail = `person_b_${timestamp}@example.com`;
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        fullName: 'Bob Separate User',
      }),
    });
    const regDataB = await regResB.json();
    let tokenB = regDataB.token || regDataB.accessToken || regDataB.data?.tokens?.accessToken;
    if (!tokenB) {
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userBEmail, password: 'Password123!' }),
      });
      const loginData = await loginRes.json();
      tokenB = loginData.token || loginData.accessToken;
    }
    assert(!!tokenB, 'User B successfully registered and authenticated');

    const authHeadersA = {
      Authorization: `Bearer ${tokenA}`,
      'Content-Type': 'application/json',
    };
    const authHeadersB = {
      Authorization: `Bearer ${tokenB}`,
      'Content-Type': 'application/json',
    };

    // -------------------------------------------------------------------------
    // 3. GET /personalization - VERIFY ALL 8 PREFERENCE DIMENSIONS
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Testing GET Profile & 8 Planning Dimensions ---');

    const getResA = await fetch(`${apiBase}/personalization`, { headers: authHeadersA });
    assert(getResA.status === 200, 'GET /personalization returns 200 OK');
    const getBodyA = await getResA.json();
    assert(getBodyA.success === true, 'Response contains success: true');
    const profileA = getBodyA.data;
    assert(!!profileA, 'Response contains profile object');

    // Master enable flag
    assert(profileA.enabled === true, 'Profile starts with enabled: true');

    // Dimension 1: Preferred Working Hours
    assert(
      !!profileA.workingHours &&
        typeof profileA.workingHours.start === 'string' &&
        typeof profileA.workingHours.end === 'string' &&
        Array.isArray(profileA.workingHours.activeDays) &&
        profileA.workingHours.activeDays.length > 0,
      'Dimension 1: workingHours contains start, end, and activeDays',
    );

    // Dimension 2: Typical Task Duration
    assert(
      !!profileA.taskDuration &&
        typeof profileA.taskDuration.defaultMinutes === 'number' &&
        typeof profileA.taskDuration.quickTaskMinutes === 'number' &&
        typeof profileA.taskDuration.deepWorkMinutes === 'number',
      'Dimension 2: taskDuration contains defaultMinutes, quickTaskMinutes, deepWorkMinutes',
    );

    // Dimension 3: Study Preferences
    assert(
      !!profileA.studyPreferences &&
        typeof profileA.studyPreferences.sessionDurationMinutes === 'number' &&
        typeof profileA.studyPreferences.breakDurationMinutes === 'number' &&
        typeof profileA.studyPreferences.preferredStudyTime === 'string' &&
        typeof profileA.studyPreferences.technique === 'string' &&
        typeof profileA.studyPreferences.dailyTargetHours === 'number',
      'Dimension 3: studyPreferences contains sessionDurationMinutes, breakDurationMinutes, preferredStudyTime, technique, dailyTargetHours',
    );

    // Dimension 4: Commonly Missed Tasks
    assert(
      Array.isArray(profileA.commonlyMissedTasks) && profileA.commonlyMissedTasks.length > 0,
      'Dimension 4: commonlyMissedTasks is a populated array',
    );
    assert(
      typeof profileA.commonlyMissedTasks[0].categoryOrPattern === 'string' &&
        typeof profileA.commonlyMissedTasks[0].suggestedMitigation === 'string',
      'Dimension 4: commonlyMissedTasks elements have categoryOrPattern and suggestedMitigation',
    );

    // Dimension 5: Productive Periods
    assert(
      !!profileA.productivePeriods &&
        typeof profileA.productivePeriods.chronotype === 'string' &&
        Array.isArray(profileA.productivePeriods.peakEnergyHours) &&
        Array.isArray(profileA.productivePeriods.lowEnergyHours),
      'Dimension 5: productivePeriods contains chronotype, peakEnergyHours, lowEnergyHours',
    );

    // Dimension 6: Habit Patterns
    assert(
      !!profileA.habitPatterns &&
        typeof profileA.habitPatterns.preferredHabitTime === 'string' &&
        typeof profileA.habitPatterns.habitStackingAnchor === 'string' &&
        typeof profileA.habitPatterns.targetHabitsPerDay === 'number' &&
        typeof profileA.habitPatterns.weekendHabitsActive === 'boolean',
      'Dimension 6: habitPatterns contains preferredHabitTime, habitStackingAnchor, targetHabitsPerDay, weekendHabitsActive',
    );

    // Dimension 7: Food Preferences
    assert(
      !!profileA.foodPreferences &&
        typeof profileA.foodPreferences.dietType === 'string' &&
        typeof profileA.foodPreferences.mealsPerDay === 'number' &&
        typeof profileA.foodPreferences.calorieTarget === 'number' &&
        Array.isArray(profileA.foodPreferences.allergiesOrDislikes),
      'Dimension 7: foodPreferences contains dietType, mealsPerDay, calorieTarget, allergiesOrDislikes',
    );

    // Dimension 8: Schedule Preferences
    assert(
      !!profileA.schedulePreferences &&
        typeof profileA.schedulePreferences.bufferMinutesBetweenTasks === 'number' &&
        typeof profileA.schedulePreferences.maxTasksPerDay === 'number' &&
        typeof profileA.schedulePreferences.autoRescheduleMissed === 'boolean' &&
        typeof profileA.schedulePreferences.allowWeekendPlanning === 'boolean',
      'Dimension 8: schedulePreferences contains bufferMinutesBetweenTasks, maxTasksPerDay, autoRescheduleMissed, allowWeekendPlanning',
    );

    // Privacy notice
    assert(
      typeof profileA.privacyNotice === 'string' &&
        profileA.privacyNotice.toLowerCase().includes('planning') &&
        profileA.privacyNotice.toLowerCase().includes('never'),
      'Profile includes strict privacyNotice stating data is exclusively for planning optimization',
    );

    // -------------------------------------------------------------------------
    // 4. TOGGLE PERSONALIZATION (ENABLE / DISABLE)
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Testing Enable/Disable Personalization Toggle ---');

    // Disable
    const toggleOffRes = await fetch(`${apiBase}/personalization/toggle`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ enabled: false }),
    });
    assert(toggleOffRes.status === 200, 'PATCH /personalization/toggle (disable) returns 200 OK');
    const toggleOffBody = await toggleOffRes.json();
    assert(toggleOffBody.enabled === false, 'Toggle response reports enabled: false');

    const verifyOff = await fetch(`${apiBase}/personalization`, { headers: authHeadersA });
    const verifyOffBody = await verifyOff.json();
    assert(verifyOffBody.data.enabled === false, 'GET confirms personalization is now disabled');

    // Re-enable
    const toggleOnRes = await fetch(`${apiBase}/personalization/toggle`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ enabled: true }),
    });
    assert(toggleOnRes.status === 200, 'PATCH /personalization/toggle (re-enable) returns 200 OK');
    const toggleOnBody = await toggleOnRes.json();
    assert(toggleOnBody.enabled === true, 'Toggle response reports enabled: true');

    // -------------------------------------------------------------------------
    // 5. PUT /personalization - EDIT PREFERENCES
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Testing PUT /personalization (Edit Preferences) ---');

    const updatePayload = {
      workingHours: {
        start: '08:00',
        end: '17:00',
        activeDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
      },
      taskDuration: {
        defaultMinutes: 55,
        quickTaskMinutes: 20,
        deepWorkMinutes: 110,
      },
      studyPreferences: {
        sessionDurationMinutes: 45,
        breakDurationMinutes: 15,
        preferredStudyTime: 'EVENING',
        technique: 'FEYNMAN',
        dailyTargetHours: 4,
      },
      commonlyMissedTasks: [
        {
          categoryOrPattern: 'Deep Math and Machine Learning Exercises',
          frequency: 'FREQUENT',
          suggestedMitigation: 'Schedule in the morning 08:30 block and limit to 45 minutes.',
        },
      ],
      productivePeriods: {
        chronotype: 'NIGHT_OWL',
        peakEnergyHours: ['16:00 - 19:00', '21:00 - 23:30'],
        lowEnergyHours: ['08:00 - 09:30', '13:00 - 14:00'],
      },
      habitPatterns: {
        preferredHabitTime: 'EVENING',
        habitStackingAnchor: 'After closing laptop at 17:00',
        targetHabitsPerDay: 5,
        weekendHabitsActive: false,
      },
      foodPreferences: {
        dietType: 'VEGAN',
        mealsPerDay: 4,
        calorieTarget: 2500,
        allergiesOrDislikes: ['Peanuts', 'Excessive sugar'],
      },
      schedulePreferences: {
        bufferMinutesBetweenTasks: 25,
        maxTasksPerDay: 6,
        autoRescheduleMissed: true,
        allowWeekendPlanning: false,
        focusDay: 'Friday',
      },
    };

    const putRes = await fetch(`${apiBase}/personalization`, {
      method: 'PUT',
      headers: authHeadersA,
      body: JSON.stringify(updatePayload),
    });
    assert(putRes.status === 200, 'PUT /personalization returns 200 OK');
    const putBody = await putRes.json();
    assert(putBody.success === true, 'PUT response contains success: true');

    // Verify persisted modifications
    const updatedA = putBody.data;
    assert(
      updatedA.workingHours.start === '08:00' &&
        updatedA.workingHours.end === '17:00' &&
        updatedA.workingHours.activeDays.length === 4,
      'Updated working hours persisted (08:00 - 17:00, 4 days)',
    );
    assert(
      updatedA.taskDuration.defaultMinutes === 55 &&
        updatedA.taskDuration.deepWorkMinutes === 110,
      'Updated task durations persisted (55m default, 110m deep work)',
    );
    assert(
      updatedA.studyPreferences.technique === 'FEYNMAN' &&
        updatedA.studyPreferences.dailyTargetHours === 4,
      'Updated study preferences persisted (Feynman, 4h daily target)',
    );
    assert(
      updatedA.commonlyMissedTasks.length === 1 &&
        updatedA.commonlyMissedTasks[0].categoryOrPattern.includes('Machine Learning'),
      'Updated commonly missed tasks persisted',
    );
    assert(
      updatedA.productivePeriods.chronotype === 'NIGHT_OWL',
      'Updated productive periods persisted (NIGHT_OWL)',
    );
    assert(
      updatedA.habitPatterns.habitStackingAnchor === 'After closing laptop at 17:00' &&
        updatedA.habitPatterns.weekendHabitsActive === false,
      'Updated habit patterns persisted',
    );
    assert(
      updatedA.foodPreferences.dietType === 'VEGAN' &&
        updatedA.foodPreferences.calorieTarget === 2500 &&
        updatedA.foodPreferences.allergiesOrDislikes.includes('Peanuts'),
      'Updated food preferences persisted (VEGAN, 2500 kcal, Peanuts allergen)',
    );
    assert(
      updatedA.schedulePreferences.bufferMinutesBetweenTasks === 25 &&
        updatedA.schedulePreferences.focusDay === 'Friday',
      'Updated schedule preferences persisted (25m buffer, Friday focus day)',
    );

    // -------------------------------------------------------------------------
    // 6. POST /personalization/learn - CALIBRATE FROM ACTIVITY
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Testing POST /personalization/learn (Activity Calibration) ---');

    const learnRes = await fetch(`${apiBase}/personalization/learn`, {
      method: 'POST',
      headers: authHeadersA,
    });
    assert(learnRes.status === 200, 'POST /personalization/learn returns 200 OK');
    const learnBody = await learnRes.json();
    assert(learnBody.success === true, 'Learn response contains success: true');
    assert(
      Array.isArray(learnBody.insights) && learnBody.insights.length > 0,
      'Learn response generated actionable planning insights',
    );
    assert(
      typeof learnBody.data.learningConfidence === 'number' && learnBody.data.learningConfidence > 0,
      'Profile has active learningConfidence score',
    );
    assert(!!learnBody.data.lastLearnedAt, 'Profile updated lastLearnedAt timestamp');

    // -------------------------------------------------------------------------
    // 7. POST /personalization/reset - RESTORE FACTORY DEFAULTS
    // -------------------------------------------------------------------------
    console.log('\n--- 7. Testing POST /personalization/reset (Factory Defaults) ---');

    const resetRes = await fetch(`${apiBase}/personalization/reset`, {
      method: 'POST',
      headers: authHeadersA,
    });
    assert(resetRes.status === 200, 'POST /personalization/reset returns 200 OK');
    const resetBody = await resetRes.json();
    assert(resetBody.success === true, 'Reset response contains success: true');

    const resetData = resetBody.data;
    assert(
      resetData.taskDuration.defaultMinutes === 45,
      'Task duration reset back to default 45 minutes',
    );
    assert(
      resetData.foodPreferences.dietType === 'BALANCED',
      'Diet type reset back to BALANCED',
    );
    assert(
      resetData.productivePeriods.chronotype === 'EARLY_BIRD',
      'Chronotype reset back to EARLY_BIRD',
    );
    assert(
      resetData.workingHours.start === '09:00' && resetData.workingHours.end === '18:00',
      'Working hours reset back to 09:00 - 18:00',
    );

    // -------------------------------------------------------------------------
    // 8. STRICT MULTI-TENANT ISOLATION
    // -------------------------------------------------------------------------
    console.log('\n--- 8. Testing Strict Multi-Tenant Data Isolation ---');

    // User B fetches their profile
    const getResB = await fetch(`${apiBase}/personalization`, { headers: authHeadersB });
    assert(getResB.status === 200, 'User B retrieves their own personalization profile');
    const profileB = (await getResB.json()).data;
    assert(profileB.userId !== profileA.userId, 'User B has unique distinct userId');

    // User B modifies their preferences to unique values
    await fetch(`${apiBase}/personalization`, {
      method: 'PUT',
      headers: authHeadersB,
      body: JSON.stringify({
        workingHours: { start: '12:00', end: '20:00' },
        productivePeriods: { chronotype: 'NIGHT_OWL' },
      }),
    });

    // Verify User B's profile updated
    const verifyResB = await fetch(`${apiBase}/personalization`, { headers: authHeadersB });
    const verifyDataB = (await verifyResB.json()).data;
    assert(
      verifyDataB.workingHours.start === '12:00' &&
        verifyDataB.productivePeriods.chronotype === 'NIGHT_OWL',
      'User B profile correctly updated to unique parameters',
    );

    // Verify User A was completely isolated and untouched
    const verifyResA = await fetch(`${apiBase}/personalization`, { headers: authHeadersA });
    const verifyDataA = (await verifyResA.json()).data;
    assert(
      verifyDataA.workingHours.start === '09:00' &&
        verifyDataA.productivePeriods.chronotype === 'EARLY_BIRD',
      'User A profile remains strictly unaffected by User B changes (Tenant Isolation Preserved)',
    );

    // -------------------------------------------------------------------------
    // 9. FRONTEND INTEGRATION VERIFICATION
    // -------------------------------------------------------------------------
    console.log('\n--- 9. Testing Frontend Files & Route Verification ---');

    const fePagePath = path.join(
      __dirname,
      'frontend',
      'src',
      'app',
      '(dashboard)',
      'settings',
      'personalization',
      'page.tsx',
    );
    const feApiPath = path.join(__dirname, 'frontend', 'src', 'lib', 'personalization-api.ts');
    const feSettingsPagePath = path.join(
      __dirname,
      'frontend',
      'src',
      'app',
      '(dashboard)',
      'settings',
      'page.tsx',
    );

    assert(fs.existsSync(fePagePath), 'Frontend Settings > Personalization page file exists');
    assert(fs.existsSync(feApiPath), 'Frontend personalization-api client file exists');
    assert(fs.existsSync(feSettingsPagePath), 'Frontend Settings page file exists');

    const pageContent = fs.readFileSync(fePagePath, 'utf8');
    assert(
      pageContent.includes('Preferred Working Hours') &&
        pageContent.includes('Typical Task Duration') &&
        pageContent.includes('Study & Learning Preferences') &&
        pageContent.includes('Commonly Missed Tasks') &&
        pageContent.includes('Productive Periods') &&
        pageContent.includes('Habit Stacking') &&
        pageContent.includes('Food & Meal Planning') &&
        pageContent.includes('Scheduling & Pacing'),
      'Frontend page contains comprehensive UI controls for all 8 planning dimensions',
    );

    assert(
      pageContent.includes('handleToggle') &&
        pageContent.includes('handleSaveAll') &&
        pageContent.includes('handleReset') &&
        pageContent.includes('handleLearnFromActivity'),
      'Frontend page implements toggle, save, reset, and activity learning handlers',
    );

    assert(
      pageContent.includes('Strict Planning-Only Privacy Guarantee') ||
        pageContent.includes('privacyNotice'),
      'Frontend page displays prominent strict planning-only privacy guarantee banner',
    );

    const settingsContent = fs.readFileSync(feSettingsPagePath, 'utf8');
    assert(
      settingsContent.includes('/settings/personalization'),
      'Settings page links seamlessly to /settings/personalization',
    );
  } catch (err) {
    console.error('\n❌ Unhandled error during verification:', err);
    failedTests++;
  } finally {
    if (testApp) {
      console.log('\nStopping test backend server...');
      await testApp.close();
      console.log('✅ Test server stopped.');
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log(`TOTAL TESTS: ${passedTests + failedTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('='.repeat(80));

  if (failedTests > 0) {
    console.error(`\n❌ Verification completed with ${failedTests} failure(s).`);
    process.exit(1);
  } else {
    console.log('\n🎉 ALL AI PERSONALIZATION TESTS PASSED PERFECTLY!');
  }
}

main();
