import crypto from 'node:crypto';
import { adminApp } from '../lib/firebase-admin.ts';

const ENVELOPE_VERSION = 2;

export type CredentialStorageErrorCode =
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

interface EnvelopeCiphertext {
  version: 2;
  keyVersion: string;
  wrappedDataKey: string;
  iv: string;
  tag: string;
  ciphertext: string;
}

function getKmsConfig(): KmsConfig {
  const projectId = process.env.GOOGLE_CLOUD_PROJECT || adminApp.options.projectId;
  const location = process.env.KMS_LOCATION;
  const keyRing = process.env.KMS_KEY_RING;
  const keyName = process.env.KMS_KEY_NAME;
  if (!projectId || !location || !keyRing || !keyName) {
    throw new CredentialStorageError('KMS_CONFIG_MISSING');
  }
  const segment = /^[A-Za-z0-9._-]+$/;
  if (![projectId, location, keyRing, keyName].every((part) => segment.test(part))) {
    throw new CredentialStorageError('KMS_CONFIG_MISSING');
  }
  return {
    projectId,
    keyName: `projects/${projectId}/locations/${location}/keyRings/${keyRing}/cryptoKeys/${keyName}`,
  };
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
  } catch (authError) {
    console.error('KMS identity token resolution error:', authError);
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
        'X-Goog-Api-Client': `audioverse-credential-store/${ENVELOPE_VERSION}`,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(12_000),
    });
  } catch (fetchError) {
    console.error('KMS network fetch error:', fetchError);
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }

  if (response.status === 403) {
    const errorBody = await response.text().catch(() => '');
    console.error('KMS 403 Forbidden details (check IAM roles/cloudkms.cryptoKeyEncrypterDecrypter):', errorBody);
    throw new CredentialStorageError('KMS_PERMISSION_DENIED');
  }
  if (response.status === 404) {
    const errorBody = await response.text().catch(() => '');
    console.error('KMS 404 Not Found details (check keyRing and cryptoKey exist):', errorBody);
    throw new CredentialStorageError('KMS_KEY_NOT_FOUND');
  }
  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    console.error(`KMS request failed with status ${response.status}:`, errorBody);
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }
}

function legacyKeyHash() {
  // Read-only compatibility for credentials written by the previous AES-GCM
  // format. All new writes use Cloud KMS envelope encryption.
  const legacySeed = process.env.ENCRYPTION_MASTER_KEY;
  if (!legacySeed || legacySeed.length < 32) {
    throw new CredentialStorageError('LEGACY_KEY_UNAVAILABLE');
  }
  return crypto.createHash('sha256').update(legacySeed).digest();
}

function decryptLegacy(cipherText: string): string {
  const [ivHex, tagHex, contentHex] = cipherText.split(':');
  if (!ivHex || !tagHex || !contentHex) throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  const key = legacyKeyHash();
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(contentHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }
}

export async function encryptSecret(plainText: string, context: string): Promise<{ ciphertext: string; keyVersion: string }> {
  if (!plainText) return { ciphertext: '', keyVersion: '' };
  const { keyName } = getKmsConfig();
  const dataKey = crypto.randomBytes(32);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', dataKey, iv);
  cipher.setAAD(Buffer.from(context, 'utf8'));
  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const wrapped = await kmsRequest<{ name?: string; ciphertext?: string }>(`${keyName}:encrypt`, 'POST', {
    plaintext: dataKey.toString('base64'),
  });
  const keyVersion = wrapped.name;
  if (!wrapped.ciphertext || !keyVersion || !keyVersion.startsWith(`${keyName}/cryptoKeyVersions/`)) {
    throw new CredentialStorageError('KMS_UNAVAILABLE');
  }

  const envelope: EnvelopeCiphertext = {
    version: ENVELOPE_VERSION,
    keyVersion,
    wrappedDataKey: wrapped.ciphertext,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: encrypted.toString('base64'),
  };
  return { ciphertext: JSON.stringify(envelope), keyVersion };
}

export async function decryptSecret(cipherText: string, context: string, storedKeyVersion?: string): Promise<string> {
  if (!cipherText) return '';
  let parsed: Partial<EnvelopeCiphertext> | null = null;
  try { parsed = JSON.parse(cipherText) as Partial<EnvelopeCiphertext>; } catch { /* legacy AES-GCM below */ }
  if (!parsed || parsed.version !== ENVELOPE_VERSION) return decryptLegacy(cipherText);

  const { keyName } = getKmsConfig();
  const keyVersion = storedKeyVersion || parsed.keyVersion;
  if (
    !keyVersion ||
    !keyVersion.startsWith(`${keyName}/cryptoKeyVersions/`) ||
    !parsed.wrappedDataKey || !parsed.iv || !parsed.tag || !parsed.ciphertext
  ) throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');

  const unwrapped = await kmsRequest<{ plaintext?: string }>(`${keyVersion}:decrypt`, 'POST', {
    ciphertext: parsed.wrappedDataKey,
  });
  if (!unwrapped.plaintext) throw new CredentialStorageError('KMS_UNAVAILABLE');
  try {
    const decipher = crypto.createDecipheriv('aes-256-gcm', Buffer.from(unwrapped.plaintext, 'base64'), Buffer.from(parsed.iv, 'base64'));
    decipher.setAAD(Buffer.from(context, 'utf8'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
    return Buffer.concat([
      decipher.update(Buffer.from(parsed.ciphertext, 'base64')),
      decipher.final(),
    ]).toString('utf8');
  } catch {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }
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
