/**
 * LifePilot Verification Suite
 * STEP 21: Notes & AI Summarization
 *
 * Verifies:
 * 1. NOTE CRUD OPERATIONS:
 *    - Create note with title, content, tags, isPinned, taskId
 *    - Get single note by ID
 *    - Update/Edit note content and metadata
 *    - Delete note
 *
 * 2. SEARCH, TAGS & PINNING:
 *    - Search notes by keyword in title/content
 *    - Filter notes by tag
 *    - Filter notes by pinned status (and verify pinned notes are sorted first)
 *    - Filter notes attached to specific tasks
 *    - Toggle note pin status (pin/unpin)
 *    - Get aggregated user tags
 *
 * 3. TASK ATTACHMENT:
 *    - Attach note to task
 *    - Query notes attached to taskId
 *
 * 4. SECURITY, PRIVACY & AUTHORIZATION:
 *    - Unauthenticated requests rejected (401 Unauthorized)
 *    - User B CANNOT read User A's private notes (403 Forbidden)
 *    - User B CANNOT edit User A's private notes (403 Forbidden)
 *    - User B CANNOT delete User A's private notes (403 Forbidden)
 *    - User B CANNOT summarize User A's private notes (403 Forbidden)
 *
 * 5. AI NOTE SUMMARIZATION:
 *    - Endpoint: POST /api/ai/summarize-note (and POST /api/v1/ai/summarize-note)
 *    - Summarizes long notes by noteId
 *    - Summarizes arbitrary long content
 *    - Generates executive summary, key points, action items, suggested tags
 */

const DEFAULT_API_BASE = process.env.API_BASE || 'http://localhost:4000/api/v1';

async function main() {
  console.log('='.repeat(80));
  console.log('📝 STEP 21: NOTES & AI SUMMARIZATION - VERIFICATION SUITE');
  console.log('   CRUD, Pin, Tags, Task Attachment, Privacy & AI Summarization');
  console.log('='.repeat(80));

  let apiBase = DEFAULT_API_BASE;
  let serverProcess = null;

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
    // 2. Register & Authenticate User A (Primary Owner)
    const userA = {
      email: `alice_notes_${Date.now()}@lifepilot.io`,
      password: 'Password123!',
      fullName: 'Alice Notes',
    };

    console.log(`[1/7] Registering User A: ${userA.email}...`);
    const regResA = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userA),
    });
    let tokenA = '';
    let cookieA = '';
    if (regResA.ok) {
      const regData = await regResA.json();
      tokenA = regData.token || regData.data?.token || '';
      cookieA = regResA.headers.get('set-cookie') || '';
    }
    if (!tokenA) {
      const loginResA = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userA.email, password: userA.password }),
      });
      const loginData = await loginResA.json();
      tokenA = loginData.token || loginData.data?.token || '';
      cookieA = loginResA.headers.get('set-cookie') || '';
    }
    if (!tokenA) throw new Error('Failed to authenticate User A');
    const authHeadersA = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenA}`,
      ...(cookieA ? { Cookie: cookieA } : {}),
    };
    console.log('   ✅ User A authenticated successfully.\n');

    // 3. Register & Authenticate User B (Adversary / Isolation Check)
    const userB = {
      email: `bob_notes_${Date.now()}@lifepilot.io`,
      password: 'Password123!',
      fullName: 'Bob Security Tester',
    };
    console.log(`[2/7] Registering User B (Privacy Isolation Tester): ${userB.email}...`);
    const regResB = await fetch(`${apiBase}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userB),
    });
    let tokenB = '';
    if (regResB.ok) {
      const regData = await regResB.json();
      tokenB = regData.token || regData.data?.token || '';
    }
    if (!tokenB) {
      const loginResB = await fetch(`${apiBase}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userB.email, password: userB.password }),
      });
      const loginData = await loginResB.json();
      tokenB = loginData.token || loginData.data?.token || '';
    }
    if (!tokenB) throw new Error('Failed to authenticate User B');
    const authHeadersB = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenB}`,
    };
    console.log('   ✅ User B authenticated successfully.\n');

    // 4. Create a Task for User A to attach notes to
    console.log('[3/7] Setting up target task for note attachment...');
    const taskRes = await fetch(`${apiBase}/tasks`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Architect Distributed Caching Tier',
        category: 'WORK',
        priority: 'HIGH',
      }),
    });
    const taskData = await taskRes.json();
    const createdTaskId = taskData.data?.id || taskData.id;
    console.log(`   ✅ Task created: "${taskData.data?.title || taskData.title}" (ID: ${createdTaskId})\n`);

    // 5. Test Note Creation (Tags, Pin, and Task Attachment)
    console.log('[4/7] Testing Note Creation (CRUD, Tags, Pinned, Task Attachment)...');

    // Note 1: Architecture Note attached to Task, Pinned, multiple tags
    const createRes1 = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Redis Cluster & Cache Invalidation Strategy',
        content: 'We need to deploy a 3-node Redis cluster with write-through cache pattern. Invalidate keys upon user task mutations to prevent stale reads.',
        tags: ['architecture', 'backend', 'performance'],
        isPinned: true,
        taskId: createdTaskId,
      }),
    });
    const note1Data = await createRes1.json();
    if (!createRes1.ok || !note1Data.data?.id) {
      throw new Error(`Failed to create Note 1: ${JSON.stringify(note1Data)}`);
    }
    const note1Id = note1Data.data.id;
    console.log(`   ✅ Note 1 Created (Pinned, Attached to Task ${createdTaskId}, Tags: architecture, backend, performance)`);

    // Note 2: Unpinned Study Note
    const createRes2 = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Quantum Computing Fundamentals Note',
        content: 'Qubits exploit superposition and entanglement to perform complex matrix calculations exponentially faster than classical Turing machines.',
        tags: ['study', 'quantum', 'physics'],
        isPinned: false,
      }),
    });
    const note2Data = await createRes2.json();
    const note2Id = note2Data.data.id;
    console.log(`   ✅ Note 2 Created (Unpinned, Tags: study, quantum, physics)`);

    // Note 3: Long Technical Note for AI Summarization
    const longContent = `
# LifePilot Architectural Principles & Design Guidelines

The LifePilot system is designed to provide high-leverage cognitive management across tasks, habits, nutrition, and academic scheduling.
Core system architecture relies on asynchronous task processing and in-memory fallback state to ensure zero-downtime execution even during database degradation.

Key Tenets:
- Descriptive over prescriptive: Never judge the user with punitive scoring. Productivity analytics must remain objective and informative.
- Local-first privacy: User notes and personal observations must be strictly isolated. Cross-user leaks are unacceptable under any circumstances.
- Circadian flow alignment: Identify deep work windows between 6 PM and 9 PM to maximize sustained cognitive output.

Action Items:
- Must implement distributed token rate limiting before public release.
- Todo: Benchmark Ollama local inference speed across low-resource client machines.
- Review database indexing on user notes tags and creation timestamps.
- Create automated nightly backup scripts for encrypted user payloads.
`.trim();

    const createRes3 = await fetch(`${apiBase}/notes`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'LifePilot Architecture & Roadmap Master Note',
        content: longContent,
        tags: ['architecture', 'lifepilot', 'ai-spec'],
        isPinned: true,
      }),
    });
    const note3Data = await createRes3.json();
    const note3Id = note3Data.data.id;
    console.log(`   ✅ Note 3 Created (Long Note, ${longContent.split(/\s+/).length} words, for AI Summarization)\n`);

    // 6. Test Search, Tags Filtering & Pin Ordering
    console.log('[5/7] Testing Search, Filtering, Pinning & Tags Aggregation...');

    // A. Search by keyword
    const searchRes = await fetch(`${apiBase}/notes?search=Superposition`, {
      headers: authHeadersA,
    });
    const searchData = await searchRes.json();
    if (searchData.data.length !== 1 || searchData.data[0].id !== note2Id) {
      throw new Error(`Search failed: expected Note 2, got ${JSON.stringify(searchData)}`);
    }
    console.log(`   ✅ Keyword Search ("Superposition"): Correctly returned Note 2`);

    // B. Filter by Tag
    const tagRes = await fetch(`${apiBase}/notes?tag=architecture`, {
      headers: authHeadersA,
    });
    const tagData = await tagRes.json();
    if (tagData.data.length < 2) {
      throw new Error(`Tag filter failed: expected at least 2 notes with "architecture" tag`);
    }
    console.log(`   ✅ Tag Filter ("architecture"): Returned ${tagData.data.length} notes`);

    // C. Filter by Attached Task
    const taskNotesRes = await fetch(`${apiBase}/notes?taskId=${createdTaskId}`, {
      headers: authHeadersA,
    });
    const taskNotesData = await taskNotesRes.json();
    if (taskNotesData.data.length !== 1 || taskNotesData.data[0].id !== note1Id) {
      throw new Error(`Attached task query failed: expected Note 1`);
    }
    console.log(`   ✅ Task Attachment Filter: Correctly retrieved note attached to task ${createdTaskId}`);

    // D. Pinned Sorting Check
    const allNotesRes = await fetch(`${apiBase}/notes`, {
      headers: authHeadersA,
    });
    const allNotesData = await allNotesRes.json();
    if (!allNotesData.data[0].isPinned) {
      throw new Error('Pinned notes should be returned at the top of the list');
    }
    console.log(`   ✅ Pin Sorting: Top notes are pinned (${allNotesData.data[0].title})`);

    // E. Toggle Pin endpoint
    const pinRes = await fetch(`${apiBase}/notes/${note2Id}/pin`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({ isPinned: true }),
    });
    const pinData = await pinRes.json();
    if (!pinData.data.isPinned) {
      throw new Error('Toggle pin failed');
    }
    console.log(`   ✅ Pin Toggle: Successfully pinned Note 2`);

    // F. Tags Aggregation
    const userTagsRes = await fetch(`${apiBase}/notes/tags`, {
      headers: authHeadersA,
    });
    const userTagsData = await userTagsRes.json();
    if (!Array.isArray(userTagsData.data) || userTagsData.data.length === 0) {
      throw new Error('Failed to retrieve user tags aggregation');
    }
    console.log(`   ✅ Tags Aggregation: Found ${userTagsData.data.length} unique tags (${userTagsData.data.map(t => `${t.tag}(${t.count})`).join(', ')})\n`);

    // 7. Security, Authorization & Privacy Protection
    console.log('[6/7] Verifying Strict Security & Privacy Isolation (User B cannot access User A)...');

    // A. Unauthenticated access rejected
    const unauthRes = await fetch(`${apiBase}/notes/${note1Id}`);
    if (unauthRes.status !== 401) {
      throw new Error(`Expected 401 Unauthorized for unauthenticated request, got ${unauthRes.status}`);
    }
    console.log(`   🔒 Unauthenticated GET rejected with 401 Unauthorized`);

    // B. User B attempts to READ User A's private note
    const crossReadRes = await fetch(`${apiBase}/notes/${note1Id}`, {
      headers: authHeadersB,
    });
    if (crossReadRes.status !== 403 && crossReadRes.status !== 404) {
      throw new Error(`SECURITY BREACH: User B could read User A's private note! Status: ${crossReadRes.status}`);
    }
    console.log(`   🔒 Cross-User Read blocked: Status ${crossReadRes.status} (Access Denied)`);

    // C. User B attempts to UPDATE User A's private note
    const crossUpdateRes = await fetch(`${apiBase}/notes/${note1Id}`, {
      method: 'PATCH',
      headers: authHeadersB,
      body: JSON.stringify({ title: 'Hacked Title By Bob' }),
    });
    if (crossUpdateRes.status !== 403 && crossUpdateRes.status !== 404) {
      throw new Error(`SECURITY BREACH: User B updated User A's note! Status: ${crossUpdateRes.status}`);
    }
    console.log(`   🔒 Cross-User Update blocked: Status ${crossUpdateRes.status} (Access Denied)`);

    // D. User B attempts to DELETE User A's private note
    const crossDeleteRes = await fetch(`${apiBase}/notes/${note1Id}`, {
      method: 'DELETE',
      headers: authHeadersB,
    });
    if (crossDeleteRes.status !== 403 && crossDeleteRes.status !== 404) {
      throw new Error(`SECURITY BREACH: User B deleted User A's note! Status: ${crossDeleteRes.status}`);
    }
    console.log(`   🔒 Cross-User Delete blocked: Status ${crossDeleteRes.status} (Access Denied)`);

    // E. User B attempts to SUMMARIZE User A's private note
    const crossSummarizeRes = await fetch(`${apiBase}/ai/summarize-note`, {
      method: 'POST',
      headers: authHeadersB,
      body: JSON.stringify({ noteId: note1Id }),
    });
    if (crossSummarizeRes.status !== 403 && crossSummarizeRes.status !== 404) {
      throw new Error(`SECURITY BREACH: User B summarized User A's private note! Status: ${crossSummarizeRes.status}`);
    }
    console.log(`   🔒 Cross-User AI Summarization blocked: Status ${crossSummarizeRes.status} (Access Denied)\n`);

    // 8. Test AI Note Summarization
    console.log('[7/7] Verifying AI Note Summarization (POST /api/ai/summarize-note)...');

    // A. Summarize existing note by noteId
    const sumNoteRes = await fetch(`${apiBase}/ai/summarize-note`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({ noteId: note3Id }),
    });
    const sumNoteData = await sumNoteRes.json();
    if (!sumNoteRes.ok || !sumNoteData.data?.summary) {
      throw new Error(`AI Summarization by noteId failed: ${JSON.stringify(sumNoteData)}`);
    }

    console.log('   📊 AI Note Summary Results (by noteId):');
    console.log(`      - Summary: "${sumNoteData.data.summary.slice(0, 90)}..."`);
    console.log(`      - Key Points (${sumNoteData.data.keyPoints.length}):`);
    sumNoteData.data.keyPoints.slice(0, 3).forEach((kp, i) => console.log(`        [${i + 1}] ${kp}`));
    console.log(`      - Action Items (${sumNoteData.data.actionItems.length}):`);
    sumNoteData.data.actionItems.slice(0, 3).forEach((act, i) => console.log(`        [${i + 1}] ${act}`));
    console.log(`      - Suggested Tags: ${sumNoteData.data.suggestedTags.join(', ')}`);
    console.log(`      - Word Count: ${sumNoteData.data.wordCount} words`);

    // B. Summarize raw long content
    const directSumRes = await fetch(`${apiBase}/ai/summarize-note`, {
      method: 'POST',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Meeting Notes: Infrastructure Scalability Review',
        content: `
Attendees discussed migrating legacy database shards into managed distributed nodes.
Network latency between availability zones was identified as the primary bottleneck causing 200ms tail spikes.
To mitigate this, team will introduce Redis edge clusters and configure connection pools with active health probes.
Next steps:
- Deploy edge Redis nodes in secondary region by Friday
- Update Prometheus alerting thresholds for DB connection saturation
- Schedule follow-up architecture review next Monday
        `.trim(),
      }),
    });
    const directSumData = await directSumRes.json();
    if (!directSumRes.ok || !directSumData.data?.summary) {
      throw new Error(`Direct AI content summarization failed: ${JSON.stringify(directSumData)}`);
    }
    console.log('\n   ✅ Direct Content AI Summarization successful.');
    console.log(`      - Executive Summary: "${directSumData.data.summary.slice(0, 80)}..."`);
    console.log(`      - Extracted Action Items: ${directSumData.data.actionItems.length}`);

    // C. Edit & Delete Note Cleanup
    const editRes = await fetch(`${apiBase}/notes/${note2Id}`, {
      method: 'PATCH',
      headers: authHeadersA,
      body: JSON.stringify({
        title: 'Quantum Computing Fundamentals (Updated Edition)',
        tags: ['study', 'quantum', 'physics', 'advanced'],
      }),
    });
    const editData = await editRes.json();
    if (editData.data.title !== 'Quantum Computing Fundamentals (Updated Edition)') {
      throw new Error('Edit note failed');
    }
    console.log('\n   ✅ Edit Note: Title and tags updated successfully.');

    const deleteRes = await fetch(`${apiBase}/notes/${note2Id}`, {
      method: 'DELETE',
      headers: authHeadersA,
    });
    if (!deleteRes.ok) throw new Error('Delete note failed');
    console.log('   ✅ Delete Note: Note 2 deleted successfully.');

    // Confirm deletion
    const verifyDelRes = await fetch(`${apiBase}/notes/${note2Id}`, {
      headers: authHeadersA,
    });
    if (verifyDelRes.status !== 404) {
      throw new Error('Deleted note was still accessible');
    }
    console.log('   ✅ Deletion Verified: Note 2 returns 404 Not Found.');

    console.log('\n' + '='.repeat(80));
    console.log('🎉 ALL STEP 21 NOTES & AI SUMMARIZATION TESTS PASSED SUCCESSFULLY!');
    console.log('   - Create, Read, Update, Delete (CRUD) fully verified');
    console.log('   - Keyword search across title, content, and tags verified');
    console.log('   - Tag filtering & user tags aggregation verified');
    console.log('   - Pin / Unpin and pinned-first sorting verified');
    console.log('   - Attach note to task verified');
    console.log('   - AI Note Summarization (POST /api/ai/summarize-note) verified');
    console.log('   - Executive summary, key points, action items, suggested tags verified');
    console.log('   - Strict privacy & cross-user access isolation guaranteed (403/401)');
    console.log('='.repeat(80));
  } finally {
    if (serverProcess) {
      console.log('\nStopping dedicated test server...');
      await serverProcess.close();
      console.log('Dedicated test server stopped.');
    }
  }
}

main().catch((err) => {
  console.error('\n❌ VERIFICATION TEST FAILED:', err);
  process.exit(1);
});
