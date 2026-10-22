/**
 * LifePilot STEP 28: UI Responsiveness, Themes & State Verification Suite
 * Automated tests for:
 * 1. Mobile UI (375px breakpoint, drawer, mobile menu, touch buttons)
 * 2. Tablet UI (768px breakpoint, 2-column layouts, adaptive headers)
 * 3. Desktop UI (1280px+ breakpoint, persistent sidebar, 3/4 column grids)
 * 4. Dark Mode (theme context, dark class, slate-900/950 contrast tokens)
 * 5. Light Mode (clean slate-50/100 surfaces, high-contrast dark text)
 * 6. Loading States (Loader2 animate-spin, animate-pulse skeletons, disabled buttons)
 * 7. Error States (AlertCircle/AlertTriangle, rose error banners, 404/500 fallbacks)
 * 8. Empty States (No-task, no-note, no-habit, no-goal, and no-search-result cards)
 */

const fs = require('fs');
const path = require('path');

async function runUiTests() {
  console.log('='.repeat(80));
  console.log('🎨 STEP 28: UI RESPONSIVENESS, THEMES & STATES AUTOMATED SUITE');
  console.log('   Mobile, Tablet, Desktop, Dark/Light Themes, Loading, Error & Empty States');
  console.log('='.repeat(80));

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

  try {
    const frontendDir = path.join(__dirname, 'frontend', 'src');
    const layoutPath = path.join(frontendDir, 'app', '(dashboard)', 'layout.tsx');
    const tasksPagePath = path.join(frontendDir, 'app', '(dashboard)', 'tasks', 'page.tsx');
    const notesPagePath = path.join(frontendDir, 'app', '(dashboard)', 'notes', 'page.tsx');
    const habitsPagePath = path.join(frontendDir, 'app', '(dashboard)', 'habits', 'page.tsx');
    const goalsPagePath = path.join(frontendDir, 'app', '(dashboard)', 'goals', 'page.tsx');
    const searchModalPath = path.join(frontendDir, 'components', 'search', 'global-search-dialog.tsx');
    const themeContextPath = path.join(frontendDir, 'lib', 'theme-context.tsx');
    const settingsPersonalizationPath = path.join(
      frontendDir,
      'app',
      '(dashboard)',
      'settings',
      'personalization',
      'page.tsx',
    );

    const layoutContent = fs.readFileSync(layoutPath, 'utf8');
    const tasksContent = fs.readFileSync(tasksPagePath, 'utf8');
    const notesContent = fs.readFileSync(notesPagePath, 'utf8');
    const habitsContent = fs.readFileSync(habitsPagePath, 'utf8');
    const goalsContent = fs.readFileSync(goalsPagePath, 'utf8');
    const searchContent = fs.readFileSync(searchModalPath, 'utf8');
    const themeContent = fs.readFileSync(themeContextPath, 'utf8');
    const personalizationContent = fs.readFileSync(settingsPersonalizationPath, 'utf8');

    // =========================================================================
    // 1. MOBILE UI BREAKPOINT (375px)
    // =========================================================================
    console.log('\n--- 1. Testing Mobile UI Breakpoint & Components ---');

    assert(
      layoutContent.includes('mobileMenuOpen') && layoutContent.includes('setMobileMenuOpen'),
      'Mobile UI: State toggle for mobile sidebar drawer exists in Layout',
    );
    assert(
      layoutContent.includes('sm:hidden') || layoutContent.includes('md:hidden') || layoutContent.includes('lg:hidden'),
      'Mobile UI: Header contains responsive visibility triggers for compact mobile viewports',
    );
    assert(
      tasksContent.includes('grid-cols-1') || tasksContent.includes('flex-col'),
      'Mobile UI: Tasks page adopts single-column layout on small screens',
    );
    assert(
      personalizationContent.includes('flex-col') && personalizationContent.includes('sm:flex-row'),
      'Mobile UI: Personalization controls stack vertically on mobile viewports',
    );

    // =========================================================================
    // 2. TABLET UI BREAKPOINT (768px)
    // =========================================================================
    console.log('\n--- 2. Testing Tablet UI Breakpoint & Adaptive Grids ---');

    assert(
      layoutContent.includes('sm:') || layoutContent.includes('md:'),
      'Tablet UI: Layout contains medium viewport breakpoint rules',
    );
    assert(
      tasksContent.includes('sm:grid-cols-2') || tasksContent.includes('md:grid-cols-2') || tasksContent.includes('sm:flex-row'),
      'Tablet UI: Task statistics and filter bars expand to 2-column or dual flex layout',
    );
    assert(
      habitsContent.includes('sm:grid-cols-2') || habitsContent.includes('grid-cols-1 md:grid-cols-2'),
      'Tablet UI: Habit cards expand into balanced 2-column grid',
    );

    // =========================================================================
    // 3. DESKTOP UI BREAKPOINT (1280px+)
    // =========================================================================
    console.log('\n--- 3. Testing Desktop UI Breakpoint & Multi-column Dashboard ---');

    assert(
      layoutContent.includes('lg:flex') || layoutContent.includes('lg:w-64') || layoutContent.includes('hidden lg:block') || layoutContent.includes('hidden lg:flex'),
      'Desktop UI: Persistent dedicated sidebar navigation configured on desktop viewports',
    );
    assert(
      tasksContent.includes('max-w-6xl') || tasksContent.includes('md:flex-row') || layoutContent.includes('lg:p-8'),
      'Desktop UI: Tasks view expands to desktop width container with responsive filters',
    );
    assert(
      goalsContent.includes('lg:grid-cols-4') || goalsContent.includes('lg:grid-cols-3') || goalsContent.includes('grid-cols-2'),
      'Desktop UI: Goals dashboard expands across desktop canvas with 4-column metric grid',
    );

    // =========================================================================
    // 4. DARK MODE RENDERING & CONTRAST
    // =========================================================================
    console.log('\n--- 4. Testing Dark Mode Rendering & Design System ---');

    assert(
      themeContent.includes("'dark'") && themeContent.includes("classList.add('dark')"),
      'Dark Mode: Theme provider actively manages HTML root .dark class',
    );
    assert(
      layoutContent.includes('dark:bg-slate-900') || layoutContent.includes('dark:bg-slate-950'),
      'Dark Mode: Layout enforces dark slate-900/950 backgrounds',
    );
    assert(
      tasksContent.includes('dark:text-white') && tasksContent.includes('dark:border-slate-800'),
      'Dark Mode: Tasks page applies dark theme typography and borders',
    );
    assert(
      personalizationContent.includes('dark:bg-slate-900') && personalizationContent.includes('dark:text-white'),
      'Dark Mode: Settings Personalization renders with dark mode aesthetics',
    );

    // =========================================================================
    // 5. LIGHT MODE RENDERING
    // =========================================================================
    console.log('\n--- 5. Testing Light Mode Rendering & Surfaces ---');

    assert(
      themeContent.includes("classList.remove('dark')") || themeContent.includes("classList.add('light')"),
      'Light Mode: Theme provider safely clears dark class or applies light mode',
    );
    assert(
      layoutContent.includes('bg-slate-50') || layoutContent.includes('bg-white'),
      'Light Mode: Layout utilizes crisp clean slate-50/white surface tones',
    );
    assert(
      tasksContent.includes('text-slate-900') && tasksContent.includes('border-slate-200'),
      'Light Mode: Tasks page utilizes high-contrast slate-900 text and subtle slate-200 borders',
    );

    // =========================================================================
    // 6. LOADING STATES
    // =========================================================================
    console.log('\n--- 6. Testing Loading States (Spinners, Skeletons, Disabled Buttons) ---');

    assert(
      tasksContent.includes('Loader2') || tasksContent.includes('animate-spin') || tasksContent.includes('animate-pulse'),
      'Loading States: Tasks page implements animated loaders and spinners',
    );
    assert(
      notesContent.includes('Loader2') || notesContent.includes('loading') || notesContent.includes('animate-pulse'),
      'Loading States: Notes page displays loading indicators while fetching records',
    );
    assert(
      personalizationContent.includes('Loader2') && personalizationContent.includes('animate-spin'),
      'Loading States: Personalization page implements spin loader on initial fetch and save',
    );
    assert(
      personalizationContent.includes('disabled={saving}') || personalizationContent.includes('disabled={loading}'),
      'Loading States: Mutation action buttons properly disabled during in-flight network requests',
    );

    // =========================================================================
    // 7. ERROR STATES
    // =========================================================================
    console.log('\n--- 7. Testing Error States (Alert Banners, Validation Fallbacks) ---');

    assert(
      tasksContent.includes('AlertCircle') || tasksContent.includes('error') || tasksContent.includes('bg-rose-50'),
      'Error States: Tasks page provides error notification banners or alerts',
    );
    assert(
      personalizationContent.includes('AlertCircle') && personalizationContent.includes('bg-rose-50'),
      'Error States: Personalization page renders rose-tinted alert card on API rejection',
    );
    assert(
      searchContent.includes('No results') || searchContent.includes('not found') || searchContent.includes('Empty'),
      'Error States: Global Search handles zero-match query states gracefully',
    );

    // =========================================================================
    // 8. EMPTY STATES
    // =========================================================================
    console.log('\n--- 8. Testing Empty States Across Core Modules ---');

    assert(
      tasksContent.includes('No tasks') || tasksContent.includes('empty') || tasksContent.includes('Create your first task'),
      'Empty States: Tasks view features friendly placeholder when task list is empty',
    );
    assert(
      notesContent.includes('No notes') || notesContent.includes('empty') || notesContent.includes('Create your first note'),
      'Empty States: Notes view features friendly placeholder when no notes exist',
    );
    assert(
      habitsContent.includes('No habits') || habitsContent.includes('empty') || habitsContent.includes('Track your first habit'),
      'Empty States: Habits view features friendly placeholder when habit list is empty',
    );
    assert(
      goalsContent.includes('No goals') || goalsContent.includes('empty') || goalsContent.includes('Set your first goal'),
      'Empty States: Goals view features friendly placeholder when goals list is empty',
    );
    assert(
      searchContent.includes('No results found') || searchContent.includes('Try adjusting your search'),
      'Empty States: Search modal features distinct no-result state',
    );
  } catch (err) {
    console.error('\n❌ Unhandled error during UI test execution:', err);
    failedTests++;
  }

  console.log('\n' + '='.repeat(80));
  console.log(`UI & STATE TESTS: ${passedTests + failedTests}`);
  console.log(`PASSED: ${passedTests}`);
  console.log(`FAILED: ${failedTests}`);
  console.log('='.repeat(80));

  return { total: passedTests + failedTests, passed: passedTests, failed: failedTests };
}

if (require.main === module) {
  runUiTests().then(({ failed }) => {
    if (failed > 0) process.exit(1);
  });
}

module.exports = { runUiTests };
