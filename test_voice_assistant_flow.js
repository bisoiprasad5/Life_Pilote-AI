/**
 * LifePilot Verification Suite
 * STEP 24: Voice Assistant
 *
 * Verifies the complete Voice Assistant pipeline:
 * Speech/Text -> Intent Detection -> Structured Action -> Backend Validation -> Confirmation if Necessary -> Database Action
 *
 * Covers:
 * 1. Target Voice Examples:
 *    - "Remind me to study at 7 PM." (Intent: REMIND)
 *    - "What's my next task?" (Intent: QUERY_NEXT_TASK)
 *    - "Create a task for tomorrow." (Intent: CREATE_TASK)
 *    - "Move my Java task to 9 PM." (Intent: RESCHEDULE_TASK)
 *
 * 2. Strict Safety & Confirmation Requirements:
 *    - Deleting tasks REQUIRES confirmation
 *    - Deleting notes REQUIRES confirmation
 *    - Major schedule changes REQUIRE confirmation
 *    - Important deadline changes REQUIRE confirmation
 *
 * 3. Security & Multi-tenant Authorization:
 *    - Never allow voice input to bypass authorization (reject 401 unauthenticated)
 *    - User B cannot see, modify, or delete User A's tasks or notes
 *    - Audit / Voice command history isolation
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('🎙️ STEP 24: VOICE ASSISTANT - VERIFICATION SUITE');
  console.log('   Voice Pipeline, Intent Detection, Validation, Confirmation & Database Actions');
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
    console.log('\n--- 1. Testing Strict Authorization & Security (No Bypass Allowed) ---');

    const unauthVoice = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'What is my next task?' }),
    });
    assert(
      unauthVoice.status === 401,
      'POST /voice/command strictly rejects unauthenticated requests with 401',
      `status: ${unauthVoice.status}`,
    );

    const unauthConfirm = await fetch(`${apiBase}/voice/confirm`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirmed: true }),
    });
    assert(
      unauthConfirm.status === 401,
      'POST /voice/confirm strictly rejects unauthenticated requests with 401',
      `status: ${unauthConfirm.status}`,
    );

    const unauthAiAlias = await fetch(`${apiBase}/ai/voice-command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'Create a task for tomorrow' }),
    });
    assert(
      unauthAiAlias.status === 401,
      'POST /ai/voice-command strictly rejects unauthenticated requests with 401',
      `status: ${unauthAiAlias.status}`,
    );

    // -------------------------------------------------------------------------
    // 2. REGISTER USERS (USER A & USER B FOR TENANT ISOLATION)
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Registering Users & Seeding Baseline Data ---');

    const userAEmail = `voice_pilot_a_${timestamp}@example.com`;
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userAEmail,
        password: 'Password123!',
        fullName: 'Captain Voice A',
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
    assert(!!tokenA, 'User A registered and received valid access token');

    const userBEmail = `voice_pilot_b_${timestamp}@example.com`;
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: userBEmail,
        password: 'Password123!',
        fullName: 'Observer Voice B',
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
    assert(!!tokenB, 'User B registered and received valid access token');

    // Create baseline data for User A:
    // 1) "Java DSA practice"
    const javaTaskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Java DSA practice',
        category: 'STUDY',
        priority: 'MEDIUM',
        startTime: '18:00',
        endTime: '19:00',
      }),
    });
    const javaTaskData = await javaTaskRes.json();
    const javaTaskId = javaTaskData.data?.id || javaTaskData.id;
    assert(!!javaTaskId, 'Created User A baseline task "Java DSA practice"');

    // 2) "Final Exam Project" (CRITICAL priority for deadline test)
    const examTaskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Final Exam Project',
        category: 'STUDY',
        priority: 'CRITICAL',
        deadline: new Date(Date.now() + 86400000 * 5).toISOString(),
      }),
    });
    const examTaskData = await examTaskRes.json();
    const examTaskId = examTaskData.data?.id || examTaskData.id;
    assert(!!examTaskId, 'Created User A critical task "Final Exam Project"');

    // 3) "Client meeting note"
    const noteRes = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        title: 'Client meeting note',
        content: 'Discuss quarterly deliverables and deadlines',
      }),
    });
    const noteData = await noteRes.json();
    const noteId = noteData.data?.id || noteData.id;
    assert(!!noteId, 'Created User A baseline note "Client meeting note"');

    // -------------------------------------------------------------------------
    // 3. TARGET EXAMPLE 1: "Remind me to study at 7 PM."
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Voice Command 1: "Remind me to study at 7 PM." ---');

    const cmd1Res = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Remind me to study at 7 PM.',
      }),
    });
    assert(cmd1Res.status === 200, 'POST /voice/command returned 200 OK');
    const cmd1Json = await cmd1Res.json();
    const cmd1 = cmd1Json.data;

    assert(cmd1.success === true, 'Command executed successfully');
    assert(cmd1.intent === 'REMIND', `Intent correctly detected as 'REMIND' (got ${cmd1.intent})`);
    assert(
      cmd1.action === 'CREATE_REMINDER',
      `Action correctly structured as 'CREATE_REMINDER' (got ${cmd1.action})`,
    );
    assert(
      cmd1.requiresConfirmation === false,
      'Standard reminders do not require destructive confirmation',
    );
    assert(
      cmd1.spokenResponse.toLowerCase().includes('reminder') &&
        cmd1.spokenResponse.toLowerCase().includes('study'),
      `Spoken response is natural and informative: "${cmd1.spokenResponse}"`,
    );
    assert(
      cmd1.actionPayload?.displayTime?.includes('7:00 PM') ||
        cmd1.actionPayload?.time24 === '19:00',
      'Time extracted correctly as 7:00 PM / 19:00',
    );

    // -------------------------------------------------------------------------
    // 4. TARGET EXAMPLE 2: "What's my next task?"
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Voice Command 2: "What\'s my next task?" ---');

    const cmd2Res = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: "What's my next task?",
      }),
    });
    assert(cmd2Res.status === 200, 'Next task query returned 200 OK');
    const cmd2Json = await cmd2Res.json();
    const cmd2 = cmd2Json.data;

    assert(
      cmd2.intent === 'QUERY_NEXT_TASK',
      `Intent correctly detected as 'QUERY_NEXT_TASK' (got ${cmd2.intent})`,
    );
    assert(
      cmd2.spokenResponse.includes('Java DSA practice'),
      `Spoken response mentions user's next task "Java DSA practice": "${cmd2.spokenResponse}"`,
    );
    assert(
      cmd2.data?.nextTask?.title === 'Java DSA practice',
      'Data payload contains nextTask entity from database',
    );

    // -------------------------------------------------------------------------
    // 5. TARGET EXAMPLE 3: "Create a task for tomorrow."
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Voice Command 3: "Create a task for tomorrow." ---');

    const cmd3Res = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Create a task for tomorrow.',
      }),
    });
    assert(cmd3Res.status === 200, 'Create task command returned 200 OK');
    const cmd3Json = await cmd3Res.json();
    const cmd3 = cmd3Json.data;

    assert(
      cmd3.intent === 'CREATE_TASK',
      `Intent correctly detected as 'CREATE_TASK' (got ${cmd3.intent})`,
    );
    assert(
      cmd3.action === 'CREATE_TASK',
      `Action correctly structured as 'CREATE_TASK' (got ${cmd3.action})`,
    );
    assert(
      cmd3.spokenResponse.toLowerCase().includes('tomorrow'),
      `Spoken response confirms task scheduled for tomorrow: "${cmd3.spokenResponse}"`,
    );
    assert(!!cmd3.data?.task?.id, 'Database action created task with persistent ID');

    // Verify task in database
    const verifyTaskRes = await fetch(`${apiBase}/tasks/${cmd3.data.task.id}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(verifyTaskRes.status === 200, 'Verified created task exists in database');

    // -------------------------------------------------------------------------
    // 6. TARGET EXAMPLE 4: "Move my Java task to 9 PM."
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Voice Command 4: "Move my Java task to 9 PM." ---');

    const cmd4Res = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Move my Java task to 9 PM.',
      }),
    });
    assert(cmd4Res.status === 200, 'Reschedule command returned 200 OK');
    const cmd4Json = await cmd4Res.json();
    const cmd4 = cmd4Json.data;

    assert(
      cmd4.intent === 'RESCHEDULE_TASK',
      `Intent correctly detected as 'RESCHEDULE_TASK' (got ${cmd4.intent})`,
    );
    assert(
      cmd4.spokenResponse.toLowerCase().includes('java') &&
        cmd4.spokenResponse.toLowerCase().includes('9:00 pm'),
      `Spoken response confirms task rescheduled: "${cmd4.spokenResponse}"`,
    );

    // Verify updated task in database has startTime === "21:00"
    const updatedJavaRes = await fetch(`${apiBase}/tasks/${javaTaskId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    const updatedJava = (await updatedJavaRes.json()).data || (await updatedJavaRes.json());
    assert(
      updatedJava.startTime === '21:00',
      `Database task startTime successfully updated to '21:00' (got ${updatedJava.startTime})`,
    );

    // -------------------------------------------------------------------------
    // 7. STRICT SAFETY & CONFIRMATION: DELETING TASKS
    // -------------------------------------------------------------------------
    console.log('\n--- 7. Mandatory Confirmation: Deleting Tasks ---');

    // Step A: Attempt deletion without confirmation
    const unconfirmedDelTaskRes = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Delete my Java task',
        confirmed: false,
      }),
    });
    const unconfirmedDelTask = (await unconfirmedDelTaskRes.json()).data;

    assert(
      unconfirmedDelTask.intent === 'DELETE_TASK',
      `Intent detected as 'DELETE_TASK' (got ${unconfirmedDelTask.intent})`,
    );
    assert(
      unconfirmedDelTask.requiresConfirmation === true,
      'STRICT SAFETY: Deleting task strictly requires confirmation before execution',
    );
    assert(
      !!unconfirmedDelTask.confirmationPrompt,
      `Confirmation prompt provided: "${unconfirmedDelTask.confirmationPrompt}"`,
    );
    assert(
      unconfirmedDelTask.spokenResponse.toLowerCase().includes('confirm'),
      `Spoken response explicitly requests confirmation: "${unconfirmedDelTask.spokenResponse}"`,
    );

    // Verify task is STILL present in database
    const checkStillExists = await fetch(`${apiBase}/tasks/${javaTaskId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(
      checkStillExists.status === 200,
      'Task was NOT deleted without user confirmation (remains intact in database)',
    );

    // Step B: User confirms deletion via /voice/confirm
    const confirmDelRes = await fetch(`${apiBase}/voice/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        confirmed: true,
        actionPayload: unconfirmedDelTask.actionPayload,
        intent: 'DELETE_TASK',
      }),
    });
    assert(confirmDelRes.status === 200, 'POST /voice/confirm returned 200 OK');
    const confirmDelJson = await confirmDelRes.json();
    assert(
      confirmDelJson.data?.spokenResponse.toLowerCase().includes('deleted'),
      `Spoken response confirms permanent deletion: "${confirmDelJson.data?.spokenResponse}"`,
    );

    // Verify task is NOW deleted from database
    const checkDeleted = await fetch(`${apiBase}/tasks/${javaTaskId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(
      checkDeleted.status === 404,
      'Verified task is now permanently deleted from database (404 Not Found)',
    );

    // -------------------------------------------------------------------------
    // 8. STRICT SAFETY & CONFIRMATION: DELETING NOTES
    // -------------------------------------------------------------------------
    console.log('\n--- 8. Mandatory Confirmation: Deleting Notes ---');

    // Step A: Attempt deletion without confirmation
    const unconfirmedDelNoteRes = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Delete my meeting note',
        confirmed: false,
      }),
    });
    const unconfirmedDelNote = (await unconfirmedDelNoteRes.json()).data;

    assert(
      unconfirmedDelNote.intent === 'DELETE_NOTE',
      `Intent detected as 'DELETE_NOTE' (got ${unconfirmedDelNote.intent})`,
    );
    assert(
      unconfirmedDelNote.requiresConfirmation === true,
      'STRICT SAFETY: Deleting note strictly requires confirmation before execution',
    );
    assert(
      !!unconfirmedDelNote.confirmationPrompt,
      `Confirmation prompt provided: "${unconfirmedDelNote.confirmationPrompt}"`,
    );

    // Verify note is STILL present in database
    const checkNoteStillExists = await fetch(`${apiBase}/notes/${noteId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(
      checkNoteStillExists.status === 200,
      'Note was NOT deleted without user confirmation (remains intact in database)',
    );

    // Step B: User confirms deletion
    const confirmNoteDelRes = await fetch(`${apiBase}/voice/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        confirmed: true,
        actionPayload: unconfirmedDelNote.actionPayload,
        intent: 'DELETE_NOTE',
      }),
    });
    assert(confirmNoteDelRes.status === 200, 'Confirmed note deletion returned 200 OK');

    // Verify note is NOW deleted from database
    const checkNoteDeleted = await fetch(`${apiBase}/notes/${noteId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(
      checkNoteDeleted.status === 404,
      'Verified note is now permanently deleted from database (404 Not Found)',
    );

    // -------------------------------------------------------------------------
    // 9. STRICT SAFETY & CONFIRMATION: IMPORTANT DEADLINE CHANGES
    // -------------------------------------------------------------------------
    console.log('\n--- 9. Mandatory Confirmation: Important Deadline Changes ---');

    const deadlineCmdRes = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Change deadline of Final Exam Project to tomorrow',
      }),
    });
    const deadlineCmd = (await deadlineCmdRes.json()).data;

    assert(
      deadlineCmd.intent === 'CHANGE_DEADLINE',
      `Intent detected as 'CHANGE_DEADLINE' (got ${deadlineCmd.intent})`,
    );
    assert(
      deadlineCmd.requiresConfirmation === true,
      'STRICT SAFETY: Changing deadline on CRITICAL/Exam task strictly requires confirmation',
    );
    assert(
      deadlineCmd.spokenResponse.toLowerCase().includes('important') ||
        deadlineCmd.spokenResponse.toLowerCase().includes('confirm'),
      `Spoken response warns about important deadline: "${deadlineCmd.spokenResponse}"`,
    );

    // -------------------------------------------------------------------------
    // 10. STRICT SAFETY & CONFIRMATION: MAJOR SCHEDULE CHANGES
    // -------------------------------------------------------------------------
    console.log('\n--- 10. Mandatory Confirmation: Major Schedule Changes ---');

    const majorSchedRes = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`,
      },
      body: JSON.stringify({
        command: 'Clear my schedule for today',
      }),
    });
    const majorSched = (await majorSchedRes.json()).data;

    assert(
      majorSched.intent === 'MAJOR_SCHEDULE_CHANGE',
      `Intent detected as 'MAJOR_SCHEDULE_CHANGE' (got ${majorSched.intent})`,
    );
    assert(
      majorSched.requiresConfirmation === true,
      'STRICT SAFETY: Major schedule changes strictly require confirmation',
    );
    assert(
      majorSched.spokenResponse.toLowerCase().includes('major changes') ||
        majorSched.spokenResponse.toLowerCase().includes('proceed'),
      `Spoken response prompts user about major changes: "${majorSched.spokenResponse}"`,
    );

    // -------------------------------------------------------------------------
    // 11. MULTI-TENANT ISOLATION (USER B CANNOT MANIPULATE USER A'S DATA)
    // -------------------------------------------------------------------------
    console.log('\n--- 11. Multi-Tenant Privacy & Isolation ---');

    // User B tries to query next task (should NOT see User A's Exam project)
    const userBNextTaskRes = await fetch(`${apiBase}/voice/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        command: "What's my next task?",
      }),
    });
    const userBNextTask = (await userBNextTaskRes.json()).data;
    assert(
      !userBNextTask.spokenResponse.includes('Final Exam Project'),
      'User B cannot access or view User A tasks via voice',
    );

    // User B tries to confirm deletion of User A's Exam task
    const userBAttackRes = await fetch(`${apiBase}/voice/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`,
      },
      body: JSON.stringify({
        confirmed: true,
        actionPayload: { action: 'DELETE_TASK', taskId: examTaskId, title: 'Final Exam Project' },
      }),
    });
    assert(
      userBAttackRes.status === 403 || userBAttackRes.status === 404,
      `User B cannot delete User A task (returned ${userBAttackRes.status})`,
    );

    // Verify User A's Exam task is still intact
    const verifyExamIntact = await fetch(`${apiBase}/tasks/${examTaskId}`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(verifyExamIntact.status === 200, 'User A task was protected against cross-tenant deletion');

    // -------------------------------------------------------------------------
    // 12. AUDIT & VOICE COMMAND HISTORY
    // -------------------------------------------------------------------------
    console.log('\n--- 12. Voice Command History & Logging ---');

    const historyRes = await fetch(`${apiBase}/voice/history`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    });
    assert(historyRes.status === 200, 'GET /voice/history returned 200 OK');
    const historyJson = await historyRes.json();
    const history = historyJson.data || [];

    assert(Array.isArray(history) && history.length > 0, `Recorded ${history.length} voice command audit logs`);
    assert(
      history.some((h) => h.transcript.includes('Remind me to study')),
      'Audit log contains reminder command record',
    );
    assert(
      history.some((h) => h.transcript.includes('Move my Java task')),
      'Audit log contains reschedule command record',
    );

    // -------------------------------------------------------------------------
    // FINAL RESULTS SUMMARY
    // -------------------------------------------------------------------------
    console.log('\n' + '='.repeat(80));
    console.log(`🎯 VERIFICATION RESULTS: ${passedTests} PASSED, ${failedTests} FAILED`);
    console.log('='.repeat(80));

    if (failedTests === 0) {
      console.log('🌟 STEP 24: VOICE ASSISTANT FULLY VERIFIED AND PASSING WITH 100% SUCCESS!');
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
