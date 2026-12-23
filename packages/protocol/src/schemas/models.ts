import { z } from "zod";
import { MIN_PLAYERS, MAX_PLAYERS, DEFAULT_MAX_PLAYERS, WORD_CATEGORIES } from "@game/types";
import { DifficultySchema } from "./enums";

export const AvatarConfigSchema = z.object({
  style: z.string(),
  seed: z.string(),
  options: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export const RawSettingsSchema = z.object({
  undercoverCount: z.number().int().min(1),
  mrWhiteCount: z.number().int().min(0),
  categories: z
    .array(z.enum(WORD_CATEGORIES.map((category) => category.id)))
    .max(WORD_CATEGORIES.length)
    // Every category is the same as no preference
    .transform((ids) => (new Set(ids).size === WORD_CATEGORIES.length ? [] : [...new Set(ids)])),
  difficulty: DifficultySchema,
  showRoles: z.boolean(),
  discussionSeconds: z.number().int().min(10).max(600),
  votingSeconds: z.number().int().min(10).max(300),
  mrWhiteGuessSeconds: z.number().int().min(10).max(120),
  requireApproval: z.boolean(),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS),
});

export const SettingsSchema = z.object({
  undercoverCount: z.number().int().min(1).default(1),
  mrWhiteCount: z.number().int().min(0).default(0),
  // Not limited to the known ids: the server may learn a new one before the website does
  categories: z.array(z.string()).default([]),
  difficulty: DifficultySchema.default("medium"),
  showRoles: z.boolean().default(false),
  discussionSeconds: z.number().int().min(10).max(600).default(180),
  votingSeconds: z.number().int().min(10).max(300).default(60),
  mrWhiteGuessSeconds: z.number().int().min(10).max(120).default(30),
  requireApproval: z.boolean().default(true),
  maxPlayers: z.number().int().min(MIN_PLAYERS).max(MAX_PLAYERS).default(DEFAULT_MAX_PLAYERS),
});

export const SettingsPatchSchema = RawSettingsSchema.partial();

export const WordPairSchema = z.object({
  id: z.string(),
  category: z.string(),
  difficulty: DifficultySchema,
  a: z.string(),
  b: z.string(),
  accept: z.union([z.string(), z.array(z.string())]).optional(),
});
