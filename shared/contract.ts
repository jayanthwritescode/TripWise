import { z } from 'zod'

export const interests = [
  'Culture',
  'Food',
  'Nature',
  'Adventure',
  'Relaxation',
  'Shopping',
  'Nightlife',
  'Art',
] as const
const plain = (limit: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(limit)
    .regex(/^[^<>\u0000-\u001f]*$/u)
    .refine((s) => !/(?:https?:|www\.)/i.test(s))
const date = z.iso.date()
export const RequestSchema = z
  .strictObject({
    destination: plain(80),
    start: date,
    end: date,
    interests: z.array(z.enum(interests)).max(interests.length),
    preferences: z.union([z.literal(''), plain(400)]),
    budget: z.number().int().min(0).max(1000000),
    pace: z.enum(['relaxed', 'balanced', 'packed']),
    travelers: z.number().int().min(1).max(20),
  })
  .refine((r) => r.start <= r.end && dayCount(r) <= 10, 'Choose 1–10 days')
export function dayCount(r: { start: string; end: string }) {
  return 1 + (Date.parse(r.end) - Date.parse(r.start)) / 86400000
}
export type TripRequest = z.infer<typeof RequestSchema>

export const ActivitySchema = z.strictObject({
  name: plain(90),
  location: plain(90),
  locality: plain(70),
  minutes: z.number().int().min(10).max(480),
  window: z.enum(['morning', 'afternoon', 'evening']),
  description: plain(240),
  cost: z
    .tuple([z.number().int().min(0).max(1000000), z.number().int().min(0).max(1000000)])
    .refine(([a, b]) => a <= b),
  category: z.enum(interests),
  indoor: z.boolean(),
  alternative: plain(100).optional(),
})
export const PlanSchema = z.strictObject({
  title: plain(100),
  destination: plain(80),
  summary: plain(350),
  days: z
    .array(
      z.strictObject({
        theme: plain(85),
        activities: z.array(ActivitySchema).max(6),
      }),
    )
    .min(1)
    .max(10),
})
export type Activity = z.infer<typeof ActivitySchema>
export type Plan = z.infer<typeof PlanSchema>
