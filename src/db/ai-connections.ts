import { and, eq, desc } from 'drizzle-orm';
import { db } from './index.ts';
import { userAiConnections, conversionEvents } from './schema.ts';
import { CredentialStorageError, decryptSecret, encryptSecret, maskApiKey, computeKeyFingerprint } from '../server/encryption.ts';
import { recordConversionEvent } from './repository.ts';

export async function getUserAiConnection(userId: number) {
  const rows = await db
    .select()
    .from(userAiConnections)
    .where(eq(userAiConnections.userId, userId))
    .limit(1);

  if (rows.length === 0) {
    return {
      connectionType: 'managed' as const,
      provider: 'gemini',
      credentialStatus: 'active' as const,
      googleAccountEmail: '',
      googleProjectId: '',
      maskedKey: '',
      keyFingerprint: '',
      connectedAt: new Date().toISOString(),
      lastValidatedAt: null,
    };
  }

  const conn = rows[0];
  let maskedKey = '';
  if (conn.connectionType === 'gemini_api_key') {
    if (!conn.encryptedCredentials) {
      throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
    }
    const plain = await decryptSecret(conn.encryptedCredentials, `legacy-user-ai:${userId}`, conn.encryptionKeyVersion);
    maskedKey = maskApiKey(plain);
  }

  return {
    connectionType: conn.connectionType as 'managed' | 'google_oauth' | 'gemini_api_key',
    provider: conn.provider,
    credentialStatus: conn.credentialStatus as 'active' | 'invalid' | 'expired',
    googleAccountEmail: conn.googleAccountEmail,
    googleProjectId: conn.googleProjectId,
    maskedKey,
    keyFingerprint: conn.keyFingerprint,
    connectedAt: conn.connectedAt.toISOString(),
    lastValidatedAt: conn.lastValidatedAt?.toISOString() ?? null,
  };
}

export async function hasUserGeminiApiKeyConnection(userId: number): Promise<boolean> {
  const rows = await db
    .select({ connectionType: userAiConnections.connectionType })
    .from(userAiConnections)
    .where(eq(userAiConnections.userId, userId))
    .limit(1);
  return rows[0]?.connectionType === 'gemini_api_key';
}

export async function saveUserApiKeyConnection(userId: number, apiKey: string) {
  const trimmed = apiKey.trim();
  const encrypted = await encryptSecret(trimmed, `legacy-user-ai:${userId}`);
  const fingerprint = computeKeyFingerprint(trimmed);
  const now = new Date();

  const existing = await db
    .select({ id: userAiConnections.id })
    .from(userAiConnections)
    .where(eq(userAiConnections.userId, userId))
    .limit(1);

  if (existing.length > 0) {
    await db
      .update(userAiConnections)
      .set({
        connectionType: 'gemini_api_key',
        encryptedCredentials: encrypted.ciphertext,
        encryptionKeyVersion: encrypted.keyVersion,
        keyFingerprint: fingerprint,
        credentialStatus: 'active',
        lastValidatedAt: now,
        updatedAt: now,
      })
      .where(eq(userAiConnections.userId, userId));
  } else {
    await db.insert(userAiConnections).values({
      userId,
      connectionType: 'gemini_api_key',
      encryptedCredentials: encrypted.ciphertext,
      encryptionKeyVersion: encrypted.keyVersion,
      keyFingerprint: fingerprint,
      credentialStatus: 'active',
      connectedAt: now,
      lastValidatedAt: now,
      updatedAt: now,
    });
  }

  await recordConversionEvent({
    userId,
    eventType: 'seo_landing_cta',
    toolId: 'byok_api_key_connected',
    sourcePath: '/account/settings',
    metadata: { fingerprint },
  });

  return { maskedKey: maskApiKey(trimmed), lastValidatedAt: now.toISOString() };
}

export async function removeUserAiConnection(userId: number) {
  await db
    .update(userAiConnections)
    .set({
      connectionType: 'managed',
      encryptedCredentials: '',
      keyFingerprint: '',
      googleAccountEmail: '',
      googleProjectId: '',
      credentialStatus: 'active',
      updatedAt: new Date(),
    })
    .where(eq(userAiConnections.userId, userId));

  return { connectionType: 'managed' as const };
}

export async function getDecryptedApiKeyForUser(userId: number): Promise<string | null> {
  const rows = await db
    .select()
    .from(userAiConnections)
    .where(and(eq(userAiConnections.userId, userId), eq(userAiConnections.connectionType, 'gemini_api_key')))
    .limit(1);

  if (rows.length === 0) {
    return null;
  }

  if (!rows[0].encryptedCredentials) {
    throw new CredentialStorageError('CREDENTIAL_CIPHERTEXT_INVALID');
  }

  return decryptSecret(rows[0].encryptedCredentials, `legacy-user-ai:${userId}`, rows[0].encryptionKeyVersion);
}
