import { z } from "zod";
export const organizationInput = z.object({ name: z.string().trim().min(2).max(80) });
export const projectInput = z.object({ organizationId: z.string().cuid(), name: z.string().trim().min(2).max(100), description: z.string().trim().max(1000).optional() });
