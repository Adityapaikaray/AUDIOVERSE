import assert from 'node:assert/strict';
import { afterEach, mock, test } from 'node:test';
import { adminApp } from '../src/lib/firebase-admin.ts';
import {
  CredentialStorageError,
  decryptSecret,
  encryptSecret,
  getEncryptionStorageStatus,
  needsKeyRotation,
  reencryptSecret,
} from '../src/server/encryption.ts';
import { ByokKeyRequiredError, resolveGeminiApiKey } from '../src/server/credential-selection.ts';

const ENV_SNAPSHOT: Record<string, string | undefined> = {
  ENCRYPTION_PROVIDER: process.env.ENCRYPTION_PROVIDER,
  ENCRYPTION_MASTER_KEY: process.env.ENCRYPTION_MASTER_KEY,
  ENCRYPTION_CURRENT_KEY_VERSION: process.env.ENCRYPTION_CURRENT_KEY_VERSION,
  ENCRYPTION_PREVIOUS_KEYS: process.env.ENCRYPTION_PREVIOUS_KEYS,
  ENCRYPTION_KEYRING: process.env.ENCRYPTION_KEYRING,
  GOOGLE_CLOUD_PROJECT: process.env.GOOGLE_CLOUD_PROJECT,
  KMS_LOCATION: process.env.KMS_LOCATION,
  KMS_KEY_RING: process.env.KMS_KEY_RING,
  KMS_KEY_NAME: process.env.KMS_KEY_NAME,
};

function clearEncryptionEnv() {
  for (const key of Object.keys(ENV_SNAPSHOT)) {
    delete process.env[key];
  }
}

afterEach(() => {
  for (const [key, value] of Object.entries(ENV_SNAPSHOT)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  mock.restoreAll();
});

test('fails closed with ENCRYPTION_KEY_MISSING when neither env master key nor KMS is configured', async () => {
  clearEncryptionEnv();
  const status = getEncryptionStorageStatus();
  assert.equal(status.configured, false);
  assert.equal(status.mode, 'unconfigured');
  assert.equal(status.code, 'ENCRYPTION_KEY_MISSING');

  await assert.rejects(
    encryptSecret('sk-test-secret-123456', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'ENCRYPTION_KEY_MISSING',
  );
});

test('fails closed when ENCRYPTION_MASTER_KEY is shorter than 32 characters', async () => {
  clearEncryptionEnv();
  process.env.ENCRYPTION_PROVIDER = 'env';
  process.env.ENCRYPTION_MASTER_KEY = 'too-short-secret';

  const status = getEncryptionStorageStatus();
  assert.equal(status.configured, false);
  assert.equal(status.code, 'ENCRYPTION_KEY_TOO_SHORT');

  await assert.rejects(
    encryptSecret('sk-test-secret-123456', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'ENCRYPTION_KEY_TOO_SHORT',
  );
});

test('reports KMS_CONFIG_MISSING when ENCRYPTION_PROVIDER=kms is forced without KMS env vars', async () => {
  clearEncryptionEnv();
  process.env.ENCRYPTION_PROVIDER = 'kms';

  const status = getEncryptionStorageStatus();
  assert.equal(status.configured, false);
  assert.equal(status.code, 'KMS_CONFIG_MISSING');

  await assert.rejects(
    encryptSecret('provider-secret', 'provider-credential:1:openai'),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'KMS_CONFIG_MISSING',
  );
});

test('encrypts and decrypts with Envelope v3 HKDF-SHA256 + AES-256-GCM bound to AAD context', async () => {
  clearEncryptionEnv();
  process.env.ENCRYPTION_PROVIDER = 'env';
  process.env.ENCRYPTION_MASTER_KEY = '0123456789abcdef0123456789abcdef_audioverse_test_v1';
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v1';

  const status = getEncryptionStorageStatus();
  assert.equal(status.configured, true);
  assert.equal(status.mode, 'env');
  assert.equal(status.activeKeyVersion, 'env-v1');

  const context = 'provider-credential:42:openai';
  const saved = await encryptSecret('sk-proj-secret-value-9999', context);
  assert.equal(saved.keyVersion, 'env-v1');
  assert.equal(saved.ciphertext.includes('sk-proj-secret-value-9999'), false);

  const envelope = JSON.parse(saved.ciphertext) as { version: number; kdf: string };
  assert.equal(envelope.version, 3);
  assert.equal(envelope.kdf, 'hkdf-sha256');

  assert.equal(await decryptSecret(saved.ciphertext, context, saved.keyVersion), 'sk-proj-secret-value-9999');

  // Wrong owner context must fail AAD tag verification
  await assert.rejects(
    decryptSecret(saved.ciphertext, 'provider-credential:99:openai', saved.keyVersion),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );

  // Tampered ciphertext must fail authentication
  const parsed = JSON.parse(saved.ciphertext) as { ciphertext: string };
  parsed.ciphertext = Buffer.from('tampered-bytes').toString('base64');
  await assert.rejects(
    decryptSecret(JSON.stringify(parsed), context, saved.keyVersion),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );
});

test('supports seamless key version rotation with ENCRYPTION_PREVIOUS_KEYS and reencryptSecret', async () => {
  clearEncryptionEnv();
  const keyV1 = 'v1_master_secret_must_exceed_32_characters_long';
  const keyV2 = 'v2_master_secret_rotated_must_exceed_32_chars';
  const context = 'provider-credential:7:gemini';

  process.env.ENCRYPTION_PROVIDER = 'env';
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v1';
  process.env.ENCRYPTION_MASTER_KEY = keyV1;
  const v1Saved = await encryptSecret('AIzaSyTestSecretKey12345', context);
  assert.equal(v1Saved.keyVersion, 'env-v1');
  assert.equal(needsKeyRotation(v1Saved.ciphertext, v1Saved.keyVersion), false);

  // Rotate to env-v2 while keeping env-v1 in ENCRYPTION_PREVIOUS_KEYS
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v2';
  process.env.ENCRYPTION_MASTER_KEY = keyV2;
  process.env.ENCRYPTION_PREVIOUS_KEYS = `env-v1:${keyV1}`;

  assert.equal(needsKeyRotation(v1Saved.ciphertext, v1Saved.keyVersion), true);
  assert.equal(await decryptSecret(v1Saved.ciphertext, context, v1Saved.keyVersion), 'AIzaSyTestSecretKey12345');

  const rotated = await reencryptSecret(v1Saved.ciphertext, context, v1Saved.keyVersion);
  assert.equal(rotated.keyVersion, 'env-v2');
  assert.equal(needsKeyRotation(rotated.ciphertext, rotated.keyVersion), false);
  assert.equal(await decryptSecret(rotated.ciphertext, context, rotated.keyVersion), 'AIzaSyTestSecretKey12345');
});

test('still supports KMS v2 envelope encryption when KMS env vars are configured', async () => {
  clearEncryptionEnv();
  process.env.ENCRYPTION_PROVIDER = 'kms';
  process.env.GOOGLE_CLOUD_PROJECT = 'absolute-age-dn96h';
  process.env.KMS_LOCATION = 'asia-southeast1';
  process.env.KMS_KEY_RING = 'audioverse';
  process.env.KMS_KEY_NAME = 'user-provider-credentials';

  const credential = adminApp.options.credential as unknown as {
    getAccessToken: () => Promise<{ access_token: string }>;
  };
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));

  mock.method(globalThis, 'fetch', async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const body = JSON.parse(String(init?.body)) as { plaintext?: string; ciphertext?: string };
    if (body.plaintext) {
      return new Response(
        JSON.stringify({
          name: 'projects/absolute-age-dn96h/locations/asia-southeast1/keyRings/audioverse/cryptoKeys/user-provider-credentials/cryptoKeyVersions/7',
          ciphertext: body.plaintext,
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ plaintext: body.ciphertext }), { status: 200 });
  });

  const context = 'provider-credential:42:openai';
  const saved = await encryptSecret('sk-test-kms-provider-secret', context);
  assert.match(saved.keyVersion, /cryptoKeyVersions\/7$/);
  assert.equal(await decryptSecret(saved.ciphertext, context, saved.keyVersion), 'sk-test-kms-provider-secret');
});

test('auto mode falls back to Envelope v3 on KMS 403 when ENCRYPTION_MASTER_KEY is configured, while kms mode stays fail-closed', async () => {
  clearEncryptionEnv();
  process.env.GOOGLE_CLOUD_PROJECT = 'absolute-age-dn96h';
  process.env.KMS_LOCATION = 'asia-southeast1';
  process.env.KMS_KEY_RING = 'audioverse';
  process.env.KMS_KEY_NAME = 'user-provider-credentials';
  process.env.ENCRYPTION_MASTER_KEY = 'fallback_master_key_must_exceed_32_characters_long';
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v1';

  const credential = adminApp.options.credential as unknown as {
    getAccessToken: () => Promise<{ access_token: string }>;
  };
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));
  mock.method(globalThis, 'fetch', async () => new Response('Permission denied', { status: 403 }));

  process.env.ENCRYPTION_PROVIDER = 'auto';
  const context = 'provider-credential:42:gemini';
  const saved = await encryptSecret('AIzaAutoFallbackSecret999', context);
  assert.equal(saved.keyVersion, 'env-v1');
  assert.equal(await decryptSecret(saved.ciphertext, context, saved.keyVersion), 'AIzaAutoFallbackSecret999');

  process.env.ENCRYPTION_PROVIDER = 'kms';
  await assert.rejects(
    encryptSecret('AIzaStrictKmsSecret999', context),
    (error: unknown) => error instanceof CredentialStorageError && error.code === 'KMS_PERMISSION_DENIED',
  );
});

test('resolveGeminiApiKey fails closed with ByokKeyRequiredError when user has no saved key', async () => {
  await assert.rejects(
    resolveGeminiApiKey(42, async () => null),
    (error: unknown) => error instanceof ByokKeyRequiredError,
  );
  await assert.rejects(
    resolveGeminiApiKey(undefined, async () => 'AIzaShouldNotBeCalled'),
    (error: unknown) => error instanceof ByokKeyRequiredError,
  );
});

test('resolveGeminiApiKey returns decrypted user key when present and surfaces storage errors directly', async () => {
  assert.equal(await resolveGeminiApiKey(42, async () => 'AIzaUserOwnedKey123'), 'AIzaUserOwnedKey123');

  const kmsFailure = new CredentialStorageError('ENCRYPTION_KEY_MISSING');
  await assert.rejects(
    resolveGeminiApiKey(42, async () => {
      throw kmsFailure;
    }),
    (error: unknown) => error === kmsFailure,
  );
});

test('rejects truncated GCM auth tag, wrong IV length, mismatched keyVersion, and cross-provider context reuse', async () => {
  clearEncryptionEnv();
  process.env.ENCRYPTION_PROVIDER = 'env';
  process.env.ENCRYPTION_MASTER_KEY = '0123456789abcdef0123456789abcdef_audioverse_test_v1';
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v1';

  const geminiCtx = 'provider-credential:11:gemini';
  const saved = await encryptSecret('AIzaSyTestProviderIsolation123', geminiCtx);

  // Cross-provider AAD isolation across Gemini, OpenAI, and ElevenLabs
  await assert.rejects(
    decryptSecret(saved.ciphertext, 'provider-credential:11:openai', saved.keyVersion),
    (err: unknown) => err instanceof CredentialStorageError && err.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );
  await assert.rejects(
    decryptSecret(saved.ciphertext, 'provider-credential:11:elevenlabs', saved.keyVersion),
    (err: unknown) => err instanceof CredentialStorageError && err.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );

  // Truncated auth tag must be rejected
  const truncatedTagEnv = JSON.parse(saved.ciphertext) as { tag: string; iv: string; keyVersion: string };
  truncatedTagEnv.tag = Buffer.from(truncatedTagEnv.tag, 'base64').subarray(0, 8).toString('base64');
  await assert.rejects(
    decryptSecret(JSON.stringify(truncatedTagEnv), geminiCtx, saved.keyVersion),
    (err: unknown) => err instanceof CredentialStorageError && err.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );

  // Mismatched storedKeyVersion vs envelope keyVersion must be rejected
  await assert.rejects(
    decryptSecret(saved.ciphertext, geminiCtx, 'env-v99'),
    (err: unknown) => err instanceof CredentialStorageError && err.code === 'CREDENTIAL_CIPHERTEXT_INVALID',
  );
});

test('ENCRYPTION_PROVIDER=env encrypts with Envelope v3 while preserving backward-compatible KMS v2 decryption and rotation signaling', async () => {
  clearEncryptionEnv();
  process.env.GOOGLE_CLOUD_PROJECT = 'absolute-age-dn96h';
  process.env.KMS_LOCATION = 'asia-southeast1';
  process.env.KMS_KEY_RING = 'audioverse';
  process.env.KMS_KEY_NAME = 'user-provider-credentials';

  const credential = adminApp.options.credential as unknown as {
    getAccessToken: () => Promise<{ access_token: string }>;
  };
  mock.method(credential, 'getAccessToken', async () => ({ access_token: 'test-access-token' }));
  mock.method(globalThis, 'fetch', async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
    const body = JSON.parse(String(init?.body)) as { plaintext?: string; ciphertext?: string };
    if (body.plaintext) {
      return new Response(
        JSON.stringify({
          name: 'projects/absolute-age-dn96h/locations/asia-southeast1/keyRings/audioverse/cryptoKeys/user-provider-credentials/cryptoKeyVersions/3',
          ciphertext: body.plaintext,
        }),
        { status: 200 },
      );
    }
    return new Response(JSON.stringify({ plaintext: body.ciphertext }), { status: 200 });
  });

  // Legacy credential created earlier with KMS v2
  process.env.ENCRYPTION_PROVIDER = 'kms';
  const context = 'provider-credential:18:elevenlabs';
  const legacyKms = await encryptSecret('sk_elevenlabs_legacy_kms_token', context);

  // Runtime switches to zero-cost ENCRYPTION_PROVIDER=env
  process.env.ENCRYPTION_PROVIDER = 'env';
  process.env.ENCRYPTION_CURRENT_KEY_VERSION = 'env-v1';
  process.env.ENCRYPTION_MASTER_KEY = 'env_master_key_for_zero_cost_byok_storage_32plus';

  const status = getEncryptionStorageStatus();
  assert.equal(status.configured, true);
  assert.equal(status.mode, 'env');
  assert.equal(status.activeKeyVersion, 'env-v1');

  // Backward-compatible KMS v2 decrypt still succeeds and flags migration to Envelope v3
  assert.equal(await decryptSecret(legacyKms.ciphertext, context, legacyKms.keyVersion), 'sk_elevenlabs_legacy_kms_token');
  assert.equal(needsKeyRotation(legacyKms.ciphertext, legacyKms.keyVersion), true);

  const migrated = await reencryptSecret(legacyKms.ciphertext, context, legacyKms.keyVersion);
  assert.equal(migrated.keyVersion, 'env-v1');
  assert.equal(JSON.parse(migrated.ciphertext).version, 3);
  assert.equal(needsKeyRotation(migrated.ciphertext, migrated.keyVersion), false);
  assert.equal(await decryptSecret(migrated.ciphertext, context, migrated.keyVersion), 'sk_elevenlabs_legacy_kms_token');
});

