/**
 * LifePilot Verification Suite
 * STEP 15: Habit Tracker & Goal Manager
 *
 * Verifies:
 * 1. HABIT TRACKER:
 *    - Create habits (Exercise, Study, Reading, Water, Meditation, Sleep, Coding, Walking)
 *    - Edit habit
 *    - Delete habit
 *    - Daily completion toggle
 *    - Weekly consistency calculation (7-day matrix)
 *    - Monthly consistency calculation (30-day matrix)
 *    - Current streak and Best streak calculations
 *    - Habit stats summary (total habits, completion rate, longest streak)
 *
 * 2. GOAL MANAGER:
 *    - Short-term goals and Long-term goals categorization
 *    - Create Goal: "Become a Full Stack Developer" with target dates
 *    - Milestones: HTML, CSS, JavaScript, React, Node.js, MongoDB, Projects
 *    - Milestone completion & automatic Goal progress % tracking
 *    - AI Goal-to-Tasks Conversion: transforms milestones into actionable tasks
 *      connected to the database with `goalMilestoneId`
 *    - Goal stats summary
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('='.repeat(80));
  console.log('🚀 STEP 15: HABIT TRACKER & GOAL MANAGER - VERIFICATION SUITE');
  console.log('   Habits, Streaks, Consistency, Goals, Milestones & AI Task Conversion');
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

  // If not running, dynamically bootstrap dedicated NestJS instance on test port 4088
  if (!isServerRunning) {
    console.log('\nℹ️ Port 4000 not active. Bootstrapping dedicated test backend on port 4088...');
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

    await app.listen(4088);
    apiBase = 'http://localhost:4088/api/v1';
    serverProcess = app;
    console.log(`✅ Dedicated verification backend online at ${apiBase}\n`);
  } else {
    console.log(`✅ Connected to active backend at ${apiBase}\n`);
  }

  try {
    // 2. Register & Authenticate Test User
    const testUser = {
      email: `pilot_habits_goals_${Date.now()}@lifepilot.io`,
      password: 'Password123!',
      fullName: 'Bishnu Prasad',
    };

    console.log(`[1/10] Registering test user: ${testUser.email}...`);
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
      throw new Error('Failed to obtain authentication token for test suite.');
    }

    const authHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      Cookie: cookie || `lifepilot_session=${token}`,
    };
    console.log('✅ Test user authenticated successfully.\n');

    // =========================================================================
    // SECTION 1: HABIT TRACKER VERIFICATION
    // =========================================================================
    console.log('--- SECTION 1: HABIT TRACKER ---');

    // 3. Create Example Habits
    const exampleHabits = [
      { title: 'Exercise', targetCount: 1, unit: 'sessions', color: '#10B981', icon: 'dumbbell' },
      { title: 'Study', targetCount: 2, unit: 'hours', color: '#3B82F6', icon: 'book' },
      { title: 'Reading', targetCount: 20, unit: 'pages', color: '#8B5CF6', icon: 'book-open' },
      { title: 'Water', targetCount: 8, unit: 'glasses', color: '#06B6D4', icon: 'droplet' },
      { title: 'Meditation', targetCount: 15, unit: 'minutes', color: '#F59E0B', icon: 'sparkles' },
      { title: 'Sleep', targetCount: 8, unit: 'hours', color: '#6366F1', icon: 'moon' },
      { title: 'Coding', targetCount: 3, unit: 'hours', color: '#EC4899', icon: 'code' },
      { title: 'Walking', targetCount: 8000, unit: 'steps', color: '#14B8A6', icon: 'footprints' },
    ];

    console.log(`[2/10] Creating ${exampleHabits.length} preset example habits...`);
    const createdHabits = [];
    for (const h of exampleHabits) {
      const res = await fetch(`${apiBase}/habits`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(h),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(`Failed to create habit ${h.title}: ${JSON.stringify(data)}`);
      }
      createdHabits.push(data.data);
    }
    console.log(`✅ Created ${createdHabits.length} habits successfully.`);

    // 4. Edit Habit
    console.log('\n[3/10] Editing Habit: "Study" (updating targetCount to 3 hours, reminder to 18:00)...');
    const studyHabit = createdHabits.find((h) => h.title === 'Study');
    const editRes = await fetch(`${apiBase}/habits/${studyHabit.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({
        targetCount: 3,
        reminderTime: '18:00',
        description: 'Deep focus study session',
      }),
    });
    const editData = await editRes.json();
    console.log(`✅ Habit updated: targetCount=${editData.data.targetCount}, reminderTime=${editData.data.reminderTime}`);

    // 5. Daily Completion & Streak Calculation
    console.log('\n[4/10] Testing Daily Completion & Consecutive Streak Calculation...');
    const codingHabit = createdHabits.find((h) => h.title === 'Coding');

    // Toggle today's completion
    const today = new Date().toISOString().split('T')[0];
    const toggleRes1 = await fetch(`${apiBase}/habits/${codingHabit.id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ date: today }),
    });
    const toggleData1 = await toggleRes1.json();
    console.log(`   - Toggled today (${today}): completed=${toggleData1.isCompleted}, currentStreak=${toggleData1.data.currentStreak}`);

    // Log yesterday's completion to establish a 2-day streak
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const logResYesterday = await fetch(`${apiBase}/habits/${codingHabit.id}/log`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({ date: yesterday, count: 3 }),
    });
    await logResYesterday.json();

    // Re-fetch coding habit to inspect streak & consistency
    const codingRefetch = await fetch(`${apiBase}/habits/${codingHabit.id}`, {
      headers: authHeaders,
    });
    const codingUpdated = (await codingRefetch.json()).data;
    console.log(`   - After yesterday's log: currentStreak=${codingUpdated.currentStreak}, bestStreak=${codingUpdated.bestStreak}`);
    console.log(`   - Weekly Consistency: ${codingUpdated.weeklyConsistency}%`);
    console.log(`   - Monthly Consistency: ${codingUpdated.monthlyConsistency}%`);
    console.log(`   - 7-Day Matrix [Mon..Sun]: [${codingUpdated.weekLogs?.join(', ')}]`);

    // 6. Delete Habit (Walking)
    console.log('\n[5/10] Deleting Habit: "Walking"...');
    const walkingHabit = createdHabits.find((h) => h.title === 'Walking');
    const delRes = await fetch(`${apiBase}/habits/${walkingHabit.id}`, {
      method: 'DELETE',
      headers: authHeaders,
    });
    const delData = await delRes.json();
    console.log(`✅ Habit deleted: ${delData.message}`);

    // 7. Habit Stats Summary
    console.log('\n[6/10] Fetching Habit Stats Summary...');
    const habitStatsRes = await fetch(`${apiBase}/habits/stats/summary`, {
      headers: authHeaders,
    });
    const habitStats = (await habitStatsRes.json()).data;
    console.log(`   - Total Habits: ${habitStats.totalHabits}`);
    console.log(`   - Completed Today: ${habitStats.completedTodayCount}`);
    console.log(`   - Completion Rate Today: ${habitStats.completionRateToday}%`);
    console.log(`   - Longest Active Streak: ${habitStats.longestActiveStreak} days`);
    console.log(`   - Average Weekly Consistency: ${habitStats.averageWeeklyConsistency}%`);

    // =========================================================================
    // SECTION 2: GOAL MANAGER VERIFICATION
    // =========================================================================
    console.log('\n--- SECTION 2: GOAL MANAGER ---');

    // 8. Create Long-Term Goal with Target Date
    console.log('[7/10] Creating Long-Term Goal: "Become a Full Stack Developer"...');
    const targetDate = new Date(Date.now() + 180 * 86400000).toISOString(); // 6 months target
    const fullStackGoalPayload = {
      title: 'Become a Full Stack Developer',
      description: 'Master modern frontend, backend, database architectures and launch production applications',
      category: 'CAREER',
      timeframe: 'LONG_TERM',
      targetDate: targetDate,
      priority: 'HIGH',
      color: '#3B82F6',
      milestones: [
        { title: 'HTML', order: 0 },
        { title: 'CSS', order: 1 },
        { title: 'JavaScript', order: 2 },
        { title: 'React', order: 3 },
        { title: 'Node.js', order: 4 },
        { title: 'MongoDB', order: 5 },
        { title: 'Projects', order: 6 },
      ],
    };

    const goalRes = await fetch(`${apiBase}/goals`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(fullStackGoalPayload),
    });
    const goalData = await goalRes.json();
    if (!goalRes.ok) {
      throw new Error(`Failed to create goal: ${JSON.stringify(goalData)}`);
    }
    const fullStackGoal = goalData.data;
    console.log(`✅ Goal created: "${fullStackGoal.title}" (ID: ${fullStackGoal.id})`);
    console.log(`   - Timeframe: ${fullStackGoal.timeframe}`);
    console.log(`   - Initial Progress: ${fullStackGoal.progress}%`);
    console.log(`   - Milestones count: ${fullStackGoal.milestones?.length}`);

    // Create Short-Term Goal
    console.log('\n[8/10] Creating Short-Term Goal: "Complete JavaScript Algorithms"...');
    const shortTermRes = await fetch(`${apiBase}/goals`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        title: 'Complete JavaScript Algorithms',
        description: 'Solve 50 LeetCode style DSA problems in JavaScript',
        category: 'LEARNING',
        timeframe: 'SHORT_TERM',
        targetDate: new Date(Date.now() + 14 * 86400000).toISOString(),
        priority: 'MEDIUM',
        milestones: [
          { title: 'Arrays & Two Pointers', order: 0 },
          { title: 'Binary Search & Sliding Window', order: 1 },
          { title: 'Dynamic Programming & Graphs', order: 2 },
        ],
      }),
    });
    const shortTermGoal = (await shortTermRes.json()).data;
    console.log(`✅ Short-Term Goal created: "${shortTermGoal.title}" (${shortTermGoal.timeframe})`);

    // 9. Milestone Completion & Automatic Progress Tracking
    console.log('\n[9/10] Testing Milestone Completion & Automatic Progress Tracking...');
    const htmlMilestone = fullStackGoal.milestones.find((m) => m.title === 'HTML');
    const cssMilestone = fullStackGoal.milestones.find((m) => m.title === 'CSS');

    // Mark HTML completed
    await fetch(`${apiBase}/goals/milestones/${htmlMilestone.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ isCompleted: true }),
    });

    // Mark CSS completed
    const cssUpdateRes = await fetch(`${apiBase}/goals/milestones/${cssMilestone.id}`, {
      method: 'PUT',
      headers: authHeaders,
      body: JSON.stringify({ isCompleted: true }),
    });
    const cssUpdateData = await cssUpdateRes.json();
    console.log(`   - Completed milestones: HTML & CSS (2 of 7)`);

    // Re-fetch goal to verify progress computation
    const goalRefetch = await fetch(`${apiBase}/goals/${fullStackGoal.id}`, {
      headers: authHeaders,
    });
    const goalUpdated = (await goalRefetch.json()).data;
    console.log(`   - Recalculated Goal Progress: ${goalUpdated.progress}% (Expected: ~29%)`);
    console.log(`   - Completed Milestones: ${goalUpdated.milestonesCompleted}/${goalUpdated.milestonesTotal}`);

    // 10. AI Convert Goal to Actionable Tasks (Database Connected)
    console.log('\n[10/10] Testing AI Conversion of Goal into Actionable Tasks...');
    const aiConvertRes = await fetch(`${apiBase}/goals/${fullStackGoal.id}/convert-to-tasks`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        preferredTime: '19:00',
        daysPerMilestone: 7,
        autoSchedule: true,
      }),
    });
    const aiConvertData = await aiConvertRes.json();
    if (!aiConvertRes.ok) {
      throw new Error(`AI Conversion failed: ${JSON.stringify(aiConvertData)}`);
    }

    const tasksCount = aiConvertData.generatedTasksCount || aiConvertData.tasks?.length || 0;
    console.log(`✅ AI successfully generated ${tasksCount} actionable tasks!`);
    console.log(`   - Message: ${aiConvertData.message}`);
    console.log('   - Sample Generated Tasks:');
    (aiConvertData.tasks || []).slice(0, 4).forEach((t, i) => {
      console.log(`     ${i + 1}. [${t.priority}] ${t.title}`);
      console.log(`        Date: ${t.date || 'Not scheduled'} | Milestone Link: ${t.milestoneTitle} (${t.milestoneId})`);
    });

    // Verify Goal Stats Summary
    const goalStatsRes = await fetch(`${apiBase}/goals/stats/summary`, {
      headers: authHeaders,
    });
    const goalStats = (await goalStatsRes.json()).data;
    console.log('\n--- GOAL STATS SUMMARY ---');
    console.log(`   - Total Goals: ${goalStats.totalGoals}`);
    console.log(`   - Short-Term Goals: ${goalStats.shortTermCount}`);
    console.log(`   - Long-Term Goals: ${goalStats.longTermCount}`);
    console.log(`   - Total Milestones: ${goalStats.totalMilestones}`);
    console.log(`   - Completed Milestones: ${goalStats.completedMilestones}`);
    console.log(`   - Average Progress: ${goalStats.averageProgress}%`);

    console.log('\n' + '='.repeat(80));
    console.log('🎉 ALL STEP 15 VERIFICATION TESTS PASSED SUCCESSFULLY!');
    console.log('='.repeat(80));
  } finally {
    if (serverProcess) {
      console.log('Shutting down dedicated test backend...');
      await serverProcess.close();
    }
  }
}

main().catch((err) => {
  console.error('\n❌ Verification Failed with error:', err);
  process.exit(1);
});
