/**
 * LifePilot Verification Suite
 * STEP 23: Night Review
 *
 * Verifies:
 * 1. NIGHT REVIEW ENDPOINTS:
 *    - GET /api/v1/briefing/night (and alias GET /api/ai/night-review)
 *    - POST /api/v1/briefing/night/reschedule (and alias POST /api/ai/night-review/reschedule)
 *    - POST /api/v1/briefing/night/save (and alias POST /api/ai/night-review/save)
 *    - GET /api/v1/briefing/night/analytics
 *
 * 2. END-OF-DAY DATA REQUIREMENTS:
 *    - Completed tasks (tasks completed today with titles, priorities, categories, count)
 *    - Missed tasks (tasks scheduled for today that were not completed or overdue)
 *    - Study time (formatted duration + minutes calculated from study sessions/tasks)
 *    - Focus time (formatted duration + deep work minutes + sessions count)
 *    - Habit completion (rate %, target vs completed count, habits list)
 *    - Tomorrow's important tasks (tasks scheduled for tomorrow, sorted by priority)
 *
 * 3. INTERACTIVE RESCHEDULING & SAFETY:
 *    - Prompt is strictly: "What would you like to move to tomorrow?"
 *    - Allows user to select tasks
 *    - STRICT SAFETY: Requires confirmation before rescheduling (unconfirmed request is rejected or flagged)
 *    - On confirmation, moves selected tasks to tomorrow's date with status TODO
 *
 * 4. ANALYTICS PERSISTENCE:
 *    - Stores review information for analytics (completed, missed, moved, study, focus, habit, mood, notes)
 *    - Verifies analytics retrieval
 *
 * 5. AUTH & PRIVACY ISOLATION:
 *    - Unauthenticated requests rejected (401)
 *    - User B only sees User B's review and tasks, never User A's data
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('🌙 STEP 23: NIGHT REVIEW - VERIFICATION SUITE');
  console.log('   Completed, Missed, Study, Focus, Habits, Tomorrow Tasks, Rescheduling & Analytics');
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
  const todayStr = new Date().toISOString().split('T')[0];
  const [y, m, d] = todayStr.split('-').map(Number);
  const tomorrowDateUtc = new Date(Date.UTC(y, m - 1, d + 1));
  const tomorrowStr = tomorrowDateUtc.toISOString().split('T')[0];

  try {
    // -------------------------------------------------------------------------
    // STEP 1: USER REGISTRATION & AUTHENTICATION
    // -------------------------------------------------------------------------
    console.log('\n--- 1. Testing User Registration & Authentication ---');

    const userAEmail = `pilot_night_${timestamp}@example.com`;
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        fullName: 'Maya Lin',
      }),
    });
    assert(regResA.status === 201 || regResA.status === 200, 'User A registered successfully');
    const regDataA = await regResA.json();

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
    // STEP 2: CREATE ACTUAL TASKS IN DATABASE (Completed, Missed, Tomorrow)
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Creating Real Tasks: Completed, Missed & Tomorrow ---');

    // 2a. Task 1: Completed Task Today
    const task1Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Complete Distributed Systems Paper Analysis',
        priority: 'HIGH',
        category: 'STUDY',
        taskCategory: 'STUDY',
        date: todayStr,
        actualMinutes: 60,
        estimatedMinutes: 60,
      }),
    });
    const task1Data = await task1Res.json();
    const task1 = task1Data.data || task1Data;

    // Mark Task 1 as completed
    const completeRes = await fetch(`${apiBase}/tasks/${task1.id}/complete`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ completed: true }),
    });
    assert(completeRes.status === 200, 'Task 1 created and marked COMPLETED for today');

    // 2b. Task 2: Missed Task 1 (Scheduled today, unfinished)
    const task2Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Implement Night Review API Endpoint',
        priority: 'CRITICAL',
        taskCategory: 'WORK',
        date: todayStr,
        startTime: '15:00',
        estimatedMinutes: 90,
      }),
    });
    const task2Data = await task2Res.json();
    const task2 = task2Data.data || task2Data;
    assert(task2Res.status === 201 || task2Res.status === 200, 'Created Missed Task 1 (Critical Work task)');

    // 2c. Task 3: Missed Task 2 (Scheduled today, unfinished)
    const task3Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Review Advanced Linear Algebra Chapter 4',
        priority: 'HIGH',
        taskCategory: 'STUDY',
        date: todayStr,
        startTime: '17:30',
        estimatedMinutes: 45,
      }),
    });
    const task3Data = await task3Res.json();
    const task3 = task3Data.data || task3Data;
    assert(task3Res.status === 201 || task3Res.status === 200, 'Created Missed Task 2 (Study task)');

    // 2d. Task 4: Tomorrow's Important Task
    const task4Res = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Deploy High-Availability Edge Cluster to Production',
        priority: 'CRITICAL',
        taskCategory: 'WORK',
        date: tomorrowStr,
        startTime: '10:00',
        estimatedMinutes: 120,
      }),
    });
    const task4Data = await task4Res.json();
    const task4 = task4Data.data || task4Data;
    assert(task4Res.status === 201 || task4Res.status === 200, "Created Tomorrow's Important Task in DB");

    // -------------------------------------------------------------------------
    // STEP 3: CREATE FOCUS SESSION & HABIT DATA
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Creating Focus Session & Daily Habit Data ---');

    // 3a. Focus Session for today (50 mins Pomodoro / Deep Work)
    const focusRes = await fetch(`${apiBase}/focus/sessions`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        focusType: 'DEEP_WORK',
        durationMinutes: 50,
        distractions: 1,
        notes: 'Deep focus on systems research study prep',
        taskId: task1.id,
      }),
    });
    assert(focusRes.status === 201 || focusRes.status === 200, 'Logged 50m Deep Work Focus Session for today');

    // 3b. Daily Habit
    const habitRes = await fetch(`${apiBase}/habits`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Evening Reflection & 30m Reading',
        targetCount: 1,
        frequency: 'DAILY',
        unit: 'session',
      }),
    });
    const habitData = await habitRes.json();
    const habit = habitData.data || habitData;
    assert(habitRes.status === 201 || habitRes.status === 200, 'Created Daily Habit in DB', habit?.title);

    // Check in habit log for today
    if (habit?.id) {
      await fetch(`${apiBase}/habits/${habit.id}/checkin`, {
        method: 'POST',
        headers: authHeadersA,
        body: JSON.stringify({ count: 1 }),
      });
    }

    // -------------------------------------------------------------------------
    // STEP 4: VERIFY NIGHT REVIEW ENDPOINTS & REQUIRED CONTENT
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Verifying Night Review Content & Format ---');

    const reviewRes = await fetch(`${apiBase}/briefing/night`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(reviewRes.status === 200, 'GET /api/v1/briefing/night returns 200 OK');

    const reviewPayload = await reviewRes.json();
    const review = reviewPayload.data;

    // 4a. Completed Tasks
    assert(
      Array.isArray(review?.completedTasks) && review.completedTasks.length >= 1,
      'Shows Completed tasks list',
      `Found ${review?.completedTasks?.length || 0} completed tasks`,
    );
    const hasCompletedTask = review?.completedTasks?.some((t) => t.id === task1.id);
    assert(hasCompletedTask, 'Completed task 1 is present in completedTasks list');

    // 4b. Missed Tasks
    assert(
      Array.isArray(review?.missedTasks) && review.missedTasks.length >= 2,
      'Shows Missed tasks list',
      `Found ${review?.missedTasks?.length || 0} missed tasks`,
    );
    const hasMissedTask2 = review?.missedTasks?.some((t) => t.id === task2.id);
    const hasMissedTask3 = review?.missedTasks?.some((t) => t.id === task3.id);
    assert(hasMissedTask2 && hasMissedTask3, 'Both unfinished tasks appear in missedTasks list');

    // 4c. Study Time
    assert(
      review?.studyTime && typeof review.studyTime.minutes === 'number',
      'Shows Study time metrics',
      `Study minutes: ${review?.studyTime?.minutes}, Formatted: ${review?.studyTime?.formatted}`,
    );
    assert(
      review?.studyTime?.minutes > 0,
      'Study time includes completed study task duration (> 0 mins)',
    );

    // 4d. Focus Time
    assert(
      review?.focusTime && typeof review.focusTime.minutes === 'number',
      'Shows Focus time metrics',
      `Focus minutes: ${review?.focusTime?.minutes}, Formatted: ${review?.focusTime?.formatted}`,
    );
    assert(
      review?.focusTime?.minutes >= 50,
      'Focus time reflects 50m logged deep work session',
    );

    // 4e. Habit Completion
    assert(
      review?.habitCompletion && typeof review?.habitCompletion?.completionRate === 'number',
      'Shows Habit completion status',
      `Completion rate: ${review?.habitCompletion?.completionRate}%`,
    );

    // 4f. Tomorrow's Important Tasks
    assert(
      Array.isArray(review?.tomorrowImportantTasks) && review.tomorrowImportantTasks.length >= 1,
      "Shows Tomorrow's important tasks",
      `Found ${review?.tomorrowImportantTasks?.length || 0} tasks for tomorrow`,
    );
    const hasTomorrowTask = review?.tomorrowImportantTasks?.some((t) => t.id === task4.id);
    assert(hasTomorrowTask, "Tomorrow's critical production deployment task is present");

    // 4g. Exact Reschedule Question Prompt
    const expectedPrompt = 'What would you like to move to tomorrow?';
    assert(
      review?.reschedulePrompt === expectedPrompt,
      `Asks exactly: "${expectedPrompt}"`,
      `Received: "${review?.reschedulePrompt}"`,
    );

    // 4h. Verify Alias Endpoint GET /api/ai/night-review
    const aiReviewRes = await fetch(`${apiBase}/ai/night-review`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(aiReviewRes.status === 200, 'GET /api/ai/night-review alias returns 200 OK');

    // -------------------------------------------------------------------------
    // STEP 5: INTERACTIVE RESCHEDULING & CONFIRMATION SAFETY
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Verifying Rescheduling Workflow & Confirmation Safety ---');

    const tasksToReschedule = [task2.id, task3.id];

    // 5a. Unconfirmed Reschedule MUST Require Confirmation
    console.log('  Testing unconfirmed reschedule request...');
    const unconfirmedRes = await fetch(`${apiBase}/briefing/night/reschedule`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        taskIds: tasksToReschedule,
        confirmed: false, // Confirmation NOT granted yet!
      }),
    });

    const unconfirmedData = await unconfirmedRes.json();
    assert(
      unconfirmedData.requiresConfirmation === true || unconfirmedData.data?.requiresConfirmation === true,
      'Unconfirmed reschedule enforces safety constraint: requiresConfirmation = true',
      unconfirmedData.message,
    );
    assert(
      unconfirmedData.success === false,
      'Tasks are NOT rescheduled without explicit user confirmation',
    );

    // Verify tasks are still today's date
    const checkTask2 = await (await fetch(`${apiBase}/tasks/${task2.id}`, { headers: authHeadersA })).json();
    const task2Current = checkTask2.data || checkTask2;
    const task2DateStr = task2Current.date ? String(task2Current.date).slice(0, 10) : '';
    assert(task2DateStr === todayStr, 'Task 2 retained today date prior to confirmation');

    // 5b. Confirmed Reschedule: Move selected tasks to tomorrow
    console.log('  Testing confirmed reschedule request...');
    const confirmedRes = await fetch(`${apiBase}/briefing/night/reschedule`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        taskIds: tasksToReschedule,
        confirmed: true, // User clicked confirmation!
        targetDate: tomorrowStr,
      }),
    });
    assert(confirmedRes.status === 200, 'POST /api/v1/briefing/night/reschedule returns 200 OK');

    const confirmedData = await confirmedRes.json();
    assert(
      confirmedData.success === true,
      'Confirmed reschedule succeeded with success = true',
    );
    assert(
      (confirmedData.data?.rescheduledCount || confirmedData.rescheduledCount) === 2,
      'Confirmed reschedule moved exactly 2 selected tasks',
    );

    // 5c. Verify tasks now have tomorrow's date in database
    const verifyRescheduledTask = await (await fetch(`${apiBase}/tasks/${task2.id}`, { headers: authHeadersA })).json();
    const rescheduledTask = verifyRescheduledTask.data || verifyRescheduledTask;
    const newDateStr = rescheduledTask.date ? String(rescheduledTask.date).slice(0, 10) : '';
    assert(
      newDateStr === tomorrowStr,
      'Rescheduled task 2 successfully updated to tomorrow date in database',
      `Expected: ${tomorrowStr}, Got: ${newDateStr}`,
    );

    // 5d. Subsequent Night Review reflects updated state
    const updatedReviewRes = await fetch(`${apiBase}/briefing/night`, {
      method: 'GET',
      headers: authHeadersA,
    });
    const updatedReview = (await updatedReviewRes.json()).data;
    assert(
      updatedReview.missedTasksCount < review.missedTasksCount,
      'Subsequent Night Review reflects reduced missed tasks count after moving to tomorrow',
      `Before: ${review.missedTasksCount}, Now: ${updatedReview.missedTasksCount}`,
    );
    assert(
      updatedReview.tomorrowImportantTasks.length >= 2,
      "Tomorrow's list now includes the newly rescheduled tasks",
    );

    // -------------------------------------------------------------------------
    // STEP 6: STORE REVIEW INFORMATION FOR ANALYTICS
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Verifying Analytics Persistence ---');

    const saveReviewPayload = {
      date: todayStr,
      completedTasksCount: review.completedTasksCount,
      missedTasksCount: review.missedTasksCount,
      rescheduledTasksCount: 2,
      rescheduledTaskIds: tasksToReschedule,
      studyMinutes: review.studyTime.minutes,
      focusMinutes: review.focusTime.minutes,
      habitCompletedCount: review.habitCompletion.completedHabits,
      habitTotalCount: review.habitCompletion.totalHabits,
      habitCompletionRate: review.habitCompletion.completionRate,
      notes: 'Terrific progress today on distributed systems. Rest well tonight!',
      reflection: 'Tackled high priority tasks early. Will focus on edge deployment tomorrow.',
      mood: 'Accomplished',
    };

    const saveRes = await fetch(`${apiBase}/briefing/night/save`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify(saveReviewPayload),
    });
    assert(saveRes.status === 200, 'POST /api/v1/briefing/night/save returns 200 OK');

    const saveData = await saveRes.json();
    assert(
      saveData.success === true,
      'Review successfully stored for analytics with success = true',
    );
    assert(
      saveData.data?.mood === 'Accomplished',
      'Stored review contains user mood and metadata',
    );

    // Verify analytics endpoint returns stored review data
    const analyticsRes = await fetch(`${apiBase}/briefing/night/analytics`, {
      method: 'GET',
      headers: authHeadersA,
    });
    assert(analyticsRes.status === 200, 'GET /api/v1/briefing/night/analytics returns 200 OK');

    const analyticsData = (await analyticsRes.json()).data;
    assert(
      analyticsData.totalReviews >= 1,
      'Analytics endpoint reports at least 1 stored review',
      `Found ${analyticsData.totalReviews} total reviews`,
    );
    assert(
      typeof analyticsData.totalStudyHours === 'number' && typeof analyticsData.totalFocusHours === 'number',
      'Analytics aggregates study hours and focus hours from reviews',
    );

    // -------------------------------------------------------------------------
    // STEP 7: AUTHORIZATION & DATA PRIVACY ISOLATION
    // -------------------------------------------------------------------------
    console.log('\n--- 7. Verifying Authorization & Privacy Isolation ---');

    // 7a. Unauthenticated request rejected
    const unauthRes = await fetch(`${apiBase}/briefing/night`, { method: 'GET' });
    assert(unauthRes.status === 401, 'Unauthenticated GET /api/v1/briefing/night rejected with 401 Unauthorized');

    // 7b. Multi-User Isolation (User B cannot access User A's data)
    const userBEmail = `pilot_night_b_${timestamp}@example.com`;
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        fullName: 'Jordan Bell',
      }),
    });
    const regDataB = await regResB.json();
    const tokenB = regDataB.token || regDataB.accessToken;

    const authHeadersB = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    };

    const reviewResB = await fetch(`${apiBase}/briefing/night`, {
      method: 'GET',
      headers: authHeadersB,
    });
    const reviewB = (await reviewResB.json()).data;

    assert(
      reviewB.greeting.includes('Jordan'),
      'User B greeting is personalized for User B',
      reviewB.greeting,
    );
    assert(
      reviewB.completedTasks.length === 0,
      "User B completedTasks is clean and isolated (does NOT see User A's task 1)",
    );
    assert(
      reviewB.missedTasks.length === 0,
      "User B missedTasks is clean and isolated (does NOT see User A's missed tasks)",
    );

    // User B cannot reschedule User A's tasks
    const crossRescheduleRes = await fetch(`${apiBase}/briefing/night/reschedule`, {
      method: 'POST',
      headers: authHeadersB,
      body: JSON.stringify({
        taskIds: [task1.id, task2.id],
        confirmed: true,
      }),
    });
    const crossData = await crossRescheduleRes.json();
    const crossCount = crossData.data?.rescheduledCount ?? crossData.rescheduledCount ?? 0;
    assert(
      crossCount === 0,
      "User B CANNOT reschedule User A's tasks (Data isolation strictly enforced)",
    );
  } catch (error) {
    console.error('\n❌ UNEXPECTED ERROR IN TEST SUITE:', error);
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
    console.error(`\n❌ VERIFICATION FAILED: ${failedTests} test(s) failed.`);
    process.exit(1);
  } else {
    console.log('🎉 ALL STEP 23: NIGHT REVIEW VERIFICATIONS PASSED!\n');
    process.exit(0);
  }
}

main();
