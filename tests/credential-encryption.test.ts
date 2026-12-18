import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { adminApp } from '../src/lib/firebase-admin.ts';
import { CredentialStorageError, decryptSecret, encryptSecret } from '../src/server/encryption.ts';
import { creditsForGeneration, resolveGeminiApiKey } from '../src/server/credential-selection.ts';

const config = {
  GOOGLE_CLOUD_PROJECT: process.env.GOOGLE_CLOUD_PROJECT,
  KMS_LOCATION: process.env.KMS_LOCATION,
  KMS_KEY_RING: process.env.KMS_KEY_RING,
  KMS_KEY_NAME: process.env.KMS_KEY_NAME,
};

afterEach(() => {
  for (const [key, value] of Object.entries(config)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  mock.restoreAll();
});

test('reports missing KMS configuration instead of using a local master key', async () => {
  delete process.env.KMS_LOCATION;
  await assert.rejects(
    encryptSecret('provider-secret', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'KMS_CONFIG_MISSING',
  );
});

test('encrypts credentials with an authenticated envelope and binds ciphertext to its owner context', async () => {
  process.env.GOOGLE_CLOUD_PROJECT = 'absolute-age-dn96h';
  process.env.KMS_LOCATION = 'asia-southeast1';
  process.env.KMS_KEY_RING = 'audioverse';
  process.env.KMS_KEY_NAME = 'user-provider-credentials';
  const credential = adminApp.options.credential as unknown as { getAccessToken: () => Promise<{ access_token: string }> };
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));

  mock.method(globalThis, 'fetch', async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const body = JSON.parse(String(init?.body)) as { plaintext?: string; ciphertext?: string };
    if (body.plaintext) {
      return new Response(JSON.stringify({
        name: 'projects/absolute-age-dn96h/locations/asia-southeast1/keyRings/audioverse/cryptoKeys/user-provider-credentials/cryptoKeyVersions/7',
        ciphertext: body.plaintext,
      }), { status: 200 });
    }
    return new Response(JSON.stringify({ plaintext: body.ciphertext }), { status: 200 });
  });

  const context = 'provider-credential:42:openai';
  const saved = await encryptSecret('sk-test-provider-secret', context);
  assert.match(saved.keyVersion, /cryptoKeyVersions\/7$/);
  assert.equal(saved.ciphertext.includes('sk-test-provider-secret'), false);
  assert.equal(await decryptSecret(saved.ciphertext, context, saved.keyVersion), 'sk-test-provider-secret');
  await assert.rejects(
    decryptSecret(saved.ciphertext, 'provider-credential:43:openai', saved.keyVersion),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );
});

test('handles KMS 403 permission denied and 404 key not found gracefully', async () => {
  process.env.GOOGLE_CLOUD_PROJECT = 'absolute-age-dn96h';
  process.env.KMS_LOCATION = 'asia-southeast1';
  process.env.KMS_KEY_RING = 'audioverse';
  process.env.KMS_KEY_NAME = 'user-provider-credentials';

  const credential = adminApp.options.credential as unknown as { getAccessToken: () => Promise<{ access_token: string }> };
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));

  // Simulate 403
  mock.method(globalThis, 'fetch', async () => new Response('Permission denied', { status: 403 }));
  await assert.rejects(
    encryptSecret('test-key', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'KMS_PERMISSION_DENIED',
  );

  // Simulate 404
  mock.restoreAll();
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));
  mock.method(globalThis, 'fetch', async () => new Response('Key not found', { status: 404 }));
  await assert.rejects(
    encryptSecret('test-key', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'KMS_KEY_NOT_FOUND',
  );
});

test('does not fall back to the managed Gemini key when loading a saved user key fails', async () => {
  const kmsFailure = new CredentialStorageError('KMS_PERMISSION_DENIED');
  await assert.rejects(
    resolveGeminiApiKey(42, 'platform-managed-key', async () => { throw kmsFailure; }),
    (error: unknown) => error === kmsFailure,
  );
});

test('uses the managed Gemini key only when the user has no saved key', async () => {
  assert.equal(await resolveGeminiApiKey(42, 'platform-managed-key', async () => null), 'platform-managed-key');
});

test('BYOK generations are free while managed generations retain their standard charge', () => {
  assert.equal(creditsForGeneration(true, 24), 0);
  assert.equal(creditsForGeneration(false, 24), 24);
});
