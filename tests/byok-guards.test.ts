import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';

const ROOT = process.cwd();

function readProjectFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('server and AI modules never fall back to platform process.env.GEMINI_API_KEY or managed mode', () => {
  const backendFiles = [
    'server.ts',
    'src/server/ai-providers.ts',
    'src/server/credential-selection.ts',
    'src/server/provider-router.ts',
    'src/server/provider-registry.ts',
  ];

  for (const file of backendFiles) {
    const content = readProjectFile(file);
    assert.equal(
      /process\.env\.GEMINI_API_KEY/.test(content),
      false,
      `${file} must never reference process.env.GEMINI_API_KEY`,
    );
    assert.equal(
      /['"]managed['"]/.test(content),
      false,
      `${file} must never reference 'managed' execution mode`,
    );
  }
});

test('server and repository contain zero active credit deductions, starter bonuses, or 402 credit walls', () => {
  const serverCode = readProjectFile('server.ts');
  const repoCode = readProjectFile('src/db/repository.ts');

  assert.equal(/STARTER_CREDITS|Welcome Bonus|deductCreditsAtomically|refundCreditsAtomically/.test(serverCode), false);
  assert.equal(/STARTER_CREDITS|Welcome Bonus|deductCreditsAtomically|refundCreditsAtomically/.test(repoCode), false);
  assert.equal(/Insufficient credits/.test(serverCode), false);
  assert.match(serverCode, /410/); // /api/admin/credits retired cleanly with 410 Gone
});

test('legacy credits_balance and credit_transactions Drizzle schema definitions are preserved non-destructively', () => {
  const schemaCode = readProjectFile('src/db/schema.ts');
  assert.match(schemaCode, /creditsBalance:\s*integer\('credits_balance'\)/);
  assert.match(schemaCode, /export const creditTransactions = pgTable\('credit_transactions'/);
  assert.match(schemaCode, /export const userProviderPreferences = pgTable\('user_provider_preferences'/);
  assert.match(schemaCode, /export const byokUsageEvents = pgTable\('byok_usage_events'/);
});

test('frontend runtime files contain zero active credit balance, starter credit, or managed AI references', () => {
  const uiFiles = [
    'src/App.tsx',
    'src/views/DashboardView.tsx',
    'src/views/SettingsView.tsx',
    'src/views/TtsView.tsx',
    'src/views/HistoryView.tsx',
    'src/components/StudioHeader.tsx',
    'src/components/SidebarDrawer.tsx',
  ];

  for (const file of uiFiles) {
    const content = readProjectFile(file);
    assert.equal(/starter credit|Welcome Bonus|onCreditsUpdated|CreditUsageAnalytics|creditsBalance/i.test(content), false, `${file} contains removed credit symbol`);
    assert.equal(/Managed AI/i.test(content), false, `${file} references removed Managed AI mode`);
  }
});
