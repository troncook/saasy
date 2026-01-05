import { z } from "zod";

export const registerSchema = z.object({
  orgName: z.string().min(2),
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
});

export const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const clientSchema = z.object({
  name: z.string().min(2),
  notes: z.string().optional(),
});

export const projectSchema = z.object({
  name: z.string().min(2),
  framework: z.enum(["CMMC_L1", "CMMC_L2"]),
  clientId: z.string().optional().nullable(),
  isTemplate: z.boolean().optional(),
});

export const scopeSchema = z.object({
  projectId: z.string(),
  cageCodes: z.string().optional(),
  systems: z.string().optional(),
  boundaryNotes: z.string().optional(),
  sspName: z.string().optional(),
  sspVersion: z.string().optional(),
  sspDate: z.string().optional(),
  assessorType: z.enum(["SELF", "THIRD_PARTY"]),
  attestorName: z.string().optional(),
  attestorTitle: z.string().optional(),
  attestorEmail: z.string().email().optional().or(z.literal("")),
});

export const checklistUpdateSchema = z.object({
  projectRequirementId: z.string(),
  status: z.enum(["MET", "NOT_MET", "POAM"]),
  notes: z.string().optional(),
});

export const poamSchema = z.object({
  projectRequirementId: z.string(),
  weakness: z.string().min(2),
  plannedAction: z.string().min(2),
  owner: z.string().min(2),
  dueDate: z.string(),
  id: z.string().optional(),
});

export const exportSchema = z.object({
  projectId: z.string(),
});

