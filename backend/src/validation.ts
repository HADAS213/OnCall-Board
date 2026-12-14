import { z } from 'zod';

const isoDateTime = z.string()
  .datetime({ message: 'Must be an ISO 8601 UTC datetime, e.g. 2026-12-20T08:00:00Z' })
  .transform((s) => new Date(s).toISOString());

export const shiftSchema = z
  .object({
    isNewEmployee: z.boolean().default(false),
    memberName: z.string().trim().min(1).max(20),
    employeeId: z.string().trim().regex(/^[A-Za-z0-9-]{3,20}$/, 'Employee ID: 3-20 letters, digits or dashes').transform((s) => s.toUpperCase()),
    role: z.string().trim().max(20).default(''),
    email: z.string().trim().pipe(z.union([z.email(), z.literal('')])).default(''),
    phone: z.string().trim().pipe(z.union([z.string().min(5).max(20), z.literal('')])).default(''),
    startsAt: isoDateTime,
    endsAt: isoDateTime,
  })
  .refine((d) => new Date(d.endsAt) > new Date(d.startsAt), {
    message: 'end time must be after start time',
    path: ['endsAt'],
  });

export type ShiftInput = z.infer<typeof shiftSchema>;

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});