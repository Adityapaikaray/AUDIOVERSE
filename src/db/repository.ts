import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  conversionEvents,
  creditTransactions,
  customVoices,
  favoriteVoices,
  generations,
  projects,
  users,
} from './schema.ts';
import {
  CREDIT_USAGE_CATEGORIES,
  type CreditAnalyticsPayload,
  type CreditAnalyticsPoint,
  type CreditAnalyticsRange,
  type CreditUsageCategory,
  type PlanTier,
} from '../types/studio.ts';

const ADMIN_EMAIL = 'adityapaikaray31@gmail.com';
const STARTER_CREDITS = 10000;

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  photoUrl?: string;
  sourcePath?: string;
}) {
  try {
    const normalizedEmail = params.email.trim().toLowerCase();
    const isDefaultAdmin = normalizedEmail === ADMIN_EMAIL;

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, params.uid))
      .limit(1);

    if (existing.length > 0) {
      const updated = await db
        .update(users)
        .set({
          email: params.email,
          displayName: params.displayName || existing[0].displayName,
          photoUrl: params.photoUrl ?? existing[0].photoUrl,
          role: isDefaultAdmin ? 'admin' : existing[0].role,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated[0];
    }

    return await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(users)
        .values({
          uid: params.uid,
          email: params.email,
          displayName: params.displayName || params.email.split('@')[0] || 'Creator',
          photoUrl: params.photoUrl || '',
          planTier: 'FREE',
          creditsBalance: STARTER_CREDITS,
          role: isDefaultAdmin ? 'admin' : 'user',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: params.email,
            updatedAt: new Date(),
          },
        })
        .returning();

      const createdUser = inserted[0];
      await tx.insert(creditTransactions).values({
        userId: createdUser.id,
        amount: STARTER_CREDITS,
        reason: 'Welcome Bonus – 10,000 Credits',
        balanceAfter: createdUser.creditsBalance,
      });

      await tx.insert(conversionEvents).values({
        userId: createdUser.id,
        eventType: 'user_registered',
        toolId: 'firebase_google_auth',
        language: 'en-IN',
        creditsUsed: 0,
        sourcePath: params.sourcePath || '/',
        metadataJson: JSON.stringify({ planTier: createdUser.planTier }),
      });

      return createdUser;
    });
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
  }
}

export async function deductCreditsAtomically(
  userId: number,
  cost: number,
  reason: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const updated = await tx
        .update(users)
        .set({
          creditsBalance: sql`${users.creditsBalance} - ${cost}`,
          updatedAt: new Date(),
        })
        .where(and(eq(users.id, userId), gte(users.creditsBalance, cost)))
        .returning();

      if (updated.length === 0) {
        return null;
      }

      await tx.insert(creditTransactions).values({
        userId,
        amount: -cost,
        reason,
        balanceAfter: updated[0].creditsBalance,
      });

      return updated[0];
    });
  } catch (error) {
    console.error('Credit deduction failed:', error);
    throw new Error('Failed to process credit balance.', { cause: error });
  }
}

export async function refundCreditsAtomically(
  userId: number,
  amount: number,
  reason: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const updated = await tx
        .update(users)
        .set({
          creditsBalance: sql`${users.creditsBalance} + ${amount}`,
          updatedAt: new Date(),
        })
        .where(eq(users.id, userId))
        .returning();

      if (updated.length > 0) {
        await tx.insert(creditTransactions).values({
          userId,
          amount,
          reason,
          balanceAfter: updated[0].creditsBalance,
        });
      }
      return updated[0] ?? null;
    });
  } catch (error) {
    console.error('Credit refund failed:', error);
    throw new Error('Failed to refund credits.', { cause: error });
  }
}

export async function createGenerationRecord(params: {
  userId: number;
  projectId: number | null;
  type: 'tts' | 'sfx' | 'mix';
  title: string;
  prompt: string;
  voiceName?: string;
  language?: string;
  style?: string;
  category?: string;
  format?: string;
  durationSec: number;
  creditsUsed: number;
  audioBase64: string;
  metadataJson?: string;
}) {
  try {
    if (params.projectId !== null) {
      const ownedProject = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)))
        .limit(1);
      if (ownedProject.length === 0) {
        params.projectId = null;
      }
    }

    const inserted = await db
      .insert(generations)
      .values({
        userId: params.userId,
        projectId: params.projectId,
        type: params.type,
        title: params.title,
        prompt: params.prompt,
        voiceName: params.voiceName ?? '',
        language: params.language ?? 'en-US',
        style: params.style ?? '',
        category: params.category ?? '',
        format: params.format ?? 'wav',
        durationSec: params.durationSec,
        creditsUsed: params.creditsUsed,
        audioBase64: params.audioBase64,
        metadataJson: params.metadataJson ?? '{}',
      })
      .returning();

    return inserted[0];
  } catch (error) {
    console.error('Create generation failed:', error);
    throw new Error('Failed to save generated audio.', { cause: error });
  }
}

export async function getGenerationsForUser(userId: number, limit = 50) {
  try {
    return await db
      .select()
      .from(generations)
      .where(eq(generations.userId, userId))
      .orderBy(desc(generations.createdAt))
      .limit(limit);
  } catch (error) {
    console.error('Fetch generations failed:', error);
    throw new Error('Failed to fetch generation history.', { cause: error });
  }
}

export async function deleteGenerationForUser(userId: number, generationId: number) {
  try {
    const deleted = await db
      .delete(generations)
      .where(and(eq(generations.id, generationId), eq(generations.userId, userId)))
      .returning({ id: generations.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Delete generation failed:', error);
    throw new Error('Failed to delete generation.', { cause: error });
  }
}

export async function assignGenerationProject(
  userId: number,
  generationId: number,
  projectId: number | null,
) {
  try {
    if (projectId !== null) {
      const owned = await db
        .select({ id: projects.id })
        .from(projects)
        .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
        .limit(1);
      if (owned.length === 0) {
        return null;
      }
    }

    const updated = await db
      .update(generations)
      .set({ projectId })
      .where(and(eq(generations.id, generationId), eq(generations.userId, userId)))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    console.error('Assign generation project failed:', error);
    throw new Error('Failed to update generation project.', { cause: error });
  }
}

export async function getProjectsForUser(userId: number) {
  try {
    const rows = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.updatedAt));

    const genCounts = await db
      .select({
        projectId: generations.projectId,
        count: sql<number>`count(*)::int`,
      })
      .from(generations)
      .where(eq(generations.userId, userId))
      .groupBy(generations.projectId);

    const countMap = new Map<number, number>();
    for (const row of genCounts) {
      if (row.projectId !== null) {
        countMap.set(row.projectId, Number(row.count));
      }
    }

    return rows.map((p) => ({
      ...p,
      clipCount: countMap.get(p.id) ?? 0,
    }));
  } catch (error) {
    console.error('Fetch projects failed:', error);
    throw new Error('Failed to fetch projects.', { cause: error });
  }
}

export async function createProjectForUser(params: {
  userId: number;
  title: string;
  description: string;
  category: string;
}) {
  try {
    const inserted = await db
      .insert(projects)
      .values({
        userId: params.userId,
        title: params.title,
        description: params.description,
        category: params.category,
      })
      .returning();
    return { ...inserted[0], clipCount: 0 };
  } catch (error) {
    console.error('Create project failed:', error);
    throw new Error('Failed to create project.', { cause: error });
  }
}

export async function deleteProjectForUser(userId: number, projectId: number) {
  try {
    const deleted = await db
      .delete(projects)
      .where(and(eq(projects.id, projectId), eq(projects.userId, userId)))
      .returning({ id: projects.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Delete project failed:', error);
    throw new Error('Failed to delete project.', { cause: error });
  }
}

export async function getFavoriteVoiceIds(userId: number): Promise<string[]> {
  try {
    const rows = await db
      .select({ voiceId: favoriteVoices.voiceId })
      .from(favoriteVoices)
      .where(eq(favoriteVoices.userId, userId));
    return rows.map((r) => r.voiceId);
  } catch (error) {
    console.error('Fetch favorite voices failed:', error);
    throw new Error('Failed to fetch favorite voices.', { cause: error });
  }
}

export async function toggleFavoriteVoice(userId: number, voiceId: string) {
  try {
    const existing = await db
      .select()
      .from(favoriteVoices)
      .where(and(eq(favoriteVoices.userId, userId), eq(favoriteVoices.voiceId, voiceId)))
      .limit(1);

    if (existing.length > 0) {
      await db
        .delete(favoriteVoices)
        .where(and(eq(favoriteVoices.userId, userId), eq(favoriteVoices.voiceId, voiceId)));
      return { favorited: false };
    }

    await db.insert(favoriteVoices).values({ userId, voiceId });
    return { favorited: true };
  } catch (error) {
    console.error('Toggle favorite voice failed:', error);
    throw new Error('Failed to update favorite voice.', { cause: error });
  }
}

export async function getCustomVoicesForUser(userId: number) {
  try {
    return await db
      .select()
      .from(customVoices)
      .where(eq(customVoices.userId, userId))
      .orderBy(desc(customVoices.createdAt));
  } catch (error) {
    console.error('Fetch custom voices failed:', error);
    throw new Error('Failed to fetch custom voices.', { cause: error });
  }
}

export async function createCustomVoiceForUser(params: {
  userId: number;
  name: string;
  baseVoice: string;
  language: string;
  stylePrompt: string;
  description: string;
}) {
  try {
    const inserted = await db
      .insert(customVoices)
      .values(params)
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Create custom voice failed:', error);
    throw new Error('Failed to save voice persona.', { cause: error });
  }
}

export async function deleteCustomVoiceForUser(userId: number, voiceId: number) {
  try {
    const deleted = await db
      .delete(customVoices)
      .where(and(eq(customVoices.id, voiceId), eq(customVoices.userId, userId)))
      .returning({ id: customVoices.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Delete custom voice failed:', error);
    throw new Error('Failed to delete voice persona.', { cause: error });
  }
}

export async function getDashboardData(user: typeof users.$inferSelect) {
  try {
    const [allProjects, allGenerations, favIds, customList, txRows] = await Promise.all([
      getProjectsForUser(user.id),
      getGenerationsForUser(user.id, 40),
      getFavoriteVoiceIds(user.id),
      getCustomVoicesForUser(user.id),
      db
        .select()
        .from(creditTransactions)
        .where(eq(creditTransactions.userId, user.id))
        .orderBy(desc(creditTransactions.createdAt))
        .limit(20),
    ]);

    const now = new Date();
    const dailyMap = new Map<string, { date: string; label: string; tts: number; sfx: number; mix: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString('en-US', { weekday: 'short' });
      dailyMap.set(iso, { date: iso, label, tts: 0, sfx: 0, mix: 0 });
    }

    let totalSeconds = 0;
    let creditsUsedLast7Days = 0;
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    for (const g of allGenerations) {
      totalSeconds += Number(g.durationSec || 0);
      const created = new Date(g.createdAt);
      if (created >= sevenDaysAgo) {
        creditsUsedLast7Days += g.creditsUsed;
      }
      const key = created.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        if (g.type === 'tts') bucket.tts += 1;
        else if (g.type === 'sfx') bucket.sfx += 1;
        else bucket.mix += 1;
      }
    }

    return {
      user,
      stats: {
        totalGenerated: allGenerations.length,
        totalSeconds: Math.round(totalSeconds * 10) / 10,
        totalProjects: allProjects.length,
        favoriteVoicesCount: favIds.length,
        creditsUsedLast7Days,
        dailyCounts: Array.from(dailyMap.values()),
      },
      recentProjects: allProjects,
      recentGenerations: allGenerations,
      favoriteVoiceIds: favIds,
      customVoices: customList,
      transactions: txRows,
    };
  } catch (error) {
    console.error('Fetch dashboard data failed:', error);
    throw new Error('Failed to load studio dashboard.', { cause: error });
  }
}

export async function recordConversionEvent(params: {
  userId?: number | null;
  eventType: 'user_registered' | 'generation_success' | 'seo_landing_cta';
  toolId?: string;
  language?: string;
  creditsUsed?: number;
  sourcePath?: string;
  metadata?: Record<string, unknown>;
}) {
  try {
    const cleanPath = (params.sourcePath || '/').slice(0, 240);
    const inserted = await db
      .insert(conversionEvents)
      .values({
        userId: params.userId ?? null,
        eventType: params.eventType,
        toolId: (params.toolId || 'studio').slice(0, 80),
        language: (params.language || 'en-IN').slice(0, 24),
        creditsUsed: Math.max(0, Math.round(Number(params.creditsUsed) || 0)),
        sourcePath: cleanPath,
        metadataJson: JSON.stringify(params.metadata ?? {}).slice(0, 2000),
      })
      .returning();
    return inserted[0];
  } catch (error) {
    console.error('Conversion event insert failed:', error);
    return null;
  }
}

export async function getConversionAnalyticsSummary() {
  try {
    const [countsByType, topSourceRows, languageRows, recentRows] = await Promise.all([
      db
        .select({
          eventType: conversionEvents.eventType,
          count: sql<number>`count(*)::int`,
        })
        .from(conversionEvents)
        .groupBy(conversionEvents.eventType),
      db
        .select({
          sourcePath: conversionEvents.sourcePath,
          count: sql<number>`count(*)::int`,
        })
        .from(conversionEvents)
        .groupBy(conversionEvents.sourcePath)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      db
        .select({
          language: conversionEvents.language,
          count: sql<number>`count(*)::int`,
        })
        .from(conversionEvents)
        .where(eq(conversionEvents.eventType, 'generation_success'))
        .groupBy(conversionEvents.language)
        .orderBy(desc(sql`count(*)`))
        .limit(8),
      db
        .select({
          id: conversionEvents.id,
          eventType: conversionEvents.eventType,
          toolId: conversionEvents.toolId,
          language: conversionEvents.language,
          creditsUsed: conversionEvents.creditsUsed,
          sourcePath: conversionEvents.sourcePath,
          createdAt: conversionEvents.createdAt,
        })
        .from(conversionEvents)
        .orderBy(desc(conversionEvents.createdAt))
        .limit(20),
    ]);

    let registrations = 0;
    let generationsCount = 0;
    let landingCtas = 0;
    for (const row of countsByType) {
      if (row.eventType === 'user_registered') registrations = Number(row.count);
      else if (row.eventType === 'generation_success') generationsCount = Number(row.count);
      else if (row.eventType === 'seo_landing_cta') landingCtas = Number(row.count);
    }

    return {
      totals: {
        registrations,
        generations: generationsCount,
        landingCtas,
        totalEvents: registrations + generationsCount + landingCtas,
      },
      topSources: topSourceRows.map((r) => ({
        sourcePath: r.sourcePath,
        count: Number(r.count),
      })),
      byLanguage: languageRows.map((r) => ({
        language: r.language,
        count: Number(r.count),
      })),
      recentEvents: recentRows,
    };
  } catch (error) {
    console.error('Conversion analytics summary failed:', error);
    return {
      totals: { registrations: 0, generations: 0, landingCtas: 0, totalEvents: 0 },
      topSources: [],
      byLanguage: [],
      recentEvents: [],
    };
  }
}

export async function getAdminOverview() {
  try {
    const [allUsers, recentGens, totals, conversions] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)).limit(50),
      db
        .select({
          id: generations.id,
          userId: generations.userId,
          type: generations.type,
          title: generations.title,
          creditsUsed: generations.creditsUsed,
          durationSec: generations.durationSec,
          createdAt: generations.createdAt,
        })
        .from(generations)
        .orderBy(desc(generations.createdAt))
        .limit(30),
      db
        .select({
          totalGenerations: sql<number>`count(*)::int`,
          totalCreditsUsed: sql<number>`coalesce(sum(${generations.creditsUsed}), 0)::int`,
        })
        .from(generations),
      getConversionAnalyticsSummary(),
    ]);

    return {
      users: allUsers,
      recentGenerations: recentGens,
      totals: totals[0] ?? { totalGenerations: 0, totalCreditsUsed: 0 },
      conversions,
    };
  } catch (error) {
    console.error('Admin overview failed:', error);
    throw new Error('Failed to fetch admin analytics.', { cause: error });
  }
}

export async function adminAdjustUserCredits(
  targetUserId: number,
  delta: number,
  reason: string,
) {
  try {
    return await db.transaction(async (tx) => {
      const existing = await tx
        .select()
        .from(users)
        .where(eq(users.id, targetUserId))
        .limit(1);

      if (existing.length === 0) return null;

      const nextBalance = Math.max(0, existing[0].creditsBalance + delta);
      const updated = await tx
        .update(users)
        .set({
          creditsBalance: nextBalance,
          updatedAt: new Date(),
        })
        .where(eq(users.id, targetUserId))
        .returning();

      await tx.insert(creditTransactions).values({
        userId: targetUserId,
        amount: delta,
        reason,
        balanceAfter: nextBalance,
      });

      return updated[0];
    });
  } catch (error) {
    console.error('Admin credit adjustment failed:', error);
    throw new Error('Failed to adjust user credits.', { cause: error });
  }
}

const INDIAN_REGIONAL_LANGS = new Set([
  'hi-IN',
  'or-IN',
  'bn-IN',
  'ta-IN',
  'te-IN',
  'kn-IN',
  'ml-IN',
  'mr-IN',
  'gu-IN',
  'pa-IN',
  'as-IN',
  'ur-IN',
  'sa-IN',
]);

function classifyUsageCategory(
  reason: string,
  matchedGen?: { type: string; title: string; language: string; category: string } | null,
): CreditUsageCategory {
  const r = reason.toLowerCase();
  if (r.includes('ai dubbing') || r.includes('dubbing')) return 'AI Dubbing';
  if (r.includes('audio translation') || r.includes('translat') || r.includes('transcription')) {
    return 'Audio Translation';
  }
  if (r.includes('voice cloning') || r.includes('clon')) return 'Voice Cloning';
  if (r.includes('ai music') || r.includes('raga') || r.includes('music')) return 'AI Music';
  if (r.includes('sfx') || r.includes('sound effect')) return 'Sound Effects';
  if (
    r.includes('indian voice studio') ||
    r.includes('odia') ||
    r.includes('hindi') ||
    r.includes('bengali') ||
    r.includes('tamil') ||
    r.includes('telugu') ||
    r.includes('punjabi') ||
    r.includes('marathi') ||
    r.includes('devotional')
  ) {
    return 'Indian Voice Studio';
  }

  if (matchedGen) {
    const title = matchedGen.title.toLowerCase();
    const cat = matchedGen.category.toLowerCase();
    if (title.includes('ai dub')) return 'AI Dubbing';
    if (title.includes('translated audio')) return 'Audio Translation';
    if (matchedGen.type === 'sfx') return 'Sound Effects';
    if (title.includes('music') || cat.includes('music')) return 'AI Music';
    if (
      title.includes('studio') ||
      title.includes('odia') ||
      title.includes('devotional') ||
      title.includes('sanskrit') ||
      INDIAN_REGIONAL_LANGS.has(matchedGen.language)
    ) {
      return 'Indian Voice Studio';
    }
  }

  for (const lang of INDIAN_REGIONAL_LANGS) {
    if (reason.includes(`(${lang})`)) {
      return 'Indian Voice Studio';
    }
  }

  if (r.includes('voice preview')) return 'Indian Voice Studio';
  return 'Text to Speech';
}

function toUtcDayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function addUtcDays(d: Date, days: number): Date {
  const next = new Date(d.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

function startOfUtcDay(d: Date): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

function formatDayShort(d: Date): string {
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
}

function formatDayLong(d: Date): string {
  return d.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

function formatMonthShort(d: Date): string {
  return d.toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' });
}

function formatMonthLong(d: Date): string {
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export async function getCreditAnalyticsForUser(
  user: typeof users.$inferSelect,
  range: CreditAnalyticsRange,
): Promise<CreditAnalyticsPayload> {
  try {
    const now = new Date();
    const todayStart = startOfUtcDay(now);

    const periodDays =
      range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 91 : 365;

    let currentWindowStart: Date;
    let lookbackStart: Date;

    if (range === '12m') {
      currentWindowStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));
      lookbackStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 23, 1));
    } else {
      currentWindowStart = addUtcDays(todayStart, -(periodDays - 1));
      lookbackStart = addUtcDays(currentWindowStart, -periodDays);
    }

    const [txRows, genRows] = await Promise.all([
      db
        .select()
        .from(creditTransactions)
        .where(
          and(
            eq(creditTransactions.userId, user.id),
            gte(creditTransactions.createdAt, lookbackStart),
          ),
        )
        .orderBy(desc(creditTransactions.createdAt)),
      db
        .select({
          id: generations.id,
          type: generations.type,
          title: generations.title,
          language: generations.language,
          category: generations.category,
          creditsUsed: generations.creditsUsed,
          createdAt: generations.createdAt,
        })
        .from(generations)
        .where(
          and(eq(generations.userId, user.id), gte(generations.createdAt, lookbackStart)),
        )
        .orderBy(desc(generations.createdAt)),
    ]);

    const usedGenIds = new Set<number>();

    interface UsageEvent {
      createdAt: Date;
      dayKey: string;
      monthKey: string;
      credits: number;
      category: CreditUsageCategory;
      isRefund: boolean;
    }

    const events: UsageEvent[] = [];

    for (const tx of txRows) {
      const isRefund = tx.amount > 0 && tx.reason.toLowerCase().startsWith('refund:');
      if (tx.amount >= 0 && !isRefund) {
        continue;
      }

      const absAmount = Math.abs(tx.amount);
      const txTime = new Date(tx.createdAt).getTime();
      let matchedGen: (typeof genRows)[number] | null = null;

      if (tx.amount < 0) {
        for (const g of genRows) {
          if (usedGenIds.has(g.id)) continue;
          if (g.creditsUsed === absAmount) {
            const diff = Math.abs(new Date(g.createdAt).getTime() - txTime);
            if (diff <= 30_000) {
              matchedGen = g;
              usedGenIds.add(g.id);
              break;
            }
          }
        }
      }

      const d = new Date(tx.createdAt);
      const category = classifyUsageCategory(tx.reason, matchedGen);
      events.push({
        createdAt: d,
        dayKey: toUtcDayKey(d),
        monthKey: `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`,
        credits: isRefund ? -absAmount : absAmount,
        category,
        isRefund,
      });
    }

    const dailyCreditsMap = new Map<string, number>();
    const dailyEventsMap = new Map<string, number>();
    const dailyCatMap = new Map<string, Map<CreditUsageCategory, number>>();

    for (const ev of events) {
      const prev = dailyCreditsMap.get(ev.dayKey) ?? 0;
      dailyCreditsMap.set(ev.dayKey, Math.max(0, prev + ev.credits));
      if (!ev.isRefund) {
        dailyEventsMap.set(ev.dayKey, (dailyEventsMap.get(ev.dayKey) ?? 0) + 1);
        let catMap = dailyCatMap.get(ev.dayKey);
        if (!catMap) {
          catMap = new Map<CreditUsageCategory, number>();
          dailyCatMap.set(ev.dayKey, catMap);
        }
        catMap.set(ev.category, (catMap.get(ev.category) ?? 0) + ev.credits);
      }
    }

    const pickTopCategory = (
      catMap: Map<CreditUsageCategory, number> | undefined,
    ): CreditUsageCategory | null => {
      if (!catMap || catMap.size === 0) return null;
      let best: CreditUsageCategory | null = null;
      let bestVal = -1;
      for (const [cat, val] of catMap.entries()) {
        if (val > bestVal) {
          best = cat;
          bestVal = val;
        }
      }
      return best;
    };

    const series: CreditAnalyticsPoint[] = [];

    if (range === '7d' || range === '30d') {
      const daysCount = range === '7d' ? 7 : 30;
      for (let i = 0; i < daysCount; i++) {
        const d = addUtcDays(currentWindowStart, i);
        const prevD = addUtcDays(d, -daysCount);
        const key = toUtcDayKey(d);
        const prevKey = toUtcDayKey(prevD);
        const credits = dailyCreditsMap.get(key) ?? 0;
        const previousCredits = dailyCreditsMap.get(prevKey) ?? 0;
        const label =
          range === '7d'
            ? d.toLocaleDateString('en-IN', { weekday: 'short', timeZone: 'UTC' })
            : formatDayShort(d);

        series.push({
          key,
          label,
          exactDate: formatDayLong(d),
          credits,
          previousCredits,
          topCategory: pickTopCategory(dailyCatMap.get(key)),
          eventCount: dailyEventsMap.get(key) ?? 0,
        });
      }
    } else if (range === '90d') {
      // 13 weekly buckets (91 days) with matching prior 13-week comparison
      const weeksCount = 13;
      for (let w = 0; w < weeksCount; w++) {
        const weekStart = addUtcDays(currentWindowStart, w * 7);
        const weekEnd = addUtcDays(weekStart, 6);
        const prevWeekStart = addUtcDays(weekStart, -91);

        let credits = 0;
        let previousCredits = 0;
        let eventCount = 0;
        const weekCatMap = new Map<CreditUsageCategory, number>();

        for (let dOffset = 0; dOffset < 7; dOffset++) {
          const day = addUtcDays(weekStart, dOffset);
          const prevDay = addUtcDays(prevWeekStart, dOffset);
          const k = toUtcDayKey(day);
          const pk = toUtcDayKey(prevDay);
          credits += dailyCreditsMap.get(k) ?? 0;
          previousCredits += dailyCreditsMap.get(pk) ?? 0;
          eventCount += dailyEventsMap.get(k) ?? 0;
          const dc = dailyCatMap.get(k);
          if (dc) {
            for (const [cat, val] of dc.entries()) {
              weekCatMap.set(cat, (weekCatMap.get(cat) ?? 0) + val);
            }
          }
        }

        series.push({
          key: toUtcDayKey(weekStart),
          label: formatDayShort(weekStart),
          exactDate: `${formatDayShort(weekStart)} – ${formatDayLong(weekEnd)}`,
          credits,
          previousCredits,
          topCategory: pickTopCategory(weekCatMap),
          eventCount,
        });
      }
    } else {
      // 12 monthly buckets with prior 12-month comparison
      const monthlyCredits = new Map<string, number>();
      const monthlyEvents = new Map<string, number>();
      const monthlyCats = new Map<string, Map<CreditUsageCategory, number>>();

      for (const ev of events) {
        monthlyCredits.set(
          ev.monthKey,
          Math.max(0, (monthlyCredits.get(ev.monthKey) ?? 0) + ev.credits),
        );
        if (!ev.isRefund) {
          monthlyEvents.set(ev.monthKey, (monthlyEvents.get(ev.monthKey) ?? 0) + 1);
          let cm = monthlyCats.get(ev.monthKey);
          if (!cm) {
            cm = new Map<CreditUsageCategory, number>();
            monthlyCats.set(ev.monthKey, cm);
          }
          cm.set(ev.category, (cm.get(ev.category) ?? 0) + ev.credits);
        }
      }

      for (let m = 0; m < 12; m++) {
        const monthDate = new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11 + m, 1),
        );
        const prevYearDate = new Date(
          Date.UTC(monthDate.getUTCFullYear() - 1, monthDate.getUTCMonth(), 1),
        );
        const key = `${monthDate.getUTCFullYear()}-${String(monthDate.getUTCMonth() + 1).padStart(2, '0')}`;
        const prevKey = `${prevYearDate.getUTCFullYear()}-${String(prevYearDate.getUTCMonth() + 1).padStart(2, '0')}`;

        series.push({
          key,
          label: formatMonthShort(monthDate),
          exactDate: formatMonthLong(monthDate),
          credits: monthlyCredits.get(key) ?? 0,
          previousCredits: monthlyCredits.get(prevKey) ?? 0,
          topCategory: pickTopCategory(monthlyCats.get(key)),
          eventCount: monthlyEvents.get(key) ?? 0,
        });
      }
    }

    const totalCreditsUsed = series.reduce((sum, pt) => sum + pt.credits, 0);
    const previousPeriodUsed = series.reduce((sum, pt) => sum + (pt.previousCredits ?? 0), 0);

    const effectiveDays =
      range === '7d'
        ? 7
        : range === '30d'
          ? 30
          : range === '90d'
            ? 90
            : Math.max(
                1,
                Math.round((now.getTime() - currentWindowStart.getTime()) / (24 * 60 * 60 * 1000)) + 1,
              );
    const averageDailyUsage = Math.round((totalCreditsUsed / effectiveDays) * 10) / 10;

    let highestDay: { dateLabel: string; credits: number } | null = null;
    for (const [dayKey, dayCredits] of dailyCreditsMap.entries()) {
      const dayDate = new Date(`${dayKey}T00:00:00.000Z`);
      if (dayDate >= currentWindowStart && dayCredits > 0) {
        if (!highestDay || dayCredits > highestDay.credits) {
          highestDay = { dateLabel: formatDayLong(dayDate), credits: dayCredits };
        }
      }
    }

    const catTotals = new Map<CreditUsageCategory, { credits: number; count: number }>();
    for (const cat of CREDIT_USAGE_CATEGORIES) {
      catTotals.set(cat, { credits: 0, count: 0 });
    }

    for (const ev of events) {
      if (ev.createdAt >= currentWindowStart) {
        const entry = catTotals.get(ev.category)!;
        entry.credits = Math.max(0, entry.credits + ev.credits);
        if (!ev.isRefund) entry.count += 1;
      }
    }

    const categoryTotalSum = Array.from(catTotals.values()).reduce((s, v) => s + v.credits, 0);
    const categoryBreakdown = CREDIT_USAGE_CATEGORIES.map((category) => {
      const entry = catTotals.get(category)!;
      return {
        category,
        credits: entry.credits,
        sharePct:
          categoryTotalSum > 0 ? Math.round((entry.credits / categoryTotalSum) * 1000) / 10 : 0,
        count: entry.count,
      };
    });

    return {
      range,
      availableCredits: user.creditsBalance,
      planTier: user.planTier as PlanTier,
      summary: {
        totalCreditsUsed,
        previousPeriodUsed,
        averageDailyUsage,
        highestUsageDay: highestDay,
      },
      series,
      categoryBreakdown,
      transactions: txRows.slice(0, 30).map((tx) => ({
        ...tx,
        createdAt: tx.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    console.error('Credit analytics query failed:', error);
    throw new Error('Failed to load credit analytics.', { cause: error });
  }
}

