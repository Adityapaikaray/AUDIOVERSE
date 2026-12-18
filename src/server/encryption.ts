import crypto from 'node:crypto';
import { adminApp } from '../lib/firebase-admin.ts';

const KMS_ENVELOPE_VERSION = 2;
const ENV_ENVELOPE_VERSION = 3;
const MIN_MASTER_KEY_LENGTH = 32;

export type CredentialStorageErrorCode =
  | 'ENCRYPTION_KEY_MISSING'
  | 'ENCRYPTION_KEY_TOO_SHORT'
  | 'ENCRYPTION_KEY_VERSION_UNAVAILABLE'
  | 'KMS_CONFIG_MISSING'
  | 'KMS_IDENTITY_UNAVAILABLE'
  | 'KMS_PERMISSION_DENIED'
  | 'KMS_KEY_NOT_FOUND'
  | 'KMS_UNAVAILABLE'
  | 'LEGACY_KEY_UNAVAILABLE'
  | 'CREDENTIAL_CIPHERTEXT_INVALID';

export class CredentialStorageError extends Error {
  constructor(readonly code: CredentialStorageErrorCode) {
    super(code);
    this.name = 'CredentialStorageError';
  }
}

interface KmsConfig {
  projectId: string;
  keyName: string;
}

interface KmsEnvelopeCiphertext {
  version: 2;
  keyVersion: string;
  wrappedDataKey: string;
  iv: string;
  tag: string;
  ciphertext: string;
}

interface EnvEnvelopeCiphertext {
  version: 3;
  keyVersion: string;
  kdf: 'hkdf-sha256';
  salt: string;
  iv: string;
  tag: string;
  ciphertext: string;
}

export interface EncryptionStorageStatus {
  configured: boolean;
  mode: 'kms' | 'env' | 'unconfigured';
  activeKeyVersion: string;
  code?: CredentialStorageErrorCode;
}

function getConfiguredEncryptionProvider(): 'auto' | 'env' | 'kms' {
  const raw = (process.env.ENCRYPTION_PROVIDER || 'auto').trim().toLowerCase();
  if (raw === 'kms') return 'kms';
  if (raw === 'env') return 'env';
  return 'auto';
}

function hasValidKmsConfig(): boolean {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || adminApp.options.projectId;
  const location = process.env.KMS_LOCATION;
  const keyRing = process.env.KMS_KEY_RING;
  const keyName = process.env.KMS_KEY_NAME;
  if (!projectId || !location || !keyRing || !keyName) {
    return false;
  }
  const segment = /^[A-Za-z0-9._-]+$/;
  return [projectId, location, keyRing, keyName].every((part) => segment.test(part));
}

function getKmsConfig(): KmsConfig {
  if (!hasValidKmsConfig()) {
    throw new CredentialStorageError('KMS_CONFIG_MISSING');
  }
  const projectId = (process.env.GOOGLE_CLOUD_PROJECT || adminApp.options.projectId)!;
  const location = process.env.KMS_LOCATION!;
  const keyRing = process.env.KMS_KEY_RING!;
  const keyName = process.env.KMS_KEY_NAME!;
  return {
    projectId,
    keyName: `projects/${projectId}/locations/${location}/keyRings/${keyRing}/cryptoKeys/${keyName}`,
  };
}

function parseKeyRingFromEnv(): {
  currentVersion: string;
  keys: Map<string, string>;
} {
  const currentVersion = (process.env.ENCRYPTION_CURRENT_KEY_VERSION || 'env-v1').trim() || 'env-v1';
  const keys = new Map<string, string>();

  const rawKeyring = process.env.ENCRYPTION_KEYRING?.trim();
  if (rawKeyring) {
    try {
      const parsed = JSON.parse(rawKeyring) as Record<string, unknown>;
      for (const [ver, secret] of Object.entries(parsed)) {
        if (typeof secret === 'string' && secret.trim().length > 0) {
          keys.set(ver.trim(), secret.trim());
        }
      }
    } catch {
      throw new CredentialStorageError('ENCRYPTION_KEY_MISSING');
    }
  }

  const master = process.env.ENCRYPTION_MASTER_KEY?.trim();
  if (master) {
    if (master.length < MIN_MASTER_KEY_LENGTH) {
      throw new CredentialStorageError('ENCRYPTION_KEY_TOO_SHORT');
    }
    keys.set(currentVersion, master);
  }

  const prevRaw = process.env.ENCRYPTION_PREVIOUS_KEYS?.trim();
  if (prevRaw) {
    if (prevRaw.startsWith('{')) {
      try {
        const parsed = JSON.parse(prevRaw) as Record<string, unknown>;
        for (const [ver, secret] of Object.entries(parsed)) {
          if (typeof secret === 'string' && secret.trim().length >= MIN_MASTER_KEY_LENGTH) {
            keys.set(ver.trim(), secret.trim());
          }
        }
      } catch {
        // Ignore malformed optional previous keys JSON unless needed during decrypt
      }
    } else {
      const parts = prevRaw.split(',').map((s) => s.trim()).filter(Boolean);
      parts.forEach((entry, index) => {
        const eqIdx = entry.indexOf(':');
        if (eqIdx > 0) {
          const ver = entry.slice(0, eqIdx).trim();
          const sec = entry.slice(eqIdx + 1).trim();
          if (sec.length >= MIN_MASTER_KEY_LENGTH) {
            keys.set(ver, sec);
          }
        } else if (entry.length >= MIN_MASTER_KEY_LENGTH) {
          keys.set(`prev-${index + 1}`, entry);
        }
      });
    }
  }

  for (const [envName, envValue] of Object.entries(process.env)) {
    if (!envName.startsWith('ENCRYPTION_MASTER_KEY_') || !envValue) continue;
    const suffix = envName.slice('ENCRYPTION_MASTER_KEY_'.length).trim();
    if (!suffix) continue;
    const trimmed = envValue.trim();
    if (trimmed.length >= MIN_MASTER_KEY_LENGTH) {
      keys.set(suffix.toLowerCase(), trimmed);
      keys.set(suffix, trimmed);
    }
  }

  for (const [, secret] of keys) {
    if (secret.length < MIN_MASTER_KEY_LENGTH) {
      throw new CredentialStorageError('ENCRYPTION_KEY_TOO_SHORT');
    }
  }

  return { currentVersion, keys };
}

function getActiveEnvMasterKey(): { keyVersion: string; secret: string } {
  const { currentVersion, keys } = parseKeyRingFromEnv();
  const active = keys.get(currentVersion);
  if (!active) {
    throw new CredentialStorageError('ENCRYPTION_KEY_MISSING');
  }
  return { keyVersion: currentVersion, secret: active };
}

function deriveHkdfKey(masterSecret: string, salt: Buffer, context: string): Buffer {
  const derived = crypto.hkdfSync(
    'sha256',
    Buffer.from(masterSecret, 'utf8'),
    salt,
    Buffer.from(`audioverse-byok:${context}`, 'utf8'),
    32,
  );
  return Buffer.from(derived);
}

export function getEncryptionStorageStatus(): EncryptionStorageStatus {
  const modePref = getConfiguredEncryptionProvider();

  if (modePref === 'kms') {
    if (!hasValidKmsConfig()) {
      return {
        configured: false,
        mode: 'unconfigured',
        activeKeyVersion: '',
        code: 'KMS_CONFIG_MISSING',
      };
    }
    return {
      configured: true,
      mode: 'kms',
      activeKeyVersion: process.env.KMS_KEY_NAME || 'kms',
    };
  }

  if (modePref === 'auto' && hasValidKmsConfig()) {
    return {
      configured: true,
      mode: 'kms',
      activeKeyVersion: process.env.KMS_KEY_NAME || 'kms',
    };
  }

  try {
    const { keyVersion } = getActiveEnvMasterKey();
    return {
      configured: true,
      mode: 'env',
      activeKeyVersion: keyVersion,
    };
  } catch (err) {
    const code =
      err instanceof CredentialStorageError ? err.code : 'ENCRYPTION_KEY_MISSING';
    return {
      configured: false,
      mode: 'unconfigured',
      activeKeyVersion: '',
      code,
    };
  }
}

async function kmsRequest<T>(resource: string, method: 'GET' | 'POST', body?: unknown): Promise<T> {
  let accessToken: string | undefined;
  try {
    const cred = adminApp.options.credential;
    if (cred && typeof (cred as { getAccessToken?: () => Promise<{ access_token?: string }> }).getAccessToken === 'function') {
      const tokenObj = await (cred as { getAccessToken: () => Promise<{ access_token?: string }> }).getAccessToken();
      if (tokenObj?.access_token) {
        accessToken = tokenObj.access_token;
      }
    }
    if (!accessToken) {
      const appInternals = adminApp as unknown as {
        INTERNAL?: { getToken?: () => Promise<{ accessToken: string }> };
      };
      if (typeof appInternals?.INTERNAL?.getToken === 'function') {
        accessToken = (await appInternals.INTERNAL.getToken()).accessToken;
      }
    }
  } catch {
    throw new CredentialStorageError('KMS_IDENTITY_UNAVAILABLE');
  }
  if (!accessToken) throw new CredentialStorageError('KMS_IDENTITY_UNAVAILABLE');

  let response: Response;
  try {
    response = await fetch(`https://cloudkms.googleapis.com/v1/${resource}`, {
      method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Goog-Api-Client': `audioverse-credential-store/${KMS_ENVELOPE_VERSION}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
  } catch {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }

  if (response.status === 403) {
    throw new CredentialStorageError('KMS_PERMISSION_DENIED');
  }
  if (response.status === 404) {
    throw new CredentialStorageError('KMS_KEY_NOT_FOUND');
  }
  if (!response.ok) {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }
}

function decryptLegacy(cipherText: string): string {
  const [ivHex, tagHex, contentHex] = cipherText.split(':');
  if (!ivHex || !tagHex || !contentHex) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }
  const { keys } = parseKeyRingFromEnv();
  const candidates = Array.from(new Set(keys.values()));
  if (candidates.length === 0) {
    throw new CredentialStorageError('LEGACY_KEY_UNAVAILABLE');
  }

  for (const seed of candidates) {
    const key = crypto.createHash('sha256').update(seed).digest();
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
      decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
      return Buffer.concat([
        decipher.update(Buffer.from(contentHex, 'hex')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      // Try next candidate in ring
    }
  }
  throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
}

function hasValidEnvMasterKey(): boolean {
  try {
    getActiveEnvMasterKey();
    return true;
  } catch {
    return false;
  }
}

async function encryptWithKmsEnvelope(
  plainText: string,
  context: string,
): Promise<{ ciphertext: string; keyVersion: string }> {
  const { keyName } = getKmsConfig();
  const dataKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  cipher.setAAD(Buffer.from(context, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const wrapped = await kmsRequest<{ name?: string; ciphertext?: string }>(
    `${keyName}:encrypt`,
    'POST',
    { plaintext: dataKey.toString('base64') },
  );
  const keyVersion = wrapped.name;
  if (!wrapped.ciphertext || !keyVersion || !keyVersion.startsWith(`${keyName}/cryptoKeyVersions/`)) {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }

  const envelope: KmsEnvelopeCiphertext = {
    version: KMS_ENVELOPE_VERSION,
    keyVersion,
    wrappedDataKey: wrapped.ciphertext,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
  return { ciphertext: JSON.stringify(envelope), keyVersion };
}

function encryptWithEnvEnvelope(
  plainText: string,
  context: string,
): { ciphertext: string; keyVersion: string } {
  const { keyVersion, secret } = getActiveEnvMasterKey();
  const salt = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const derivedKey = deriveHkdfKey(secret, salt, context);
  const cipher = crypto.createCipheriv('aes-256-gcm', derivedKey, iv);
  cipher.setAAD(Buffer.from(context, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);

  const envelope: EnvEnvelopeCiphertext = {
    version: ENV_ENVELOPE_VERSION,
    keyVersion,
    kdf: 'hkdf-sha256',
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
  return { ciphertext: JSON.stringify(envelope), keyVersion };
}

export async function encryptSecret(
  plainText: string,
  context: string,
): Promise<{ ciphertext: string; keyVersion: string }> {
  if (!plainText) return { ciphertext: '', keyVersion: '' };
  if (!context || context.trim().length === 0) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }

  const pref = getConfiguredEncryptionProvider();
  if (pref === 'kms') {
    return encryptWithKmsEnvelope(plainText, context);
  }
  if (pref === 'env') {
    return encryptWithEnvEnvelope(plainText, context);
  }

  // Auto mode: prefer KMS when configured, and fall back to Envelope v3 only if
  // KMS is unreachable/unauthorized in this runtime AND ENCRYPTION_MASTER_KEY is configured.
  if (hasValidKmsConfig()) {
    try {
      return await encryptWithKmsEnvelope(plainText, context);
    } catch (err) {
      if (
        err instanceof CredentialStorageError &&
        (err.code === 'KMS_PERMISSION_DENIED' ||
          err.code === 'KMS_IDENTITY_UNAVAILABLE' ||
          err.code === 'KMS_KEY_NOT_FOUND' ||
          err.code === 'KMS_UNAVAILABLE') &&
        hasValidEnvMasterKey()
      ) {
        return encryptWithEnvEnvelope(plainText, context);
      }
      throw err;
    }
  }

  return encryptWithEnvEnvelope(plainText, context);
}

export async function decryptSecret(
  cipherText: string,
  context: string,
  storedKeyVersion?: string,
): Promise<string> {
  if (!cipherText) return '';
  let parsedRaw: Record<string, unknown> | null = null;
  try {
    parsedRaw = JSON.parse(cipherText) as Record<string, unknown>;
  } catch {
    return decryptLegacy(cipherText);
  }

  if (
    !parsedRaw ||
    (parsedRaw.version !== KMS_ENVELOPE_VERSION && parsedRaw.version !== ENV_ENVELOPE_VERSION)
  ) {
    return decryptLegacy(cipherText);
  }

  if (parsedRaw.version === ENV_ENVELOPE_VERSION) {
    const parsed = parsedRaw as Partial<EnvEnvelopeCiphertext>;
    if (storedKeyVersion && parsed.keyVersion && storedKeyVersion !== parsed.keyVersion) {
      throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
    }
    const keyVersion = storedKeyVersion || parsed.keyVersion;
    if (
      !keyVersion ||
      parsed.kdf !== 'hkdf-sha256' ||
      typeof parsed.salt !== 'string' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.tag !== 'string' ||
      typeof parsed.ciphertext !== 'string'
    ) {
      throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
    }

    const { keys } = parseKeyRingFromEnv();
    const secret = keys.get(keyVersion) ?? keys.get(keyVersion.toLowerCase());
    if (!secret) {
      throw new CredentialStorageError('ENCRYPTION_KEY_VERSION_UNAVAILABLE');
    }

    try {
      const salt = Buffer.from(parsed.salt, 'base64');
      const iv = Buffer.from(parsed.iv, 'base64');
      const tag = Buffer.from(parsed.tag, 'base64');
      const data = Buffer.from(parsed.ciphertext, 'base64');
      if (salt.length < 16 || iv.length !== 12 || tag.length !== 16 || data.length === 0) {
        throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
      }
      const derivedKey = deriveHkdfKey(secret, salt, context);
      const decipher = crypto.createDecipheriv('aes-256-gcm', derivedKey, iv, { authTagLength: 16 });
      decipher.setAAD(Buffer.from(context, 'utf8'));
      decipher.setAuthTag(tag);
      return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
      throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
    }
  }

  // v2 KMS envelope (preserved for backward-compatible decryption & migration)
  const parsed = parsedRaw as Partial<KmsEnvelopeCiphertext>;
  const { keyName } = getKmsConfig();
  if (storedKeyVersion && parsed.keyVersion && storedKeyVersion !== parsed.keyVersion) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }
  const keyVersion = storedKeyVersion || parsed.keyVersion;
  if (
    !keyVersion ||
    !keyVersion.startsWith(`${keyName}/cryptoKeyVersions/`) ||
    typeof parsed.wrappedDataKey !== 'string' ||
    typeof parsed.iv !== 'string' ||
    typeof parsed.tag !== 'string' ||
    typeof parsed.ciphertext !== 'string'
  ) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }

  const iv = Buffer.from(parsed.iv, 'base64');
  const tag = Buffer.from(parsed.tag, 'base64');
  const ciphertext = Buffer.from(parsed.ciphertext, 'base64');
  if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }

  const unwrapped = await kmsRequest<{ plaintext?: string }>(`${keyVersion}:decrypt`, 'POST', {
    ciphertext: parsed.wrappedDataKey,
  });
  if (!unwrapped.plaintext) throw new CredentialStorageError('KMS_UNAVAILABLE');

  try {
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      Buffer.from(unwrapped.plaintext, 'base64'),
      iv,
      { authTagLength: 16 },
    );
    decipher.setAAD(Buffer.from(context, 'utf8'));
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }
}

export function needsKeyRotation(cipherText: string, storedKeyVersion?: string): boolean {
  if (!cipherText) return false;
  const status = getEncryptionStorageStatus();
  if (!status.configured) return false;

  try {
    const parsed = JSON.parse(cipherText) as { version?: number; keyVersion?: string };
    if (status.mode === 'env') {
      return parsed.version !== ENV_ENVELOPE_VERSION || (storedKeyVersion || parsed.keyVersion) !== status.activeKeyVersion;
    }
    return parsed.version !== KMS_ENVELOPE_VERSION;
  } catch {
    return true;
  }
}

export async function reencryptSecret(
  cipherText: string,
  context: string,
  storedKeyVersion?: string,
): Promise<{ ciphertext: string; keyVersion: string }> {
  const plainText = await decryptSecret(cipherText, context, storedKeyVersion);
  return encryptSecret(plainText, context);
}

export function maskApiKey(apiKey: string): string {
  if (!apiKey) return '';
  if (apiKey.length < 10) return `${apiKey.slice(0, 2)}••••••`;
  return `${apiKey.slice(0, 4)}••••••••${apiKey.slice(-4)}`;
}

export function computeKeyFingerprint(apiKey: string): string {
  if (!apiKey) return '';
  return crypto.createHash('sha256').update(apiKey.trim()).digest('hex').slice(0, 16);
}
