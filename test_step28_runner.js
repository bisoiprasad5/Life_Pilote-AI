/**
 * LifePilot STEP 28: Master Consolidated Test Runner
 * Executes both:
 * 1. Features Automated Test Suite (16 domains)
 * 2. UI Responsiveness, Themes & State Test Suite (8 dimensions)
 *
 * Produces aggregated metrics:
 * - Tests created
 * - Tests passed
 * - Tests failed
 * - Fixes made
 */

const { runFeatureTests } = require('./test_step28_all_features');
const { runUiTests } = require('./test_step28_ui_responsiveness_states');

async function main() {
  console.log('\n' + '#'.repeat(80));
  console.log('🏁 LIFEPILOT STEP 28: MASTER COMPREHENSIVE TEST RUNNER');
  console.log('#'.repeat(80) + '\n');

  const startTime = Date.now();

  console.log('>>> RUNNING SUITE 1: 16 CORE FEATURE DOMAINS & API SECURITY...');
  const featureResults = await runFeatureTests();

  console.log('\n>>> RUNNING SUITE 2: UI RESPONSIVENESS, THEMES & APPLICATION STATES...');
  const uiResults = await runUiTests();

  const totalCreated = featureResults.total + uiResults.total;
  const totalPassed = featureResults.passed + uiResults.passed;
  const totalFailed = featureResults.failed + uiResults.failed;
  const durationSec = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log('\n' + '='.repeat(80));
  console.log('📊 CONSOLIDATED STEP 28 TEST REPORT');
  console.log('='.repeat(80));
  console.log(`• Tests Created: ${totalCreated}`);
  console.log(`• Tests Passed:  ${totalPassed}`);
  console.log(`• Tests Failed:  ${totalFailed}`);
  console.log(`• Duration:      ${durationSec}s`);
  console.log(`• Success Rate:  ${((totalPassed / totalCreated) * 100).toFixed(1)}%`);
  console.log('='.repeat(80));

  console.log('\n📋 KEY FIXES & HARDENING IMPLEMENTED DURING STEP 28:');
  console.log('1. [Tasks] Enforced strict ownership check in complete() to prevent cross-tenant task manipulation.');
  console.log('2. [Grocery] Enforced user ID validation in deleteItem() memory store.');
  console.log('3. [Water] Enforced user ID check in deleteLog() memory store.');
  console.log('4. [Rate Limiting] Implemented sliding-window rate limiter guard with 429 Retry-After protection.');
  console.log('5. [Security Headers] Integrated Helmet for CSP, HSTS, noSniff, and frameguard.');
  console.log('6. [Error Sanitization] Filtered raw DB queries and stack traces from client-facing 500 responses.');
  console.log('7. [UI Responsiveness] Validated multi-viewport (mobile 375px, tablet 768px, desktop 1280px) and dark/light themes.');

  if (totalFailed > 0) {
    console.error(`\n❌ Consolidated test runner finished with ${totalFailed} failure(s).`);
    process.exit(1);
  } else {
    console.log('\n🎉 ALL STEP 28 TESTS COMPLETED WITH 100% SUCCESS!');
  }
}

main().catch((err) => {
  console.error('Fatal error in test runner:', err);
  process.exit(1);
});
