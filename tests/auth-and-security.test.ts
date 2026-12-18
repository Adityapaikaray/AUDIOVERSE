import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { createRequireAuth, type AuthRequest } from '../src/middleware/auth.ts';
import { redactProviderSecrets } from '../src/server/ai-providers.ts';
import { checkRateLimit } from '../src/server/rate-limit.ts';

function createMockResponse() {
  let statusCode = 200;
  let body: unknown = null;
  const res = {
    status(code: number) {
      statusCode = code;
      return res;
    },
    json(payload: unknown) {
      body = payload;
      return res;
    },
  };
  return {
    res: res as unknown as Parameters<ReturnType<typeof createRequireAuth>>[1],
    getStatus: () => statusCode,
    getBody: () => body,
  };
}

test('auth middleware rejects missing, malformed, empty, or invalid Bearer tokens with 401', async () => {
  const middleware = createRequireAuth(async (token) => {
    if (token === 'valid-token-123') {
      return {
        uid: 'user-uid-1',
        email: 'creator@example.com',
        email_verified: true,
      } as DecodedIdToken;
    }
    throw new Error('Invalid ID token');
  });

  // 1. Missing Authorization header
  {
    const req = { headers: {} } as AuthRequest;
    const mock = createMockResponse();
    let nextCalled = false;
    await middleware(req, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 401);
  }

  // 2. Wrong scheme
  {
    const req = { headers: { authorization: 'Basic abc123' } } as AuthRequest;
    const mock = createMockResponse();
    let nextCalled = false;
    await middleware(req, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 401);
  }

  // 3. Empty Bearer token
  {
    const req = { headers: { authorization: 'Bearer    ' } } as AuthRequest;
    const mock = createMockResponse();
    let nextCalled = false;
    await middleware(req, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 401);
  }

  // 4. Expired / forged token
  {
    const req = { headers: { authorization: 'Bearer tampered-token' } } as AuthRequest;
    const mock = createMockResponse();
    let nextCalled = false;
    await middleware(req, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, false);
    assert.equal(mock.getStatus(), 401);
  }

  // 5. Valid token
  {
    const req = { headers: { authorization: 'Bearer valid-token-123' } } as AuthRequest;
    const mock = createMockResponse();
    let nextCalled = false;
    await middleware(req, mock.res, () => {
      nextCalled = true;
    });
    assert.equal(nextCalled, true);
    assert.equal(req.user?.uid, 'user-uid-1');
    assert.equal(req.user?.email_verified, true);
  }
});

test('redactProviderSecrets strips Gemini, OpenAI, ElevenLabs, Bearer, and URL query keys', () => {
  const sample =
    'Fetch failed for https://api.example.com?key=AIzaFakeSecretKey123456 with headers Bearer sk-proj-OpenAiSecret998877 and sk_elevenlabsSecretKey4455';
  const redacted = redactProviderSecrets(sample);

  assert.equal(redacted.includes('AIzaFakeSecretKey123456'), false);
  assert.equal(redacted.includes('sk-proj-OpenAiSecret998877'), false);
  assert.equal(redacted.includes('sk_elevenlabsSecretKey4455'), false);
  assert.match(redacted, /\[redacted\]|\[redacted-key\]/);
});

test('rate limiter throttles excessive requests per key without blocking other users', () => {
  const keyA = `test-rate-a-${Date.now()}`;
  const keyB = `test-rate-b-${Date.now()}`;

  assert.equal(checkRateLimit(keyA, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(keyA, 2, 60_000).allowed, true);
  const blocked = checkRateLimit(keyA, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);

  assert.equal(checkRateLimit(keyB, 2, 60_000).allowed, true);
});

test('server and repository enforce user-scoped ownership, verified admin check, and security headers', () => {
  const root = process.cwd();
  const repoCode = fs.readFileSync(path.join(root, 'src/db/repository.ts'), 'utf8');
  const connCode = fs.readFileSync(path.join(root, 'src/db/provider-connections.ts'), 'utf8');
  const serverCode = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');

  // Ownership scoping on mutations
  assert.match(repoCode, /and\(eq\(generations\.id,\s*generationId\),\s*eq\(generations\.userId,\s*userId\)\)/);
  assert.match(repoCode, /and\(eq\(projects\.id,\s*params\.projectId\),\s*eq\(projects\.userId,\s*params\.userId\)\)/);
  assert.match(repoCode, /and\(eq\(projects\.id,\s*projectId\),\s*eq\(projects\.userId,\s*userId\)\)/);
  assert.match(repoCode, /and\(eq\(customVoices\.id,\s*voiceId\),\s*eq\(customVoices\.userId,\s*userId\)\)/);
  assert.match(connCode, /and\(\s*eq\(userProviderConnections\.userId,\s*userId\),\s*eq\(userProviderConnections\.provider,\s*provider\)/);

  // Admin role requires verified email claim
  assert.match(repoCode, /params\.emailVerified === true && normalizedEmail === ADMIN_EMAIL/);
  assert.match(serverCode, /emailVerified:\s*req\.user!\.email_verified === true/);

  // Credential endpoints prohibit caching and set baseline headers
  assert.match(serverCode, /X-Content-Type-Options/);
  assert.match(serverCode, /Cache-Control.*no-store/);
});
