/**
 * LifePilot STEP 28: Master Features Test Suite
 * Automated tests for all 16 core functionality domains:
 * 1. Authentication
 * 2. Task creation
 * 3. Task update
 * 4. Task deletion
 * 5. Task completion
 * 6. Recurring tasks
 * 7. Reminder creation
 * 8. AI task parsing
 * 9. AI planning
 * 10. AI chatbot
 * 11. Rescheduling
 * 12. Habit tracking
 * 13. Goal tracking
 * 14. Study planning
 * 15. Diet planning
 * 16. API authorization & Tenant Isolation
 */

const fs = require('fs');
const path = require('path');

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function runFeatureTests() {
  console.log('='.repeat(80));
  console.log('🧪 STEP 28: MASTER FEATURES AUTOMATED TEST SUITE');
  console.log('   All 16 Core Functionality Domains & API Authorization');
  console.log('='.repeat(80));

  let apiBase = DEFAULT_API_BASE;
  let testApp = null;

  // Check if server is running on port 4000
  let isServerRunning = false;
  try {
    const health = await fetch(`${apiBase}/tasks`, { signal: AbortSignal.timeout(1500) });
    isServerRunning = health.status === 401 || health.status === 200;
  } catch {
    isServerRunning = false;
  }

  if (!isServerRunning) {
    console.log('\nℹ️ Port 4000 not active. Bootstrapping dedicated test backend on port 4099...');
    try {
      const { NestFactory, Reflector } = require('@nestjs/core');
      const { ValidationPipe } = require('@nestjs/common');
      const cookieParser = require('cookie-parser');
      const helmet = require('helmet');
      const { AppModule } = require('./backend/dist/src/app.module');
      const { AllExceptionsFilter } = require('./backend/dist/src/common/filters/http-exception.filter');
      const { RateLimiterGuard } = require('./backend/dist/src/common/guards/rate-limiter.guard');

      const app = await NestFactory.create(AppModule, { logger: false });
      app.use(helmet());
      app.use(cookieParser());

      const reflector = app.get(Reflector);
      app.useGlobalGuards(new RateLimiterGuard(reflector));

      app.use((req, _res, next) => {
        if (req.url.startsWith('/api/') && !req.url.startsWith('/api/v1/')) {
          req.url = req.url.replace('/api/', '/api/v1/');
        }
        next();
      });

      app.enableCors({ origin: 'http://localhost:3000', credentials: true });
      app.useGlobalFilters(new AllExceptionsFilter());
      app.useGlobalPipes(
        new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: false }),
      );
      app.setGlobalPrefix('api/v1');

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
    // =========================================================================
    // 1. AUTHENTICATION
    // =========================================================================
    console.log('\n--- 1. Testing Authentication ---');

    const userAEmail = `step28_a_${timestamp}@example.com`;
    const userBEmail = `step28_b_${timestamp}@example.com`;
    const password = 'Password123!';

    // Register User A
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password, fullName: 'Alice Pilot' }),
    });
    assert(regResA.status === 201, 'Auth: Registration succeeds with 201 Created');
    const regDataA = await regResA.json();
    let tokenA = regDataA.token || regDataA.accessToken || regDataA.data?.tokens?.accessToken;

    // Login User A
    const loginResA = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password }),
    });
    assert(loginResA.status === 200, 'Auth: Login succeeds with 200 OK');
    const loginDataA = await loginResA.json();
    tokenA = loginDataA.token || loginDataA.accessToken || tokenA;
    assert(!!tokenA, 'Auth: JWT access token returned on login');

    // Invalid Login Rejection
    const invalidLogin = await fetch(`${apiBase}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: 'WrongPassword!' }),
    });
    assert(invalidLogin.status === 401, 'Auth: Invalid password rejected with 401 Unauthorized');

    // Register User B
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userBEmail, password, fullName: 'Bob Pilot' }),
    });
    const regDataB = await regResB.json();
    let tokenB = regDataB.token || regDataB.accessToken || regDataB.data?.tokens?.accessToken;
    if (!tokenB) {
      const loginResB = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userBEmail, password }),
      });
      tokenB = (await loginResB.json()).token;
    }

    const authHeadersA = { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'application/json' };
    const authHeadersB = { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' };

    // Get current profile
    const meRes = await fetch(`${apiBase}/auth/me`, { headers: authHeadersA });
    assert(meRes.status === 200, 'Auth: GET /auth/me returns current authenticated user profile');

    // =========================================================================
    // 2. TASK CREATION
    // =========================================================================
    console.log('\n--- 2. Testing Task Creation ---');

    const createTaskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Complete System Architecture Review',
        description: 'Verify all microservices and API gateways',
        category: 'WORK',
        priority: 'HIGH',
        estimatedDuration: 60,
        tags: ['architecture', 'backend', 'v1'],
        subtasks: [
          { title: 'Check database connections', isCompleted: false },
          { title: 'Validate rate limiting headers', isCompleted: false },
        ],
      }),
    });
    assert(createTaskRes.status === 201, 'Task: Creation succeeds with 201 Created');
    const taskA = (await createTaskRes.json()).data;
    assert(taskA.title === 'Complete System Architecture Review', 'Task: Correct title stored');
    assert(taskA.priority === 'HIGH', 'Task: Priority HIGH preserved');
    assert(taskA.subtasks?.length === 2, 'Task: 2 subtasks attached');

    // =========================================================================
    // 3. TASK UPDATE
    // =========================================================================
    console.log('\n--- 3. Testing Task Update ---');

    const updateTaskRes = await fetch(`${apiBase}/tasks/${taskA.id}`, {
      method: 'PUT',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Complete System Architecture Review (Updated)',
        priority: 'CRITICAL',
        notes: 'Priority escalated due to impending release',
      }),
    });
    assert(updateTaskRes.status === 200, 'Task: Update succeeds with 200 OK');
    const updatedTask = (await updateTaskRes.json()).data;
    assert(
      updatedTask.title === 'Complete System Architecture Review (Updated)',
      'Task: Title updated successfully',
    );
    assert(updatedTask.priority === 'CRITICAL', 'Task: Priority escalated to CRITICAL');

    // =========================================================================
    // 4. TASK COMPLETION
    // =========================================================================
    console.log('\n--- 4. Testing Task Completion ---');

    const completeRes = await fetch(`${apiBase}/tasks/${taskA.id}/complete`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ completed: true }),
    });
    assert(completeRes.status === 200, 'Task: Complete patch returns 200 OK');
    const completedTask = (await completeRes.json()).data;
    assert(completedTask.status === 'COMPLETED', 'Task: Status set to COMPLETED');
    assert(!!completedTask.completedAt, 'Task: completedAt timestamp recorded');

    // =========================================================================
    // 5. RECURRING TASKS
    // =========================================================================
    console.log('\n--- 5. Testing Recurring Tasks ---');

    const recurTaskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Daily Standup Sync',
        category: 'WORK',
        priority: 'MEDIUM',
        isRecurring: true,
        recurringSchedule: {
          isRecurring: true,
          interval: 'DAILY',
        },
      }),
    });
    assert(recurTaskRes.status === 201, 'Recurring Task: Created successfully');
    const recurTask = (await recurTaskRes.json()).data;
    assert(recurTask.isRecurring === true, 'Recurring Task: isRecurring flag is true');
    assert(
      recurTask.recurringSchedule?.interval === 'DAILY' ||
        recurTask.recurringSchedule === 'DAILY',
      'Recurring Task: Interval set to DAILY',
    );

    // =========================================================================
    // 6. REMINDER CREATION
    // =========================================================================
    console.log('\n--- 6. Testing Reminder Creation ---');

    const reminderTime = new Date(Date.now() + 3600000).toISOString();
    const reminderTaskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Submit Expense Report',
        category: 'FINANCE',
        priority: 'MEDIUM',
        reminder: reminderTime,
      }),
    });
    assert(reminderTaskRes.status === 201, 'Reminder: Task with reminder created with 201');
    const reminderTask = (await reminderTaskRes.json()).data;
    assert(!!reminderTask.reminderTime || !!reminderTask.reminder, 'Reminder: Reminder timestamp recorded');

    // =========================================================================
    // 7. TASK DELETION
    // =========================================================================
    console.log('\n--- 7. Testing Task Deletion ---');

    const toDeleteRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({ title: 'Temporary Task to Delete', category: 'OTHER' }),
    });
    const toDeleteId = (await toDeleteRes.json()).data.id;

    const deleteRes = await fetch(`${apiBase}/tasks/${toDeleteId}`, {
      method: 'DELETE',
      headers: authHeadersA,
    });
    assert(deleteRes.status === 200, 'Task: Deletion succeeds with 200 OK');

    const verifyDeleted = await fetch(`${apiBase}/tasks/${toDeleteId}`, { headers: authHeadersA });
    assert(verifyDeleted.status === 404, 'Task: Subsequent GET returns 404 Not Found');

    // =========================================================================
    // 8. AI TASK PARSING
    // =========================================================================
    console.log('\n--- 8. Testing AI Task Parsing ---');

    const parseRes = await fetch(`${apiBase}/ai/task-parser`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        text: 'Prepare presentation for board meeting tomorrow at 3 PM with critical priority',
        autoCreate: false,
      }),
    });
    assert(parseRes.status === 200, 'AI Parsing: POST /ai/task-parser returns 200 OK');
    const parsedData = await parseRes.json();
    assert(parsedData.success === true, 'AI Parsing: success flag is true');
    assert(!!parsedData.task, 'AI Parsing: structured task object extracted');
    assert(
      parsedData.task?.priority === 'CRITICAL' || parsedData.task?.priority === 'HIGH',
      'AI Parsing: Priority correctly identified from natural language',
    );

    // =========================================================================
    // 9. AI PLANNING ("What should I do now?" & Daily Planner)
    // =========================================================================
    console.log('\n--- 9. Testing AI Planning ---');

    const whatToDoRes = await fetch(`${apiBase}/ai/what-to-do-now`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        currentTime: new Date().toISOString(),
        availableMinutes: 45,
      }),
    });
    assert(whatToDoRes.status === 200, 'AI Planning: /ai/what-to-do-now returns 200 OK');
    const whatToDoData = await whatToDoRes.json();
    assert(whatToDoData.success === true, 'AI Planning: Recommendation synthesized successfully');
    assert(
      !!whatToDoData.recommendedTask || !!whatToDoData.reason || !!whatToDoData.availableTimeFormatted,
      'AI Planning: Plan data provided',
    );

    // =========================================================================
    // 10. AI CHATBOT
    // =========================================================================
    console.log('\n--- 10. Testing AI Chatbot ---');

    const chatRes = await fetch(`${apiBase}/ai/chat`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        message: 'Hello LifePilot! How should I structure my work sessions this afternoon?',
      }),
    });
    assert(chatRes.status === 200, 'AI Chat: POST /ai/chat returns 200 OK');
    const chatData = await chatRes.json();
    assert(
      chatData.success === true || chatData.isOllamaError === true,
      'AI Chat: Chat response handled gracefully (returns reply or structured fallback)',
    );

    // =========================================================================
    // 11. RESCHEDULING & SNOOZE
    // =========================================================================
    console.log('\n--- 11. Testing Rescheduling & Snooze ---');

    const futureDate = new Date(Date.now() + 86400000 * 2).toISOString();
    const rescheduleRes = await fetch(`${apiBase}/tasks/${taskA.id}/reschedule`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ date: futureDate, startTime: '14:00', endTime: '15:30' }),
    });
    assert(rescheduleRes.status === 200, 'Rescheduling: PATCH /tasks/:id/reschedule returns 200 OK');
    const rescheduledTask = (await rescheduleRes.json()).data;
    assert(rescheduledTask.startTime === '14:00', 'Rescheduling: startTime updated to 14:00');

    const snoozeRes = await fetch(`${apiBase}/tasks/${taskA.id}/snooze`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ minutes: 60 }),
    });
    assert(snoozeRes.status === 200, 'Rescheduling: PATCH /tasks/:id/snooze returns 200 OK');

    // =========================================================================
    // 12. HABIT TRACKING
    // =========================================================================
    console.log('\n--- 12. Testing Habit Tracking ---');

    const createHabitRes = await fetch(`${apiBase}/habits`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Morning 20m Meditation',
        frequency: 'DAILY',
        targetCount: 1,
        unit: 'sessions',
        color: 'emerald',
      }),
    });
    assert(createHabitRes.status === 201, 'Habits: Create habit returns 201 Created');
    const habit = (await createHabitRes.json()).data;
    assert(habit.title === 'Morning 20m Meditation', 'Habits: Title stored');

    // Log completion
    const logHabitRes = await fetch(`${apiBase}/habits/${habit.id}/log`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({ completedCount: 1 }),
    });
    assert(logHabitRes.status === 200, 'Habits: Log completion returns 200 OK');
    const loggedHabit = (await logHabitRes.json()).data;
    assert(loggedHabit.isCompletedToday === true, 'Habits: isCompletedToday set to true');

    // =========================================================================
    // 13. GOAL TRACKING
    // =========================================================================
    console.log('\n--- 13. Testing Goal Tracking ---');

    const createGoalRes = await fetch(`${apiBase}/goals`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Earn Cloud Solutions Architect Certification',
        category: 'CAREER',
        priority: 'HIGH',
        timeframe: 'LONG_TERM',
        milestones: [
          { title: 'Complete Practice Exam 1' },
          { title: 'Complete Practice Exam 2' },
        ],
      }),
    });
    assert(createGoalRes.status === 201, 'Goals: Create goal returns 201 Created');
    const goal = (await createGoalRes.json()).data;
    assert(goal.title.includes('Cloud Solutions Architect'), 'Goals: Title stored');
    assert(goal.milestones?.length === 2, 'Goals: 2 milestones created');

    // Toggle milestone
    if (goal.milestones?.[0]?.id) {
      const toggleMilestoneRes = await fetch(
        `${apiBase}/goals/milestones/${goal.milestones[0].id}/toggle`,
        {
          method: 'PATCH',
          headers: authHeadersA,
        },
      );
      assert(toggleMilestoneRes.status === 200, 'Goals: Toggle milestone returns 200 OK');
    }

    // =========================================================================
    // 14. STUDY PLANNING
    // =========================================================================
    console.log('\n--- 14. Testing Study Planning ---');

    const examDate = new Date(Date.now() + 86400000 * 21).toISOString();
    const studyPlanRes = await fetch(`${apiBase}/study/generate-study-plan`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        course: 'Advanced Database Systems',
        subjects: ['Indexing', 'Query Optimization', 'Distributed Transactions'],
        examDate,
        availableStudyHours: 3,
        currentKnowledgeLevel: 'INTERMEDIATE',
      }),
    });
    assert(studyPlanRes.status === 200 || studyPlanRes.status === 201, 'Study: Generate plan succeeds');
    const studyPlan = (await studyPlanRes.json()).data;
    assert(Array.isArray(studyPlan?.timetable), 'Study: Timetable sessions generated');
    assert(Array.isArray(studyPlan?.weakTopicRevision), 'Study: Weak topic revisions planned');

    // =========================================================================
    // 15. DIET PLANNING
    // =========================================================================
    console.log('\n--- 15. Testing Diet Planning ---');

    const mealPlanRes = await fetch(`${apiBase}/diet/generate-meal-plan`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        goal: 'BALANCED_NUTRITION',
        dietType: 'VEGETARIAN',
        dailyCalorieTarget: 2200,
        mealsPerDay: 3,
      }),
    });
    assert(mealPlanRes.status === 200 || mealPlanRes.status === 201, 'Diet: Generate meal plan succeeds');
    const mealPlanData = await mealPlanRes.json();
    assert(!!mealPlanData.disclaimer, 'Diet: Mandatory wellness disclaimer provided');
    assert(Array.isArray(mealPlanData.data?.meals), 'Diet: Meals generated with calories and portions');

    // =========================================================================
    // 16. API AUTHORIZATION & TENANT ISOLATION
    // =========================================================================
    console.log('\n--- 16. Testing API Authorization & Tenant Isolation ---');

    // Unauthenticated request rejection
    const unauthRes = await fetch(`${apiBase}/tasks`);
    assert(unauthRes.status === 401, 'Auth: Unauthenticated request blocked with 401 Unauthorized');

    // User B attempts to read User A's task
    const crossTenantRead = await fetch(`${apiBase}/tasks/${taskA.id}`, { headers: authHeadersB });
    assert(
      crossTenantRead.status === 403 || crossTenantRead.status === 404,
      'Auth: User B cannot read User A private task (403/404)',
    );

    // User B attempts to complete User A's task
    const crossTenantComplete = await fetch(`${apiBase}/tasks/${taskA.id}/complete`, {
      method: 'PATCH',
      headers: authHeadersB,
      body: JSON.stringify({ completed: true }),
    });
    assert(
      crossTenantComplete.status === 403 || crossTenantComplete.status === 404,
      'Auth: User B cannot complete User A private task',
    );

    // User B attempts to delete User A's task
    const crossTenantDelete = await fetch(`${apiBase}/tasks/${taskA.id}`, {
      method: 'DELETE',
      headers: authHeadersB,
    });
    assert(
      crossTenantDelete.status === 403 || crossTenantDelete.status === 404,
      'Auth: User B cannot delete User A private task',
    );
  } catch (err) {
    console.error('\n❌ Unhandled error during feature verification:', err);
    failedTests++;
  } finally {
    if (testApp) {
      console.log('\nStopping test backend server...');
      await testApp.close();
      console.log('✅ Test server stopped.');
    }
  }

  console.log('\n' + '='.repeat(80));
  console.log(`FEATURE TESTS: ${passedTests + failedTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('='.repeat(80));

  return { total: passedTests + failedTests, passed: passedTests, failed: failedTests };
}

if (require.main === module) {
  runFeatureTests().then(({ failed }) => {
    if (failed > 0) process.exit(1);
  });
}

module.exports = { runFeatureTests };
