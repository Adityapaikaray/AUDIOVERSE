import { and, desc, eq, gte } from 'drizzle-orm';
import { db } from './index.ts';
import { byokUsageEvents } from './schema.ts';
import type { ProviderCapabilityId, ProviderId } from '../server/provider-registry.ts';

export interface ByokUsageLogInput {
  userId: number;
  provider: ProviderId;
  model: string;
  capability: ProviderCapabilityId | string;
  status: 'success' | 'error';
  errorCode?: string;
  characterCount?: number;
  durationSec?: number;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  language?: string;
  metadata?: Record<string, unknown>;
}

export async function recordByokUsageEvent(input: ByokUsageLogInput): Promise<void> {
  try {
    await db.insert(byokUsageEvents).values({
      userId: input.userId,
      provider: input.provider,
      model: input.model || '',
      capability: input.capability,
      status: input.status,
      errorCode: input.errorCode || '',
      characterCount: Math.max(0, Math.round(input.characterCount ?? 0)),
      durationSec: Math.max(0, Number(input.durationSec ?? 0)),
      inputTokens: Math.max(0, Math.round(input.inputTokens ?? 0)),
      outputTokens: Math.max(0, Math.round(input.outputTokens ?? 0)),
      totalTokens: Math.max(0, Math.round(input.totalTokens ?? 0)),
      language: input.language || '',
      metadataJson: JSON.stringify(input.metadata ?? {}),
    });
  } catch {
    // Usage telemetry writes must never crash generation requests
  }
}

export type UsageTimeframe = '7d' | '30d' | '90d' | '12m';

function getDaysForTimeframe(timeframe: UsageTimeframe): number {
  switch (timeframe) {
    case '7d':
      return 7;
    case '30d':
      return 30;
    case '90d':
      return 90;
    case '12m':
      return 365;
  }
}

export async function getByokUsageSummary(
  userId: number,
  options?: {
    timeframe?: UsageTimeframe;
    provider?: ProviderId | 'all';
    capability?: ProviderCapabilityId | 'all';
  },
) {
  const timeframe: UsageTimeframe = options?.timeframe ?? '30d';
  const days = getDaysForTimeframe(timeframe);
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  const conditions = [
    eq(byokUsageEvents.userId, userId),
    gte(byokUsageEvents.createdAt, since),
  ];
  if (options?.provider && options.provider !== 'all') {
    conditions.push(eq(byokUsageEvents.provider, options.provider));
  }
  if (options?.capability && options.capability !== 'all') {
    conditions.push(eq(byokUsageEvents.capability, options.capability));
  }

  const rows = await db
    .select()
    .from(byokUsageEvents)
    .where(and(...conditions))
    .orderBy(desc(byokUsageEvents.createdAt))
    .limit(500);

  let totalRequests = 0;
  let successRequests = 0;
  let errorRequests = 0;
  let totalCharacters = 0;
  let totalDurationSec = 0;
  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalTokens = 0;

  const byProviderMap = new Map<
    string,
    {
      provider: string;
      requests: number;
      successes: number;
      errors: number;
      characters: number;
      durationSec: number;
      totalTokens: number;
    }
  >();

  const byCapabilityMap = new Map<
    string,
    {
      capability: string;
      requests: number;
      successes: number;
      errors: number;
      characters: number;
      durationSec: number;
      totalTokens: number;
    }
  >();

  const dailyMap = new Map<
    string,
    {
      date: string;
      requests: number;
      successes: number;
      errors: number;
      characters: number;
    }
  >();

  for (const row of rows) {
    totalRequests += 1;
    if (row.status === 'success') successRequests += 1;
    else errorRequests += 1;

    totalCharacters += row.characterCount;
    totalDurationSec += row.durationSec;
    totalInputTokens += row.inputTokens;
    totalOutputTokens += row.outputTokens;
    totalTokens += row.totalTokens;

    const pEntry = byProviderMap.get(row.provider) ?? {
      provider: row.provider,
      requests: 0,
      successes: 0,
      errors: 0,
      characters: 0,
      durationSec: 0,
      totalTokens: 0,
    };
    pEntry.requests += 1;
    if (row.status === 'success') pEntry.successes += 1;
    else pEntry.errors += 1;
    pEntry.characters += row.characterCount;
    pEntry.durationSec = Math.round((pEntry.durationSec + row.durationSec) * 10) / 10;
    pEntry.totalTokens += row.totalTokens;
    byProviderMap.set(row.provider, pEntry);

    const cEntry = byCapabilityMap.get(row.capability) ?? {
      capability: row.capability,
      requests: 0,
      successes: 0,
      errors: 0,
      characters: 0,
      durationSec: 0,
      totalTokens: 0,
    };
    cEntry.requests += 1;
    if (row.status === 'success') cEntry.successes += 1;
    else cEntry.errors += 1;
    cEntry.characters += row.characterCount;
    cEntry.durationSec = Math.round((cEntry.durationSec + row.durationSec) * 10) / 10;
    cEntry.totalTokens += row.totalTokens;
    byCapabilityMap.set(row.capability, cEntry);

    const dayKey = row.createdAt.toISOString().slice(0, 10);
    const dEntry = dailyMap.get(dayKey) ?? {
      date: dayKey,
      requests: 0,
      successes: 0,
      errors: 0,
      characters: 0,
    };
    dEntry.requests += 1;
    if (row.status === 'success') dEntry.successes += 1;
    else dEntry.errors += 1;
    dEntry.characters += row.characterCount;
    dailyMap.set(dayKey, dEntry);
  }

  return {
    timeframe,
    totals: {
      totalRequests,
      successRequests,
      errorRequests,
      successRate: totalRequests > 0 ? Math.round((successRequests / totalRequests) * 100) : 0,
      totalCharacters,
      totalDurationSec: Math.round(totalDurationSec * 10) / 10,
      totalInputTokens,
      totalOutputTokens,
      totalTokens,
    },
    byProvider: Array.from(byProviderMap.values()).sort((a, b) => b.requests - a.requests),
    byCapability: Array.from(byCapabilityMap.values()).sort((a, b) => b.requests - a.requests),
    daily: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    recentEvents: rows.slice(0, 40).map((row) => ({
      id: row.id,
      provider: row.provider,
      model: row.model,
      capability: row.capability,
      status: row.status,
      errorCode: row.errorCode,
      characterCount: row.characterCount,
      durationSec: row.durationSec,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      totalTokens: row.totalTokens,
      language: row.language,
      createdAt: row.createdAt.toISOString(),
    })),
  };
}
