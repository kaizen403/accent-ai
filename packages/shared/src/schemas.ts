import { z } from "zod";
import { ACCENTS, ALLOWED_AUDIO_MIME_TYPES } from "./types.js";

export const accentSchema = z.enum(ACCENTS);
export const genderSchema = z.enum(["male", "female"]);

export const voiceSchema = z.object({
  voiceId: z.string().min(1),
  name: z.string().min(1),
  gender: genderSchema,
  previewUrl: z.string().url().optional(),
});

export const accentEntrySchema = z.object({
  id: accentSchema,
  label: z.string().min(1),
  voices: z.array(voiceSchema).min(1),
});

export const accentCatalogSchema = z.object({
  accents: z.array(accentEntrySchema).length(5),
});

export const convertRequestMetaSchema = z.object({
  voiceId: z.string().min(1).max(64),
  durationSeconds: z.number().positive().max(300).optional(),
});

export const allowedMimeSchema = z.enum(ALLOWED_AUDIO_MIME_TYPES);

export const historyEntrySchema = z.object({
  id: z.string().uuid(),
  timestamp: z.number().int().positive(),
  accent: accentSchema,
  gender: genderSchema,
  voiceId: z.string().min(1),
  voiceName: z.string().min(1),
  durationSeconds: z.number().positive(),
  audioPath: z.string().min(1),
});
