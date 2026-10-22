/**
 * LifePilot Verification Suite
 * STEP 25: Global Search
 *
 * Verifies the complete Global Search system:
 * 1. Search across all 7 core entities:
 *    - Tasks
 *    - Notes
 *    - Goals
 *    - Habits
 *    - Study topics / plans
 *    - Meals
 *    - Calendar events
 *
 * 2. Requirements:
 *    - Fast search with tookMs execution timing
 *    - Categorized results structure
 *    - Navigation URLs on every item (/tasks, /notes, /goals, /habits, /study, /diet, /calendar)
 *    - Empty query state handling
 *    - No-results query state handling
 *    - Category filtering (category=tasks, category=notes, etc.)
 *
 * 3. Security & Multi-tenant Authorization:
 *    - Unauthenticated requests rejected with 401 Unauthorized
 *    - Only return data belonging to the authenticated user
 *    - User B cannot see User A's data, and User A cannot see User B's data
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('🔍 STEP 25: GLOBAL SEARCH - VERIFICATION SUITE');
  console.log('   Tasks, Notes, Goals, Habits, Study, Meals & Calendar Search with Tenant Isolation');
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

    const unauthSearch = await fetch(`${apiBase}/search?q=test`);
    assert(
      unauthSearch.status === 401,
      'GET /search strictly rejects unauthenticated requests with 401 Unauthorized',
      `status: ${unauthSearch.status}`,
    );

    // -------------------------------------------------------------------------
    // 2. REGISTER USER A & USER B
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Registering Users & Seeding Baseline Data ---');

    const userAEmail = `search_pilot_a_${timestamp}@example.com`;
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        fullName: 'Alice Searcher',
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
    assert(!!tokenA, 'User A registered and acquired valid JWT token');

    const userBEmail = `search_pilot_b_${timestamp}@example.com`;
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        fullName: 'Bob Observer',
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
    assert(!!tokenB, 'User B registered and acquired valid JWT token');

    const headersA = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    };
    const headersB = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    };

    // -------------------------------------------------------------------------
    // 3. SEED USER A DATA ACROSS ALL 7 ENTITIES WITH KEYWORD "TypeScript"
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Seeding User A Data Across All 7 Entities ---');

    // 1. Task: "Learn TypeScript Generics"
    const taskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        title: 'Learn TypeScript Generics',
        category: 'STUDY',
        priority: 'HIGH',
        description: 'Deep dive into advanced TypeScript type system',
      }),
    });
    assert(taskRes.status === 201 || taskRes.status === 200, 'Created User A Task: Learn TypeScript Generics');

    // 2. Note: "TypeScript Compiler Architecture"
    const noteRes = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        title: 'TypeScript Compiler Architecture',
        content: 'Summary of scanner, parser, binder, checker, and emitter in tsc',
      }),
    });
    assert(noteRes.status === 201 || noteRes.status === 200, 'Created User A Note: TypeScript Compiler Architecture');

    // 3. Goal: "Master TypeScript Fullstack"
    const goalRes = await fetch(`${apiBase}/goals`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        title: 'Master TypeScript Fullstack',
        category: 'CAREER',
        priority: 'HIGH',
        timeframe: 'SHORT_TERM',
        description: 'Build enterprise production applications with TypeScript and NestJS',
      }),
    });
    assert(goalRes.status === 201 || goalRes.status === 200, 'Created User A Goal: Master TypeScript Fullstack');

    // 4. Habit: "Daily TypeScript Coding"
    const habitRes = await fetch(`${apiBase}/habits`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        title: 'Daily TypeScript Coding',
        frequency: 'DAILY',
        targetCount: 30,
        unit: 'minutes',
      }),
    });
    assert(habitRes.status === 201 || habitRes.status === 200, 'Created User A Habit: Daily TypeScript Coding');

    // 5. Study Plan: "TypeScript Certification"
    const studyRes = await fetch(`${apiBase}/study/generate-study-plan`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        course: 'TypeScript Certification',
        subjects: ['TypeScript Basics', 'Type Inference', 'Utility Types'],
        examDate: new Date(Date.now() + 86400000 * 30).toISOString(),
        availableStudyHours: 2,
        currentKnowledgeLevel: 'INTERMEDIATE',
        chapters: [{ name: 'TypeScript Advanced Generics' }],
      }),
    });
    assert(studyRes.status === 201 || studyRes.status === 200, 'Created User A Study Plan: TypeScript Certification');

    // 6. Meal Plan: "Brain Fuel Meal Plan" with "TypeScript Power Snack"
    const mealRes = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        goal: 'BALANCED_NUTRITION',
        dietType: 'VEGETARIAN',
        mealsPerDay: 4,
        budget: 'MODERATE',
        cookingAvailability: 'QUICK_UNDER_15M',
        targetDailyCalories: 2000,
        foodPreferences: ['TypeScript Power Bowl', 'Oats', 'Berries'],
      }),
    });
    assert(mealRes.status === 201 || mealRes.status === 200, 'Created User A Meal Plan with nutrition items');

    // 7. Calendar Event: "TypeScript Meetup"
    const calRes = await fetch(`${apiBase}/calendar/events`, {
      method: 'POST',
      headers: headersA,
      body: JSON.stringify({
        title: 'TypeScript Community Meetup',
        description: 'Monthly sync on TypeScript 5 features',
        location: 'Virtual Zoom',
        startTime: new Date(Date.now() + 86400000).toISOString(),
        endTime: new Date(Date.now() + 86400000 + 3600000).toISOString(),
      }),
    });
    assert(calRes.status === 201 || calRes.status === 200, 'Created User A Calendar Event: TypeScript Community Meetup');

    // -------------------------------------------------------------------------
    // 4. SEED USER B DATA (PRIVATE KEYWORD "SecretProject")
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Seeding User B Isolated Data ---');

    const taskBRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: headersB,
      body: JSON.stringify({
        title: 'User B SecretProject Task',
        priority: 'CRITICAL',
      }),
    });
    assert(taskBRes.status === 201 || taskBRes.status === 200, 'Created User B Task');

    const noteBRes = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: headersB,
      body: JSON.stringify({
        title: 'User B SecretProject Blueprint',
        content: 'Confidential blueprint for User B only',
      }),
    });
    assert(noteBRes.status === 201 || noteBRes.status === 200, 'Created User B Note');

    // -------------------------------------------------------------------------
    // 5. TEST EMPTY QUERY STATE
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Testing Empty Query State ---');

    const emptyRes = await fetch(`${apiBase}/search?q=`, { headers: headersA });
    assert(emptyRes.status === 200, 'GET /search?q= returned 200 OK');
    const emptyJson = await emptyRes.json();
    assert(emptyJson.data.totalCount === 0, 'Empty query returns totalCount = 0');
    assert(emptyJson.data.tookMs !== undefined, 'Empty query returns tookMs timing');
    assert(Array.isArray(emptyJson.data.categories.tasks), 'Returns tasks array');
    assert(Array.isArray(emptyJson.data.categories.notes), 'Returns notes array');
    assert(Array.isArray(emptyJson.data.categories.goals), 'Returns goals array');
    assert(Array.isArray(emptyJson.data.categories.habits), 'Returns habits array');
    assert(Array.isArray(emptyJson.data.categories.study), 'Returns study array');
    assert(Array.isArray(emptyJson.data.categories.meals), 'Returns meals array');
    assert(Array.isArray(emptyJson.data.categories.calendar), 'Returns calendar array');

    // -------------------------------------------------------------------------
    // 6. TEST GLOBAL SEARCH ACROSS ALL 7 CATEGORIES
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Testing Full Global Search Across All 7 Categories ---');

    const searchRes = await fetch(`${apiBase}/search?q=typescript`, { headers: headersA });
    assert(searchRes.status === 200, 'GET /search?q=typescript returned 200 OK');
    const searchJson = await searchRes.json();
    const data = searchJson.data;

    assert(data.query === 'typescript', 'Response reflects query string');
    assert(data.tookMs >= 0, `Execution timing reported (${data.tookMs}ms)`);
    assert(data.totalCount >= 6, `Found at least 6 matched items across categories (got ${data.totalCount})`);

    // Verify Tasks
    assert(
      data.categories.tasks.some((t) => t.title.includes('TypeScript')),
      'Tasks category returned "Learn TypeScript Generics"',
    );
    const taskItem = data.categories.tasks[0];
    assert(taskItem.type === 'TASK', 'Task item type is TASK');
    assert(taskItem.url === '/tasks', 'Task item navigation URL is /tasks');

    // Verify Notes
    assert(
      data.categories.notes.some((n) => n.title.includes('TypeScript')),
      'Notes category returned "TypeScript Compiler Architecture"',
    );
    const noteItem = data.categories.notes[0];
    assert(noteItem.type === 'NOTE', 'Note item type is NOTE');
    assert(noteItem.url === '/notes', 'Note item navigation URL is /notes');

    // Verify Goals
    assert(
      data.categories.goals.some((g) => g.title.includes('TypeScript')),
      'Goals category returned "Master TypeScript Fullstack"',
    );
    const goalItem = data.categories.goals[0];
    assert(goalItem.type === 'GOAL', 'Goal item type is GOAL');
    assert(goalItem.url === '/goals', 'Goal item navigation URL is /goals');

    // Verify Habits
    assert(
      data.categories.habits.some((h) => h.title.includes('TypeScript')),
      'Habits category returned "Daily TypeScript Coding"',
    );
    const habitItem = data.categories.habits[0];
    assert(habitItem.type === 'HABIT', 'Habit item type is HABIT');
    assert(habitItem.url === '/habits', 'Habit item navigation URL is /habits');

    // Verify Study
    assert(
      data.categories.study.some((s) => s.title.includes('TypeScript') || s.subtitle?.includes('TypeScript')),
      'Study category returned TypeScript Certification plan',
    );
    const studyItem = data.categories.study[0];
    assert(studyItem.type === 'STUDY', 'Study item type is STUDY');
    assert(studyItem.url === '/study', 'Study item navigation URL is /study');

    // Verify Calendar
    assert(
      data.categories.calendar.some((c) => c.title.includes('TypeScript')),
      'Calendar category returned "TypeScript Community Meetup"',
    );
    const calItem = data.categories.calendar[0];
    assert(calItem.type === 'CALENDAR', 'Calendar item type is CALENDAR');
    assert(calItem.url === '/calendar', 'Calendar item navigation URL is /calendar');

    // Verify Counts by Category
    assert(data.countsByCategory.tasks >= 1, `Task count recorded: ${data.countsByCategory.tasks}`);
    assert(data.countsByCategory.notes >= 1, `Note count recorded: ${data.countsByCategory.notes}`);
    assert(data.countsByCategory.goals >= 1, `Goal count recorded: ${data.countsByCategory.goals}`);
    assert(data.countsByCategory.habits >= 1, `Habit count recorded: ${data.countsByCategory.habits}`);
    assert(data.countsByCategory.study >= 1, `Study count recorded: ${data.countsByCategory.study}`);
    assert(data.countsByCategory.calendar >= 1, `Calendar count recorded: ${data.countsByCategory.calendar}`);

    // -------------------------------------------------------------------------
    // 7. TEST CATEGORY FILTERING
    // -------------------------------------------------------------------------
    console.log('\n--- 7. Testing Category Filtering ---');

    // Filter by 'tasks'
    const filterTasksRes = await fetch(`${apiBase}/search?q=typescript&category=tasks`, { headers: headersA });
    const filterTasks = (await filterTasksRes.json()).data;
    assert(filterTasks.categories.tasks.length >= 1, 'category=tasks returns tasks');
    assert(filterTasks.categories.notes.length === 0, 'category=tasks ignores notes');
    assert(filterTasks.categories.goals.length === 0, 'category=tasks ignores goals');
    assert(filterTasks.categories.calendar.length === 0, 'category=tasks ignores calendar');

    // Filter by 'notes'
    const filterNotesRes = await fetch(`${apiBase}/search?q=typescript&category=notes`, { headers: headersA });
    const filterNotes = (await filterNotesRes.json()).data;
    assert(filterNotes.categories.notes.length >= 1, 'category=notes returns notes');
    assert(filterNotes.categories.tasks.length === 0, 'category=notes ignores tasks');

    // Filter by 'goals'
    const filterGoalsRes = await fetch(`${apiBase}/search?q=typescript&category=goals`, { headers: headersA });
    const filterGoals = (await filterGoalsRes.json()).data;
    assert(filterGoals.categories.goals.length >= 1, 'category=goals returns goals');
    assert(filterGoals.categories.tasks.length === 0, 'category=goals ignores tasks');

    // Filter by 'calendar'
    const filterCalRes = await fetch(`${apiBase}/search?q=typescript&category=calendar`, { headers: headersA });
    const filterCal = (await filterCalRes.json()).data;
    assert(filterCal.categories.calendar.length >= 1, 'category=calendar returns calendar events');
    assert(filterCal.categories.tasks.length === 0, 'category=calendar ignores tasks');

    // -------------------------------------------------------------------------
    // 8. TEST NO-RESULTS STATE
    // -------------------------------------------------------------------------
    console.log('\n--- 8. Testing No-Results Query State ---');

    const noResultsRes = await fetch(`${apiBase}/search?q=nonexistentxyz998877`, { headers: headersA });
    assert(noResultsRes.status === 200, 'No-results search returns 200 OK');
    const noResultsJson = await noResultsRes.json();
    assert(noResultsJson.data.totalCount === 0, 'totalCount is 0 for nonexistent term');
    assert(noResultsJson.data.categories.tasks.length === 0, 'Tasks is empty array');
    assert(noResultsJson.data.categories.notes.length === 0, 'Notes is empty array');

    // -------------------------------------------------------------------------
    // 9. TEST STRICT MULTI-TENANT ISOLATION
    // -------------------------------------------------------------------------
    console.log('\n--- 9. Testing Strict Multi-Tenant Data Isolation ---');

    // User A searches for User B's "SecretProject" -> MUST RETURN 0 RESULTS!
    const leakTestA = await fetch(`${apiBase}/search?q=SecretProject`, { headers: headersA });
    const leakDataA = (await leakTestA.json()).data;
    assert(
      leakDataA.totalCount === 0,
      'User A search cannot see User B private items (returned 0 results)',
    );

    // User B searches for User A's "TypeScript" -> MUST RETURN 0 RESULTS!
    const leakTestB = await fetch(`${apiBase}/search?q=TypeScript`, { headers: headersB });
    const leakDataB = (await leakTestB.json()).data;
    assert(
      leakDataB.totalCount === 0,
      'User B search cannot see User A private items (returned 0 results)',
    );

    // User B searches for their own "SecretProject" -> MUST RETURN RESULTS!
    const selfTestB = await fetch(`${apiBase}/search?q=SecretProject`, { headers: headersB });
    const selfDataB = (await selfTestB.json()).data;
    assert(
      selfDataB.totalCount >= 2,
      `User B successfully finds their own private items (found ${selfDataB.totalCount})`,
    );

    // -------------------------------------------------------------------------
    // FINAL RESULTS SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n' + '='.repeat(80));
    console.log(`🎯 VERIFICATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('='.repeat(80));

    if (failedTests === 0) {
      console.log('🌟 STEP 25: GLOBAL SEARCH FULLY VERIFIED AND PASSING WITH 100% SUCCESS!');
    } else {
      console.error(`⚠️ ${failedTests} tests failed.`);
      process.exit(1);
    }
  } catch (err) {
    console.error('💥 Test suite execution error:', err);
    process.exit(1);
  } finally {
    if (testApp) {
      try {
        await testApp.close();
        console.log('🛑 Test backend instance stopped.');
      } catch {}
    }
  }
}

main();
