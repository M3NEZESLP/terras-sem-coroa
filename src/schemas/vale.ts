import { z } from 'zod';
import { idSchema } from './content';
export const placesSchema = z
  .array(
    z.object({
      id: idSchema,
      name: z.string(),
      x: z.int().min(1).max(78),
      y: z.int().min(1).max(58),
      desc: z.string(),
      icon: z.string(),
    }),
  )
  .refine((a) => new Set(a.map((p) => p.id)).size === a.length);
