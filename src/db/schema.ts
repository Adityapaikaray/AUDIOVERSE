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

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  generations: many(generations),
  favoriteVoices: many(favoriteVoices),
  customVoices: many(customVoices),
  creditTransactions: many(creditTransactions),
  conversionEvents: many(conversionEvents),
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

