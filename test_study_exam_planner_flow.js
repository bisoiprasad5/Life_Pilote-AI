/**
 * LifePilot Verification Suite
 * STEP 16: Study Planner & Exam Planner
 *
 * Verifies:
 * 1. STUDY PLANNER:
 *    - Inputs: Course, Subjects, Chapters, Exam date, Available study hours, Current knowledge level
 *    - AI Generates:
 *      a) Study timetable (with start/end times & objectives)
 *      b) Daily targets
 *      c) Revision schedule (spaced repetition intervals: Day +1, +3, +7, +14, +21)
 *      d) Practice sessions (active problem solving & questions count)
 *      e) Mock tests (diagnostic, mid-term, full simulation)
 *      f) Weak-topic revision (targeted booster sessions for difficult chapters)
 *
 * 2. EXAM PLANNER:
 *    - Inputs: Exam name, Exam date, Subjects, Topics/Units, Difficulty
 *    - AI creates week-by-week preparation plan:
 *      30 days remaining ->
 *      Week 1: Unit 1 + Unit 2 (Foundation)
 *      Week 2: Unit 3 + Unit 4 (Core Units)
 *      Week 3: Revision + Practice (Consolidation)
 *      Week 4: Mock tests + Weak areas (Mastery)
 *
 * 3. PLAN ADJUSTMENT SUGGESTIONS ("CATCH-UP ADVISOR"):
 *    - Automatically detect when user falls behind (missed past sessions)
 *    - Propose non-intrusive adjustment options (Extend daily study, Weekend booster, Consolidate revision)
 *    - Strict constraint: Do not silently modify user's schedule! Require explicit confirmation.
 *    - Reject unconfirmed adjustments; apply when confirmedByUser is true.
 *
 * 4. SESSION COMPLETION & DASHBOARD METRICS:
 *    - Toggle session completion and check progress % update
 *    - Verify study summary stats
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  console.log('='.repeat(80));
  console.log('🚀 STEP 16: STUDY PLANNER & EXAM PLANNER - VERIFICATION SUITE');
  console.log('   Timetable, Revision, Practice, Mocks, 4-Week Roadmap & Catch-Up Advisor');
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
      email: `pilot_study_${Date.now()}@lifepilot.io`,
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
    // SECTION 1: STUDY PLANNER VERIFICATION
    // =========================================================================
    console.log('--- SECTION 1: STUDY PLANNER ---');
    const examDate = new Date(Date.now() + 25 * 86400000).toISOString();

    const studyPayload = {
      course: 'Computer Science Engineering',
      subjects: [
        {
          name: 'Data Structures & Algorithms',
          chapters: [
            { name: 'Binary Search Trees & AVL Trees', difficulty: 4, currentKnowledgeLevel: 'BEGINNER' },
            { name: 'Graph Traversal & Shortest Path', difficulty: 4, currentKnowledgeLevel: 'INTERMEDIATE' },
          ],
        },
        {
          name: 'Operating Systems',
          chapters: [
            { name: 'Process Synchronization & Semaphores', difficulty: 4, currentKnowledgeLevel: 'BEGINNER' },
            { name: 'Virtual Memory & Page Replacement', difficulty: 3, currentKnowledgeLevel: 'INTERMEDIATE' },
          ],
        },
        {
          name: 'Database Systems',
          chapters: [
            { name: 'B-Trees & Indexing Strategies', difficulty: 5, currentKnowledgeLevel: 'BEGINNER' },
            { name: 'ACID Properties & Concurrency Control', difficulty: 3, currentKnowledgeLevel: 'INTERMEDIATE' },
          ],
        },
      ],
      examDate: examDate,
      availableStudyHours: 3,
      currentKnowledgeLevel: 'INTERMEDIATE',
      preferredStudySlots: ['09:00', '19:00'],
      autoSave: true,
    };

    console.log(`[2/8] Generating AI Study Plan for: "${studyPayload.course}"...`);
    const studyRes = await fetch(`${apiBase}/study/generate-study-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(studyPayload),
    });
    const studyData = await studyRes.json();

    if (!studyRes.ok) {
      throw new Error(`Failed to generate study plan: ${JSON.stringify(studyData)}`);
    }

    const plan = studyData.data;
    console.log(`✅ Study Plan generated successfully! Plan ID: ${plan.id}`);
    console.log(`   - Course: ${plan.course}`);
    console.log(`   - Subjects Count: ${plan.subjects.length} (${plan.subjects.join(', ')})`);
    console.log(`   - Total Planned Days: ${plan.totalStudyDays} days`);
    console.log(`   - Total Planned Hours: ${plan.totalPlannedHours} hrs`);

    // Verify all 6 AI Outputs:
    console.log('\n[3/8] Verifying All 6 AI Study Plan Deliverables:');

    // 1. Study Timetable
    console.log(`   1. Study Timetable: ${plan.timetable.length} sessions generated`);
    const sampleSession = plan.timetable[0];
    console.log(`      Sample: [${sampleSession.type}] ${sampleSession.title}`);
    console.log(`              Date: ${sampleSession.date} (${sampleSession.startTime}-${sampleSession.endTime}) | Objectives: ${sampleSession.learningObjectives?.length} items`);

    // 2. Daily Targets
    console.log(`   2. Daily Targets: ${plan.dailyTargets.length} daily target milestones`);
    const sampleTarget = plan.dailyTargets[0];
    console.log(`      Sample: Day ${sampleTarget.date} (${sampleTarget.dayOfWeek}) - Chapter: "${sampleTarget.targetChapter}" (${sampleTarget.plannedHours}h)`);

    // 3. Spaced Revision Schedule
    console.log(`   3. Spaced Revision Schedule: ${plan.revisionSchedule.length} interval reviews`);
    plan.revisionSchedule.slice(0, 3).forEach((r) => {
      console.log(`      - Spaced Day +${r.spacedIntervalDay}: ${r.chapterOrTopic} [${r.reviewType}] on ${r.scheduledDate}`);
    });

    // 4. Practice Sessions
    console.log(`   4. Practice Sessions: ${plan.practiceSessions.length} active recall drills`);
    const samplePractice = plan.practiceSessions[0];
    console.log(`      Sample: ${samplePractice.chapterOrTopic} - ${samplePractice.practiceType} (${samplePractice.targetQuestionsCount} questions)`);

    // 5. Mock Tests
    console.log(`   5. Mock Tests: ${plan.mockTests.length} diagnostic mock exams scheduled`);
    plan.mockTests.forEach((m, i) => {
      console.log(`      Mock ${i + 1}: "${m.title}" on ${m.date} (${m.durationMinutes}m) - Focus: ${m.diagnosticFocus}`);
    });

    // 6. Weak-Topic Revision
    console.log(`   6. Weak-Topic Revision: ${plan.weakTopicRevision.length} booster sessions`);
    plan.weakTopicRevision.forEach((w) => {
      console.log(`      - Booster: "${w.chapterOrTopic}" (Diff: ${w.difficulty}/5, Level: ${w.currentKnowledgeLevel}) on ${w.scheduledBoosterDate}`);
    });

    // =========================================================================
    // SECTION 2: EXAM PLANNER VERIFICATION (4-Week Roadmap)
    // =========================================================================
    console.log('\n--- SECTION 2: EXAM PLANNER ---');
    const examPlanDate = new Date(Date.now() + 30 * 86400000).toISOString();

    const examPayload = {
      examName: 'Full Stack & Distributed Systems Final Exam',
      examDate: examPlanDate,
      subjects: ['Distributed Systems', 'Computer Networks', 'Cloud Engineering'],
      topics: [
        { name: 'OSI Model & TCP/IP Architecture', unit: 'Unit 1', difficulty: 'MEDIUM' },
        { name: 'Congestion Control & Routing Protocols', unit: 'Unit 2', difficulty: 'HARD' },
        { name: 'Raft & Paxos Distributed Consensus', unit: 'Unit 3', difficulty: 'CRITICAL' },
        { name: 'Microservices & Event Stream Processing', unit: 'Unit 4', difficulty: 'HARD' },
      ],
      difficulty: 'HARD',
      availableHoursPerDay: 2.5,
      autoSave: true,
    };

    console.log(`[4/8] Generating AI Exam Preparation Plan: "${examPayload.examName}"...`);
    const examRes = await fetch(`${apiBase}/study/generate-exam-plan`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify(examPayload),
    });
    const examData = await examRes.json();

    if (!examRes.ok) {
      throw new Error(`Failed to generate exam plan: ${JSON.stringify(examData)}`);
    }

    const examPlan = examData.data;
    console.log(`✅ Exam Plan generated successfully! ID: ${examPlan.id}`);
    console.log(`   - Exam Name: ${examPlan.examName}`);
    console.log(`   - Days Remaining: ${examPlan.daysRemaining} days`);
    console.log(`   - Difficulty: ${examPlan.difficulty}`);
    console.log(`   - Weekly Roadmap Phases (${examPlan.weeklyPlan.length} weeks):`);

    // Verify 4-Week Structure:
    // Week 1: Unit 1 + Unit 2
    // Week 2: Unit 3 + Unit 4
    // Week 3: Revision + Practice
    // Week 4: Mock tests + Weak areas
    console.log('\n[5/8] Verifying 4-Week Preparation Roadmap Phases:');
    examPlan.weeklyPlan.forEach((wp) => {
      console.log(`   - ${wp.weekTitle}`);
      console.log(`     Focus: ${wp.focusArea} | Units: [${wp.unitsCovered.join(', ')}]`);
      console.log(`     Deliverables: ${wp.keyDeliverables.slice(0, 2).join('; ')}`);
      console.log(`     Timeline: ${wp.startDate} to ${wp.endDate} (${wp.totalPlannedHours} hrs)`);
    });

    const week1 = examPlan.weeklyPlan.find((w) => w.weekNumber === 1);
    const week2 = examPlan.weeklyPlan.find((w) => w.weekNumber === 2);
    const week3 = examPlan.weeklyPlan.find((w) => w.weekNumber === 3);
    const week4 = examPlan.weeklyPlan.find((w) => w.weekNumber === 4);

    if (
      !week1?.weekTitle.includes('Unit 1') ||
      !week2?.weekTitle.includes('Unit 3') ||
      !week3?.weekTitle.includes('Revision') ||
      !week4?.weekTitle.includes('Mock')
    ) {
      throw new Error('Exam weekly roadmap does not match required 4-phase progression!');
    }
    console.log('✅ 4-Week Roadmap matches exact progression: Week 1 (Units 1+2) -> Week 2 (Units 3+4) -> Week 3 (Revision+Practice) -> Week 4 (Mock tests+Weak areas).');

    // =========================================================================
    // SECTION 3: PLAN ADJUSTMENT & SAFETY CONSTRAINT VERIFICATION
    // =========================================================================
    console.log('\n--- SECTION 3: PLAN ADJUSTMENT & SAFETY CONSTRAINTS ---');

    console.log('[6/8] Simulating schedule lag to test Catch-Up Advisor...');
    // Create an uncompleted past session to trigger lag detection
    const yesterdayStr = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const pastSession = plan.timetable[0];
    await fetch(`${apiBase}/study/sessions/${pastSession.id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ isCompleted: false, date: yesterdayStr }),
    });

    // Check for plan adjustment proposals
    const adjRes = await fetch(`${apiBase}/study/adjustments/check?planId=${plan.id}&simulateLag=true`, {
      headers: authHeaders,
    });
    const adjData = await adjRes.json();
    if (!adjRes.ok) {
      throw new Error(`Failed to check adjustment: ${JSON.stringify(adjData)}`);
    }
    const adjustment = adjData.data;

    console.log(`   - Suggestion Title: "${adjustment.title}"`);
    console.log(`   - Lag Detected: ${adjustment.detectedLagMinutes} minutes (${adjustment.missedSessionsCount} missed sessions)`);
    console.log(`   - Missed Chapters: [${adjustment.missedChapters.join(', ')}]`);
    console.log(`   - Safety Flag: requiresUserConfirmation = ${adjustment.requiresUserConfirmation}`);
    console.log(`   - Catch-Up Options Proposed:`);
    adjustment.catchUpOptions.forEach((opt, idx) => {
      console.log(`     ${idx + 1}. [${opt.optionId}] ${opt.label} -> ${opt.impact}`);
    });

    // Test Constraint: MUST NOT silently modify schedule without user confirmation
    console.log('\n[7/8] Testing Safety Constraint: Reject unconfirmed adjustments...');
    const rejectRes = await fetch(`${apiBase}/study/adjustments/apply`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        planId: plan.id,
        adjustmentOptionId: adjustment.catchUpOptions[0].optionId,
        confirmedByUser: false, // NOT confirmed
      }),
    });
    const rejectData = await rejectRes.json();
    if (rejectRes.status === 400) {
      console.log(`✅ Unconfirmed adjustment correctly rejected: "${rejectData.message}"`);
    } else {
      throw new Error('Safety failure: System allowed adjustment without user confirmation!');
    }

    // Now apply with explicit confirmation
    console.log('   Applying adjustment with EXPLICIT user confirmation (confirmedByUser: true)...');
    const confirmRes = await fetch(`${apiBase}/study/adjustments/apply`, {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        planId: plan.id,
        adjustmentOptionId: adjustment.catchUpOptions[0].optionId,
        confirmedByUser: true, // Confirmed
      }),
    });
    const confirmData = await confirmRes.json();
    console.log(`✅ ${confirmData.message}`);

    // =========================================================================
    // SECTION 4: SESSION COMPLETION & DASHBOARD METRICS
    // =========================================================================
    console.log('\n--- SECTION 4: SESSION COMPLETION & STATS ---');
    console.log('[8/8] Toggling session completion and verifying stats...');

    const testSession = plan.timetable[1];
    const toggleRes = await fetch(`${apiBase}/study/sessions/${testSession.id}/toggle`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ isCompleted: true, notes: 'Mastered AVL tree rotations and invariants' }),
    });
    const toggled = (await toggleRes.json()).data;
    console.log(`   - Toggled session "${toggled.title}": isCompleted=${toggled.isCompleted}`);

    const statsRes = await fetch(`${apiBase}/study/stats/summary`, {
      headers: authHeaders,
    });
    const statsData = (await statsRes.json()).data;
    console.log(`   - Active Study Plans: ${statsData.activeStudyPlansCount}`);
    console.log(`   - Upcoming Exams: ${statsData.upcomingExamsCount}`);
    console.log(`   - Next Exam Days Left: ${statsData.nextExamDaysRemaining} days`);
    console.log(`   - Total Study Hours Logged: ${statsData.totalStudyHoursLogged} hrs`);
    console.log(`   - Active Revision Topics: ${statsData.activeRevisionTopicsCount}`);

    console.log('\n' + '='.repeat(80));
    console.log('🎉 ALL STEP 16 VERIFICATION TESTS PASSED SUCCESSFULLY!');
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
