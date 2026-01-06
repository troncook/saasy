"use server";

import { getFirebaseAdminAuth } from "@/lib/firebaseAdmin";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import {
  checklistUpdateSchema,
  clientSchema,
  poamSchema,
  projectSchema,
  registerSchema,
  scopeSchema,
} from "@/lib/validators";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";

export type ActionState = { error: string | null };

type Framework = "CMMC_L1" | "CMMC_L2";
type RequirementStatus = "MET" | "NOT_MET" | "POAM";

async function requireUser() {
  const session = await getSessionUser();
  if (!session?.email) redirect("/login");
  // ensure user exists in DB
  const dbUser = await prisma.user.findUnique({ where: { email: session.email } });
  if (!dbUser) redirect("/register");
  return { ...session, id: dbUser.id, orgId: dbUser.orgId, role: dbUser.role };
}

async function ensureProject(projectId: string, orgId: string) {
  const project = await prisma.project.findFirst({ where: { id: projectId, orgId } });
  if (!project) throw new Error("Project not found");
  return project;
}

export async function registerAction(
  _prev: ActionState | void,
  formData: FormData,
): Promise<ActionState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors.map((e) => e.message).join(", ") };

  // create Firebase user if needed
  let firebaseUserId: string;
  const admin = getFirebaseAdminAuth();
  try {
    const userRecord = await admin.getUserByEmail(parsed.data.email);
    firebaseUserId = userRecord.uid;
  } catch {
    const created = await admin.createUser({
      email: parsed.data.email,
      password: parsed.data.password,
      displayName: parsed.data.name,
    });
    firebaseUserId = created.uid;
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) return { error: "Email already registered" };

  const org = await prisma.org.create({ data: { name: parsed.data.orgName } });
  const passwordHash = await bcrypt.hash(parsed.data.password, 10);

  await prisma.user.create({
    data: {
      email: parsed.data.email,
      name: parsed.data.name,
      passwordHash,
      role: "OWNER",
      orgId: org.id,
    },
  });

  await admin.setCustomUserClaims(firebaseUserId, { orgId: org.id, role: "OWNER" });

  redirect("/login?registered=1");
  return { error: null };
}

export async function createClientAction(
  _prev: ActionState | void,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors.map((e) => e.message).join(", ") };

  await prisma.client.create({
    data: {
      name: parsed.data.name,
      notes: parsed.data.notes,
      orgId: user.orgId,
    },
  });

  return { error: null };
}

export async function updateClientAction(
  _prev: ActionState | void,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const id = formData.get("id") as string;
  if (!id) return { error: "Missing id" };

  const parsed = clientSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors.map((e) => e.message).join(", ") };

  const client = await prisma.client.findFirst({ where: { id, orgId: user.orgId } });
  if (!client) return { error: "Client not found" };

  await prisma.client.update({
    where: { id },
    data: { name: parsed.data.name, notes: parsed.data.notes },
  });

  return { error: null };
}

export async function deleteClientAction(id: string): Promise<ActionState> {
  const user = await requireUser();
  const client = await prisma.client.findFirst({ where: { id, orgId: user.orgId } });
  if (!client) return { error: "Client not found" };

  await prisma.client.delete({ where: { id } });
  return { error: null };
}

export async function deleteClientFormAction(
  _prev: ActionState | void,
  formData: FormData,
): Promise<ActionState> {
  const id = formData.get("id") as string;
  if (!id) return { error: "Missing id" };
  return deleteClientAction(id);
}

async function ensureChecklist(projectId: string, framework: Framework) {
  const reqs = await prisma.requirement.findMany({ where: { framework } });
  for (const req of reqs) {
    await prisma.projectRequirement.upsert({
      where: { projectId_requirementId: { projectId, requirementId: req.id } },
      update: {},
      create: { projectId, requirementId: req.id, status: "NOT_MET" },
    });
  }
}

export async function createProjectAction(
  _prev: ActionState | void,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const parsed = projectSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.errors.map((e) => e.message).join(", ") };

  const project = await prisma.project.create({
    data: {
      name: parsed.data.name,
      framework: parsed.data.framework as Framework,
      orgId: user.orgId,
      clientId: parsed.data.clientId || null,
      isTemplate: parsed.data.isTemplate ?? false,
    },
  });

  await ensureChecklist(project.id, parsed.data.framework as Framework);
  return { error: null };
}

export async function cloneProjectAction(projectId: string, asTemplate: boolean) {
  const user = await requireUser();
  const source = await prisma.project.findFirst({
    where: { id: projectId, orgId: user.orgId },
    include: { scope: true, checklist: { include: { poamItems: true } } },
  });
  if (!source) throw new Error("Project not found");

  const clone = await prisma.project.create({
    data: {
      name: `${source.name} (clone)`,
      framework: source.framework,
      orgId: user.orgId,
      clientId: source.clientId,
      isTemplate: asTemplate,
      status: source.status,
    },
  });

  if (source.scope) {
    await prisma.scope.create({
      data: {
        projectId: clone.id,
        cageCodes: source.scope.cageCodes,
        systems: source.scope.systems,
        boundaryNotes: source.scope.boundaryNotes,
        sspName: source.scope.sspName,
        sspVersion: source.scope.sspVersion,
        sspDate: source.scope.sspDate,
        assessorType: source.scope.assessorType,
        attestorName: source.scope.attestorName,
        attestorTitle: source.scope.attestorTitle,
        attestorEmail: source.scope.attestorEmail,
      },
    });
  }

  for (const item of source.checklist) {
    const newChecklist = await prisma.projectRequirement.create({
      data: {
        projectId: clone.id,
        requirementId: item.requirementId,
        status: item.status,
        notes: item.notes,
        poamStartDate: item.poamStartDate,
      },
    });

    for (const poam of item.poamItems) {
      await prisma.poamItem.create({
        data: {
          projectRequirementId: newChecklist.id,
          weakness: poam.weakness,
          plannedAction: poam.plannedAction,
          owner: poam.owner,
          dueDate: poam.dueDate,
          closedAt: poam.closedAt,
        },
      });
    }
  }

  await ensureChecklist(clone.id, source.framework);
  return clone.id;
}

export async function createProjectFromTemplateAction(formData: FormData) {
  const templateId = formData.get("templateId") as string;
  if (!templateId) throw new Error("Template id missing");

  const id = await cloneProjectAction(templateId, false);
  redirect(`/app/projects/${id}`);
}

export async function cloneAsTemplateAction(formData: FormData) {
  const projectId = formData.get("projectId") as string;
  if (!projectId) throw new Error("Project id missing");

  const id = await cloneProjectAction(projectId, true);
  redirect(`/app/projects/${id}`);
}

export async function updateScopeAction(formData: FormData) {
  const user = await requireUser();
  const parsed = scopeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error(parsed.error.errors.map((e) => e.message).join(", "));

  const project = await ensureProject(parsed.data.projectId, user.orgId);

  const cageCodes = (parsed.data.cageCodes || "")
    .split(/[,\\n]/)
    .map((c) => c.trim())
    .filter(Boolean);

  await prisma.scope.upsert({
    where: { projectId: project.id },
    update: {
      cageCodes,
      systems: parsed.data.systems,
      boundaryNotes: parsed.data.boundaryNotes,
      sspName: parsed.data.sspName,
      sspVersion: parsed.data.sspVersion,
      sspDate: parsed.data.sspDate ? new Date(parsed.data.sspDate) : null,
      assessorType: parsed.data.assessorType as any,
      attestorName: parsed.data.attestorName,
      attestorTitle: parsed.data.attestorTitle,
      attestorEmail: parsed.data.attestorEmail || null,
    },
    create: {
      projectId: project.id,
      cageCodes,
      systems: parsed.data.systems,
      boundaryNotes: parsed.data.boundaryNotes,
      sspName: parsed.data.sspName,
      sspVersion: parsed.data.sspVersion,
      sspDate: parsed.data.sspDate ? new Date(parsed.data.sspDate) : null,
      assessorType: parsed.data.assessorType as any,
      attestorName: parsed.data.attestorName,
      attestorTitle: parsed.data.attestorTitle,
      attestorEmail: parsed.data.attestorEmail || null,
    },
  });
}

export async function updateChecklistAction(formData: FormData) {
  const user = await requireUser();
  const parsed = checklistUpdateSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error(parsed.error.errors.map((e) => e.message).join(", "));

  const existing = await prisma.projectRequirement.findUnique({
    where: { id: parsed.data.projectRequirementId },
    include: { project: true },
  });
  if (!existing || existing.project.orgId !== user.orgId) throw new Error("Not found");

  const data: any = { status: parsed.data.status, notes: parsed.data.notes };

  if (parsed.data.status === "POAM" && !existing.poamStartDate) {
    data.poamStartDate = new Date();
  }
  if (parsed.data.status !== "POAM") {
    data.poamStartDate = null;
  }

  await prisma.projectRequirement.update({ where: { id: existing.id }, data });
}

export async function upsertPoamAction(formData: FormData) {
  const user = await requireUser();
  const parsed = poamSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) throw new Error(parsed.error.errors.map((e) => e.message).join(", "));

  const checklist = await prisma.projectRequirement.findUnique({
    where: { id: parsed.data.projectRequirementId },
    include: { project: true },
  });
  if (!checklist || checklist.project.orgId !== user.orgId) throw new Error("Not found");

  await prisma.poamItem.upsert({
    where: { id: parsed.data.id || "" },
    update: {
      weakness: parsed.data.weakness,
      plannedAction: parsed.data.plannedAction,
      owner: parsed.data.owner,
      dueDate: new Date(parsed.data.dueDate),
    },
    create: {
      projectRequirementId: parsed.data.projectRequirementId,
      weakness: parsed.data.weakness,
      plannedAction: parsed.data.plannedAction,
      owner: parsed.data.owner,
      dueDate: new Date(parsed.data.dueDate),
    },
  });

  await prisma.projectRequirement.update({
    where: { id: checklist.id },
    data: {
      status: "POAM",
      poamStartDate: checklist.poamStartDate || new Date(),
    },
  });
}


