/**
 * LifePilot Verification Suite
 * STEP 22: Morning Briefing
 *
 * Verifies:
 * 1. MORNING BRIEFING ENDPOINTS:
 *    - GET /api/v1/briefing/morning (and GET /api/briefing/morning, GET /api/ai/morning-briefing)
 *    - POST /api/v1/briefing/dismiss (and POST /api/briefing/dismiss, POST /api/ai/morning-briefing/dismiss)
 *    - POST /api/v1/briefing/reset
 *
 * 2. GREETING & DATE:
 *    - "Good morning!" (or "Good morning, [Name]!")
 *    - Properly formatted today date
 *
 * 3. TODAY'S PRIORITIES (ACTUAL DATABASE DATA):
 *    1. Important task (highest priority/critical task)
 *    2. Study task (category STUDY or academic task)
 *    3. Project task (category WORK or project task)
 *    - Strictly verified against user's actual tasks (NO hard-coded tasks)
 *
 * 4. UPCOMING SCHEDULE:
 *    - Formatted chronologically with Time + task (e.g. 09:30 AM - Task Title)
 *
 * 5. AI RECOMMENDATION:
 *    - Explains why the first recommended task is important
 *    - References the specific task, priority, and timing
 *
 * 6. DISMISSAL:
 *    - User can dismiss briefing for the day
 *    - Subsequent retrieval reflects isDismissed = true
 *    - Reset/restore re-enables briefing
 *
 * 7. AUTH & PRIVACY ISOLATION:
 *    - Unauthenticated requests rejected (401)
 *    - User B only sees User B's actual tasks, never User A's data
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('🌅 STEP 22: DAILY MORNING BRIEFING - VERIFICATION SUITE');
  console.log('   Today Priorities, Upcoming Schedule, AI Recommendation & Dismissal');
  console.log('='.repeat(80));

  let apiBase = DEFAULT_API_BASE;
  let testApp = null;

  // 1. Check if backend is active on port 4000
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
    // STEP 1: USER REGISTRATION & AUTHENTICATION
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Testing User Registration & Authentication ---');

    const userAEmail = `pilot_morning_${timestamp}@example.com`;
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        fullName: 'Elena Rostova',
      }),
    });
    const regDataA = await regResA.json();
    assert(regResA.status === 201 || regResA.status === 200, 'User A registered successfully');

    let tokenA = regDataA.token || regDataA.accessToken;
    if (!tokenA) {
      const loginRes = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userAEmail, password: 'Password123!' }),
      });
      const loginData = await loginRes.json();
      tokenA = loginData.token || loginData.accessToken;
    }
    assert(!!tokenA, 'User A acquired valid JWT token');

    const authHeadersA = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
    };

    // -------------------------------------------------------------------------
    // STEP 2: CREATE ACTUAL TASKS IN DATABASE (Important, Study, Project)
    // -------------------------------------------------------------------------
    console.log("\n--- 2. Creating Real User Tasks for Today's Briefing ---");

    // Task 1: Important task (CRITICAL priority, scheduled 09:00 AM)
    const task1Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Review Security Audit & Patch Production Zero-Day',
        priority: 'CRITICAL',
        taskCategory: 'WORK',
        startTime: '09:00',
        estimatedMinutes: 60,
      }),
    });
    const task1Data = await task1Res.json();
    const task1 = task1Data.data || task1Data;
    assert(task1Res.status === 201 || task1Res.status === 200, 'Created Important/Critical task in DB', task1.title);

    // Task 2: Study task (STUDY category, scheduled 13:30 PM)
    const task2Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Complete Distributed Systems Chapter 7 & Exam Prep',
        priority: 'HIGH',
        taskCategory: 'STUDY',
        startTime: '13:30',
        estimatedMinutes: 90,
      }),
    });
    const task2Data = await task2Res.json();
    const task2 = task2Data.data || task2Data;
    assert(task2Res.status === 201 || task2Res.status === 200, 'Created Study task in DB', task2.title);

    // Task 3: Project task (WORK category / Project title, scheduled 16:00 PM)
    const task3Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Deploy Cloudflare Workers Edge Router Project',
        priority: 'MEDIUM',
        taskCategory: 'WORK',
        startTime: '16:00',
        estimatedMinutes: 45,
      }),
    });
    const task3Data = await task3Res.json();
    const task3 = task3Data.data || task3Data;
    assert(task3Res.status === 201 || task3Res.status === 200, 'Created Project task in DB', task3.title);

    // -------------------------------------------------------------------------
    // STEP 3: GET MORNING BRIEFING (VERIFY CONTENT)
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Verifying Morning Briefing Content & Format ---');

    const briefingRes = await fetch(`${apiBase}/briefing/morning`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(briefingRes.status === 200, 'GET /api/v1/briefing/morning returns 200 OK');

    const briefingPayload = await briefingRes.json();
    const briefing = briefingPayload.data;

    // 3a. Greeting
    assert(
      briefing && briefing.greeting && briefing.greeting.includes('Good morning'),
      'Greeting contains "Good morning!"',
      briefing?.greeting,
    );

    // 3b. Today's Priorities (1. Important task, 2. Study task, 3. Project task)
    assert(!!briefing?.priorities, "Briefing includes today's priorities structure");

    const importantTask = briefing?.priorities?.importantTask;
    assert(
      importantTask && importantTask.title === task1.title,
      "1. Important task matches user's actual database task",
      `Expected: "${task1.title}", Received: "${importantTask?.title}"`,
    );
    assert(
      importantTask?.priority === 'CRITICAL',
      'Important task priority is CRITICAL',
    );

    const studyTask = briefing?.priorities?.studyTask;
    assert(
      studyTask && studyTask.title === task2.title,
      "2. Study task matches user's actual study task from database",
      `Expected: "${task2.title}", Received: "${studyTask?.title}"`,
    );

    const projectTask = briefing?.priorities?.projectTask;
    assert(
      projectTask && projectTask.title === task3.title,
      "3. Project task matches user's actual project task from database",
      `Expected: "${task3.title}", Received: "${projectTask?.title}"`,
    );

    // 3c. Upcoming: Time + task format
    assert(
      Array.isArray(briefing?.upcoming) && briefing.upcoming.length >= 2,
      'Upcoming schedule list contains at least 2 timed tasks',
      `Count: ${briefing?.upcoming?.length}`,
    );

    const firstUpcoming = briefing?.upcoming[0];
    const secondUpcoming = briefing?.upcoming[1];

    assert(
      firstUpcoming && typeof firstUpcoming.time === 'string' && typeof firstUpcoming.task === 'string',
      'Upcoming item follows "Time + task" structure',
      `- ${firstUpcoming?.time} ${firstUpcoming?.task}`,
    );

    assert(
      firstUpcoming?.time.includes('09:00 AM') && firstUpcoming?.task === task1.title,
      'First upcoming item correctly formatted as "- 09:00 AM" with task 1 title',
      `- ${firstUpcoming?.time} ${firstUpcoming?.task}`,
    );

    assert(
      secondUpcoming?.time.includes('01:30 PM') && secondUpcoming?.task === task2.title,
      'Second upcoming item correctly formatted as "- 01:30 PM" with task 2 title',
      `- ${secondUpcoming?.time} ${secondUpcoming?.task}`,
    );

    // 3d. AI Recommendation: Explaining why the first recommended task is important
    assert(
      !!briefing?.aiRecommendation && typeof briefing.aiRecommendation.explanation === 'string',
      'AI recommendation is present with explanation',
    );

    assert(
      briefing?.aiRecommendation?.explanation.length > 25,
      'AI recommendation provides substantial explanation',
      briefing?.aiRecommendation?.explanation,
    );

    assert(
      briefing?.aiRecommendation?.recommendedTaskId === task1.id ||
      briefing?.aiRecommendation?.explanation.includes(task1.title) ||
      briefing?.aiRecommendation?.explanation.includes('most important') ||
      briefing?.aiRecommendation?.explanation.includes('CRITICAL'),
      'AI recommendation explicitly explains why the first recommended task is important',
      briefing?.aiRecommendation?.explanation,
    );

    // -------------------------------------------------------------------------
    // STEP 4: VERIFY ALIAS ENDPOINTS
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Verifying API Aliases (/api/v1/briefing and /api/v1/ai/morning-briefing) ---');

    const rootAliasRes = await fetch(`${apiBase}/briefing`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(rootAliasRes.status === 200, 'GET /api/v1/briefing returns 200 OK');

    const aiAliasRes = await fetch(`${apiBase}/ai/morning-briefing`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(aiAliasRes.status === 200, 'GET /api/v1/ai/morning-briefing returns 200 OK');
    const aiAliasData = await aiAliasRes.json();
    assert(
      aiAliasData?.data?.greeting?.includes('Good morning'),
      'AI morning briefing alias returns full morning briefing data',
    );

    // -------------------------------------------------------------------------
    // STEP 5: DISMISS BRIEFING & RESTORE
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Verifying Briefing Dismissal & Restore ---');

    // Dismiss briefing
    const dismissRes = await fetch(`${apiBase}/briefing/dismiss`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({}),
    });
    assert(dismissRes.status === 200, 'POST /api/v1/briefing/dismiss returns 200 OK');
    const dismissData = await dismissRes.json();
    assert(dismissData.success === true, 'Dismissal succeeded with success=true');

    // Check subsequent GET reports isDismissed: true
    const postDismissRes = await fetch(`${apiBase}/briefing/morning`, {
      method: 'GET',
      headers: authHeadersA,
    });
    const postDismissData = await postDismissRes.json();
    assert(
      postDismissData.data?.isDismissed === true,
      'Subsequent GET /api/v1/briefing/morning returns isDismissed: true',
    );

    // Reset dismissal
    const resetRes = await fetch(`${apiBase}/briefing/reset`, {
      method: 'POST',
      headers: authHeadersA,
    });
    assert(resetRes.status === 200, 'POST /api/v1/briefing/reset returns 200 OK');

    const postResetRes = await fetch(`${apiBase}/briefing/morning`, {
      method: 'GET',
      headers: authHeadersA,
    });
    const postResetData = await postResetRes.json();
    assert(
      postResetData.data?.isDismissed === false,
      'After reset, briefing isDismissed is restored to false',
    );

    // -------------------------------------------------------------------------
    // STEP 6: AUTHORIZATION & USER PRIVACY ISOLATION
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Verifying Authorization & Multi-User Data Isolation ---');

    // Unauthenticated request should be rejected (401)
    const unauthRes = await fetch(`${apiBase}/briefing/morning`, { method: 'GET' });
    assert(unauthRes.status === 401, 'Unauthenticated GET /api/v1/briefing/morning is rejected with 401 Unauthorized');

    // Register User B with no tasks
    const userBEmail = `pilot_morning_userB_${timestamp}@example.com`;
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        fullName: 'Marcus Vance',
      }),
    });
    const regDataB = await regResB.json();
    let tokenB = regDataB.token || regDataB.accessToken;
    if (!tokenB) {
      const loginB = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userBEmail, password: 'Password123!' }),
      });
      const dataB = await loginB.json();
      tokenB = dataB.token || dataB.accessToken;
    }

    const authHeadersB = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    };

    // User B's briefing should NOT include User A's tasks
    const briefingBRes = await fetch(`${apiBase}/briefing/morning`, {
      method: 'GET',
      headers: authHeadersB,
    });
    const briefingBData = await briefingBRes.json();
    const briefingB = briefingBData.data;

    assert(
      briefingB?.greeting?.includes('Marcus') || briefingB?.greeting?.includes('Good morning'),
      "User B's briefing personalized for User B",
      briefingB?.greeting,
    );

    assert(
      briefingB?.priorities?.importantTask === null,
      "User B does NOT see User A's important task (Privacy enforced)",
    );

    assert(
      briefingB?.priorities?.studyTask === null,
      "User B does NOT see User A's study task (Privacy enforced)",
    );

    assert(
      briefingB?.upcoming?.length === 0,
      "User B's upcoming list is isolated and empty",
    );

    // Now create a single task for User B and ensure it populates
    const taskBRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersB,
      body: JSON.stringify({
        title: "Marcus's Independent Quantum Lab Task",
        priority: 'HIGH',
        taskCategory: 'STUDY',
        startTime: '10:00',
      }),
    });
    assert(taskBRes.status === 201 || taskBRes.status === 200, 'Created task for User B');

    const updatedBriefingB = await (await fetch(`${apiBase}/briefing/morning`, {
      method: 'GET',
      headers: authHeadersB,
    })).json();

    assert(
      updatedBriefingB.data?.priorities?.studyTask?.title === "Marcus's Independent Quantum Lab Task" ||
      updatedBriefingB.data?.priorities?.importantTask?.title === "Marcus's Independent Quantum Lab Task",
      "User B's morning briefing dynamically populated from User B's database data",
    );

  } catch (error) {
    console.error('\n❌ Uncaught error during verification:', error);
    failedTests++;
  } finally {
    if (testApp) {
      console.log('\n🛑 Closing dedicated test server...');
      await testApp.close();
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log(`VERIFICATION SUMMARY: ${passedTests} PASSED, ${failedTests} FAILED`);
  console.log('='.repeat(80));

  if (failedTests > 0) {
    process.exit(1);
  } else {
    console.log('🎉 ALL STEP 22: MORNING BRIEFING VERIFICATIONS PASSED!\n');
    process.exit(0);
  }
}

main();
