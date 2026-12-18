import { and, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { userProviderConnections } from './schema.ts';
import {
  computeKeyFingerprint,
  decryptSecret,
  encryptSecret,
  maskApiKey,
  needsKeyRotation,
} from '../server/encryption.ts';
import type { ProviderId } from '../server/provider-registry.ts';

export type { ProviderId };

export interface ProviderConnectionRecord {
  provider: ProviderId;
  maskedKey: string;
  connectionStatus: 'connected' | 'attention';
  encryptionKeyVersion: string;
  lastValidatedAt: string | null;
  lastUsedAt: string | null;
  updatedAt: string;
}

export async function listProviderConnections(userId: number): Promise<ProviderConnectionRecord[]> {
  const rows = await db
    .select()
    .from(userProviderConnections)
    .where(eq(userProviderConnections.userId, userId));

  return rows.map((row) => ({
    provider: row.provider as ProviderId,
    maskedKey: row.maskedKey,
    connectionStatus: (row.connectionStatus === 'attention' ? 'attention' : 'connected'),
    encryptionKeyVersion: row.encryptionKeyVersion,
    lastValidatedAt: row.lastValidatedAt?.toISOString() ?? null,
    lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function saveProviderConnection(userId: number, provider: ProviderId, apiKey: string) {
  const now = new Date();
  const trimmed = apiKey.trim();
  const encrypted = await encryptSecret(trimmed, `provider-credential:${userId}:${provider}`);
  const values = {
    encryptedApiKey: encrypted.ciphertext,
    encryptionKeyVersion: encrypted.keyVersion,
    keyFingerprint: computeKeyFingerprint(trimmed),
    maskedKey: maskApiKey(trimmed),
    connectionStatus: 'connected',
    lastValidatedAt: now,
    updatedAt: now,
  };
  await db
    .insert(userProviderConnections)
    .values({ userId, provider, ...values })
    .onConflictDoUpdate({
      target: [userProviderConnections.userId, userProviderConnections.provider],
      set: values,
    });
  return {
    provider,
    maskedKey: values.maskedKey,
    connectionStatus: 'connected' as const,
    encryptionKeyVersion: values.encryptionKeyVersion,
    lastValidatedAt: now.toISOString(),
    lastUsedAt: null,
  };
}

export async function getProviderKeyRecord(
  userId: number,
  provider: ProviderId,
): Promise<{
  apiKey: string;
  connectionStatus: 'connected' | 'attention';
  encryptionKeyVersion: string;
} | null> {
  const rows = await db
    .select({
      encryptedApiKey: userProviderConnections.encryptedApiKey,
      encryptionKeyVersion: userProviderConnections.encryptionKeyVersion,
      connectionStatus: userProviderConnections.connectionStatus,
    })
    .from(userProviderConnections)
    .where(
      and(
        eq(userProviderConnections.userId, userId),
        eq(userProviderConnections.provider, provider),
      ),
    )
    .limit(1);

  if (rows.length === 0) return null;

  const context = `provider-credential:${userId}:${provider}`;
  const plain = await decryptSecret(
    rows[0].encryptedApiKey,
    context,
    rows[0].encryptionKeyVersion,
  );

  let activeVersion = rows[0].encryptionKeyVersion;
  if (needsKeyRotation(rows[0].encryptedApiKey, rows[0].encryptionKeyVersion)) {
    try {
      const reencrypted = await encryptSecret(plain, context);
      await db
        .update(userProviderConnections)
        .set({
          encryptedApiKey: reencrypted.ciphertext,
          encryptionKeyVersion: reencrypted.keyVersion,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(userProviderConnections.userId, userId),
            eq(userProviderConnections.provider, provider),
          ),
        );
      activeVersion = reencrypted.keyVersion;
    } catch {
      // Non-fatal: still return valid decrypted secret
    }
  }

  return {
    apiKey: plain,
    connectionStatus: rows[0].connectionStatus === 'attention' ? 'attention' : 'connected',
    encryptionKeyVersion: activeVersion,
  };
}

export async function getProviderKey(userId: number, provider: ProviderId): Promise<string | null> {
  const record = await getProviderKeyRecord(userId, provider);
  return record?.apiKey ?? null;
}

export async function hasProviderConnection(userId: number, provider: ProviderId): Promise<boolean> {
  const rows = await db
    .select({ id: userProviderConnections.id })
    .from(userProviderConnections)
    .where(
      and(
        eq(userProviderConnections.userId, userId),
        eq(userProviderConnections.provider, provider),
      ),
    )
    .limit(1);
  return rows.length > 0;
}

export async function deleteProviderConnection(userId: number, provider: ProviderId) {
  await db
    .delete(userProviderConnections)
    .where(
      and(
        eq(userProviderConnections.userId, userId),
        eq(userProviderConnections.provider, provider),
      ),
    );
}

export async function recordProviderValidation(userId: number, provider: ProviderId, valid: boolean) {
  const now = new Date();
  await db
    .update(userProviderConnections)
    .set({
      connectionStatus: valid ? 'connected' : 'attention',
      lastValidatedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(userProviderConnections.userId, userId),
        eq(userProviderConnections.provider, provider),
      ),
    );
}

export async function touchProviderLastUsed(userId: number, provider: ProviderId) {
  const now = new Date();
  await db
    .update(userProviderConnections)
    .set({
      connectionStatus: 'connected',
      lastUsedAt: now,
      updatedAt: now,
    })
    .where(
      and(
        eq(userProviderConnections.userId, userId),
        eq(userProviderConnections.provider, provider),
      ),
    );
}
