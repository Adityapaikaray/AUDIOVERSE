import { relations } from 'drizzle-orm';
import {
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default('Creator'),
  photoUrl: text('photo_url').notNull().default(''),
  planTier: text('plan_tier').notNull().default('FREE'),
  creditsBalance: integer('credits_balance').notNull().default(1000),
  role: text('role').notNull().default('user'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  description: text('description').notNull().default(''),
  category: text('category').notNull().default('Voiceover'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const generations = pgTable('generations', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  projectId: integer('project_id').references(() => projects.id, {
    onDelete: 'set null',
  }),
  type: text('type').notNull(), // 'tts' | 'sfx' | 'mix'
  title: text('title').notNull(),
  prompt: text('prompt').notNull(),
  voiceName: text('voice_name').notNull().default(''),
  language: text('language').notNull().default('en-US'),
  style: text('style').notNull().default(''),
  category: text('category').notNull().default(''),
  format: text('format').notNull().default('wav'),
  durationSec: real('duration_sec').notNull().default(0),
  creditsUsed: integer('credits_used').notNull().default(0),
  audioBase64: text('audio_base64').notNull().default(''),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const favoriteVoices = pgTable(
  'favorite_voices',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    voiceId: text('voice_id').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('favorite_voices_user_voice_idx').on(table.userId, table.voiceId),
  ],
);

export const customVoices = pgTable('custom_voices', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  baseVoice: text('base_voice').notNull().default('Kore'),
  language: text('language').notNull().default('en-US'),
  stylePrompt: text('style_prompt').notNull(),
  description: text('description').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const creditTransactions = pgTable('credit_transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  amount: integer('amount').notNull(),
  reason: text('reason').notNull(),
  balanceAfter: integer('balance_after').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const conversionEvents = pgTable('conversion_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  eventType: text('event_type').notNull(), // 'user_registered' | 'generation_success' | 'seo_landing_cta'
  toolId: text('tool_id').notNull().default('studio'),
  language: text('language').notNull().default('en-IN'),
  creditsUsed: integer('credits_used').notNull().default(0),
  sourcePath: text('source_path').notNull().default('/'),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userAiConnections = pgTable('user_ai_connections', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  provider: text('provider').notNull().default('gemini'),
  connectionType: text('connection_type').notNull().default('managed'), // 'managed' | 'google_oauth' | 'gemini_api_key'
  encryptedCredentials: text('encrypted_credentials').notNull().default(''),
  encryptionKeyVersion: text('encryption_key_version').notNull().default('v1'),
  googleAccountEmail: text('google_account_email').notNull().default(''),
  googleProjectId: text('google_project_id').notNull().default(''),
  credentialStatus: text('credential_status').notNull().default('active'), // 'active' | 'invalid' | 'expired'
  keyFingerprint: text('key_fingerprint').notNull().default(''),
  connectedAt: timestamp('connected_at').defaultNow().notNull(),
  lastValidatedAt: timestamp('last_validated_at'),
  lastUsedAt: timestamp('last_used_at'),
  expiresAt: timestamp('expires_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// BYOK connections are separate per provider; keep the legacy Gemini account
// connection above intact for backwards compatibility.
export const userProviderConnections = pgTable('user_provider_connections', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }).notNull(),
  provider: text('provider').notNull(),
  encryptedApiKey: text('encrypted_api_key').notNull(),
  encryptionKeyVersion: text('encryption_key_version').notNull().default('v1'),
  keyFingerprint: text('key_fingerprint').notNull(),
  maskedKey: text('masked_key').notNull(),
  connectionStatus: text('connection_status').notNull().default('connected'),
  lastValidatedAt: timestamp('last_validated_at'),
  lastUsedAt: timestamp('last_used_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
}, (table) => [uniqueIndex('user_provider_connections_owner_provider_idx').on(table.userId, table.provider)]);

export const userProviderPreferences = pgTable('user_provider_preferences', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  defaultProvider: text('default_provider'),
  providerPriorityJson: text('provider_priority_json')
    .notNull()
    .default('["gemini","openai","elevenlabs"]'),
  featurePreferencesJson: text('feature_preferences_json').notNull().default('{}'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const byokUsageEvents = pgTable('byok_usage_events', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  provider: text('provider').notNull(),
  model: text('model').notNull().default(''),
  capability: text('capability').notNull(),
  status: text('status').notNull().default('success'), // 'success' | 'error'
  errorCode: text('error_code').notNull().default(''),
  characterCount: integer('character_count').notNull().default(0),
  durationSec: real('duration_sec').notNull().default(0),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0),
  totalTokens: integer('total_tokens').notNull().default(0),
  language: text('language').notNull().default(''),
  metadataJson: text('metadata_json').notNull().default('{}'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many, one }) => ({
  projects: many(projects),
  generations: many(generations),
  favoriteVoices: many(favoriteVoices),
  customVoices: many(customVoices),
  creditTransactions: many(creditTransactions),
  conversionEvents: many(conversionEvents),
  aiConnection: one(userAiConnections, {
    fields: [users.id],
    references: [userAiConnections.userId],
  }),
  providerConnections: many(userProviderConnections),
  providerPreferences: one(userProviderPreferences, {
    fields: [users.id],
    references: [userProviderPreferences.userId],
  }),
  byokUsageEvents: many(byokUsageEvents),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  owner: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  generations: many(generations),
}));

export const generationsRelations = relations(generations, ({ one }) => ({
  owner: one(users, {
    fields: [generations.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [generations.projectId],
    references: [projects.id],
  }),
}));

export const conversionEventsRelations = relations(conversionEvents, ({ one }) => ({
  user: one(users, {
    fields: [conversionEvents.userId],
    references: [users.id],
  }),
}));

export const userAiConnectionsRelations = relations(userAiConnections, ({ one }) => ({
  user: one(users, {
    fields: [userAiConnections.userId],
    references: [users.id],
  }),
}));

export const userProviderConnectionsRelations = relations(userProviderConnections, ({ one }) => ({
  user: one(users, { fields: [userProviderConnections.userId], references: [users.id] }),
}));

export const userProviderPreferencesRelations = relations(userProviderPreferences, ({ one }) => ({
  user: one(users, { fields: [userProviderPreferences.userId], references: [users.id] }),
}));

export const byokUsageEventsRelations = relations(byokUsageEvents, ({ one }) => ({
  user: one(users, { fields: [byokUsageEvents.userId], references: [users.id] }),
}));


