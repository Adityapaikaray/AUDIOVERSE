import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  byokUsageEvents,
  conversionEvents,
  customVoices,
  favoriteVoices,
  generations,
  projects,
  userProviderConnections,
  users,
} from './schema.ts';

const ADMIN_EMAIL = 'adityapaikaray31@gmail.com';

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  emailVerified?: boolean;
  displayName?: string;
  photoUrl?: string;
  sourcePath?: string;
}) {
  try {
    const normalizedEmail = params.email.trim().toLowerCase();
    const isDefaultAdmin = params.emailVerified === true && normalizedEmail === ADMIN_EMAIL;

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
          creditsBalance: 0,
          role: isDefaultAdmin ? 'admin' : 'user',
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: params.email,
            ...(isDefaultAdmin ? { role: 'admin' as const } : {}),
            updatedAt: new Date(),
          },
        })
        .returning();

      const createdUser = inserted[0];

      await tx.insert(conversionEvents).values({
        userId: createdUser.id,
        eventType: 'user_registered',
        toolId: 'firebase_google_auth',
        language: 'en-IN',
        creditsUsed: 0,
        sourcePath: params.sourcePath || '/',
        metadataJson: JSON.stringify({ model: 'byok' }),
      });

      return createdUser;
    });
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Failed to synchronize user account.', { cause: error });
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

export async function updateProjectForUser(params: {
  userId: number;
  projectId: number;
  title?: string;
  description?: string;
  category?: string;
}) {
  try {
    const patch: Partial<typeof projects.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (params.title !== undefined && params.title.trim()) {
      patch.title = params.title.trim().slice(0, 120);
    }
    if (params.description !== undefined) {
      patch.description = params.description.trim().slice(0, 500);
    }
    if (params.category !== undefined && params.category.trim()) {
      patch.category = params.category.trim().slice(0, 60);
    }

    const updated = await db
      .update(projects)
      .set(patch)
      .where(and(eq(projects.id, params.projectId), eq(projects.userId, params.userId)))
      .returning();
    if (updated.length === 0) return null;

    const countRows = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(generations)
      .where(and(eq(generations.userId, params.userId), eq(generations.projectId, params.projectId)));

    return {
      ...updated[0],
      clipCount: Number(countRows[0]?.count ?? 0),
    };
  } catch (error) {
    console.error('Update project failed:', error);
    throw new Error('Failed to update project.', { cause: error });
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
    const [allProjects, allGenerations, favIds, customList, providerRows, usageCountRows] = await Promise.all([
      getProjectsForUser(user.id),
      getGenerationsForUser(user.id, 40),
      getFavoriteVoiceIds(user.id),
      getCustomVoicesForUser(user.id),
      db
        .select({
          provider: userProviderConnections.provider,
          connectionStatus: userProviderConnections.connectionStatus,
        })
        .from(userProviderConnections)
        .where(eq(userProviderConnections.userId, user.id)),
      db
        .select({
          count: sql<number>`count(*)::int`,
        })
        .from(byokUsageEvents)
        .where(eq(byokUsageEvents.userId, user.id)),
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

    for (const g of allGenerations) {
      totalSeconds += Number(g.durationSec || 0);
      const created = new Date(g.createdAt);
      const key = created.toISOString().slice(0, 10);
      const bucket = dailyMap.get(key);
      if (bucket) {
        if (g.type === 'tts') bucket.tts += 1;
        else if (g.type === 'sfx') bucket.sfx += 1;
        else bucket.mix += 1;
      }
    }

    const sanitizedUser = {
      id: user.id,
      uid: user.uid,
      email: user.email,
      displayName: user.displayName,
      photoUrl: user.photoUrl,
      planTier: user.planTier,
      role: user.role,
      createdAt: user.createdAt,
    };

    return {
      user: sanitizedUser,
      stats: {
        totalGenerated: allGenerations.length,
        totalSeconds: Math.round(totalSeconds * 10) / 10,
        totalProjects: allProjects.length,
        favoriteVoicesCount: favIds.length,
        connectedProvidersCount: providerRows.filter((p) => p.connectionStatus === 'connected').length,
        totalByokRequests: Number(usageCountRows[0]?.count ?? 0),
        dailyCounts: Array.from(dailyMap.values()),
      },
      recentProjects: allProjects,
      recentGenerations: allGenerations.map(({ creditsUsed: _credits, ...rest }) => rest),
      favoriteVoiceIds: favIds,
      customVoices: customList,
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
    const [allUsers, recentGens, totals, conversions, byokSummary] = await Promise.all([
      db
        .select({
          id: users.id,
          email: users.email,
          displayName: users.displayName,
          planTier: users.planTier,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(desc(users.createdAt))
        .limit(50),
      db
        .select({
          id: generations.id,
          userId: generations.userId,
          type: generations.type,
          title: generations.title,
          durationSec: generations.durationSec,
          metadataJson: generations.metadataJson,
          createdAt: generations.createdAt,
        })
        .from(generations)
        .orderBy(desc(generations.createdAt))
        .limit(30),
      db
        .select({
          totalGenerations: sql<number>`count(*)::int`,
        })
        .from(generations),
      getConversionAnalyticsSummary(),
      db
        .select({
          totalByokRequests: sql<number>`count(*)::int`,
        })
        .from(byokUsageEvents),
    ]);

    return {
      users: allUsers,
      recentGenerations: recentGens,
      totals: {
        totalGenerations: Number(totals[0]?.totalGenerations ?? 0),
        totalByokRequests: Number(byokSummary[0]?.totalByokRequests ?? 0),
      },
      conversions,
    };
  } catch (error) {
    console.error('Admin overview failed:', error);
    throw new Error('Failed to fetch admin analytics.', { cause: error });
  }
}
