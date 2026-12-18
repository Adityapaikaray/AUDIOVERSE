import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { userProviderConnections } from './schema.ts';
import { computeKeyFingerprint, decryptSecret, encryptSecret, maskApiKey } from '../server/encryption.ts';

export type ProviderId = 'openai' | 'gemini' | 'elevenlabs';

export async function listProviderConnections(userId: number) {
  const rows = await db.select().from(userProviderConnections)
    .where(eq(userProviderConnections.userId, userId));
  return rows.map(({ provider, maskedKey, connectionStatus, lastValidatedAt, updatedAt }) => ({
    provider, maskedKey, connectionStatus,
    lastValidatedAt: lastValidatedAt?.toISOString() ?? null,
    updatedAt: updatedAt.toISOString(),
  }));
}

export async function saveProviderConnection(userId: number, provider: ProviderId, apiKey: string) {
  const now = new Date();
  const encrypted = await encryptSecret(apiKey, `provider-credential:${userId}:${provider}`);
  const values = {
    encryptedApiKey: encrypted.ciphertext,
    encryptionKeyVersion: encrypted.keyVersion,
    keyFingerprint: computeKeyFingerprint(apiKey),
    maskedKey: maskApiKey(apiKey),
    connectionStatus: 'connected',
    lastValidatedAt: now,
    updatedAt: now,
  };
  await db.insert(userProviderConnections).values({ userId, provider, ...values })
    .onConflictDoUpdate({ target: [userProviderConnections.userId, userProviderConnections.provider], set: values });
  return { provider, maskedKey: values.maskedKey, connectionStatus: 'connected', lastValidatedAt: now.toISOString() };
}

export async function getProviderKey(userId: number, provider: ProviderId) {
  const rows = await db.select({
    encryptedApiKey: userProviderConnections.encryptedApiKey,
    encryptionKeyVersion: userProviderConnections.encryptionKeyVersion,
  })
    .from(userProviderConnections).where(and(
      eq(userProviderConnections.userId, userId), eq(userProviderConnections.provider, provider),
    )).limit(1);
  return rows[0]
    ? decryptSecret(rows[0].encryptedApiKey, `provider-credential:${userId}:${provider}`, rows[0].encryptionKeyVersion)
    : null;
}

export async function hasProviderConnection(userId: number, provider: ProviderId): Promise<boolean> {
  const rows = await db.select({ id: userProviderConnections.id })
    .from(userProviderConnections).where(and(
      eq(userProviderConnections.userId, userId), eq(userProviderConnections.provider, provider),
    )).limit(1);
  return rows.length > 0;
}

export async function deleteProviderConnection(userId: number, provider: ProviderId) {
  await db.delete(userProviderConnections).where(and(
    eq(userProviderConnections.userId, userId), eq(userProviderConnections.provider, provider),
  ));
}

export async function recordProviderValidation(userId: number, provider: ProviderId, valid: boolean) {
  const now = new Date();
  await db.update(userProviderConnections).set({
    connectionStatus: valid ? 'connected' : 'attention',
    lastValidatedAt: now,
    updatedAt: now,
  }).where(and(eq(userProviderConnections.userId, userId), eq(userProviderConnections.provider, provider)));
}
