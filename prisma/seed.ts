import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs/promises";
import path from "path";

const prisma = new PrismaClient();

type Framework = "CMMC_L1" | "CMMC_L2";
type ProjectStatus = "PLANNING" | "ACTIVE" | "SUBMITTED";
type RequirementStatus = "MET" | "NOT_MET" | "POAM";
type Role = "OWNER" | "EDITOR" | "VIEWER";
type AssessorType = "SELF" | "THIRD_PARTY";

type RequirementSeed = {
  id: string;
  framework: Framework;
  family: string;
  title: string;
  description: string;
  objectives: string[];
  evidencePrompts: string[];
};

async function loadRequirements(fileName: string): Promise<RequirementSeed[]> {
  const filePath = path.join(process.cwd(), "data", "requirements", fileName);
  const raw = await fs.readFile(filePath, "utf-8");
  return JSON.parse(raw);
}

async function seedRequirements() {
  const files = ["cmmc_l1.json", "cmmc_l2_sample.json"];
  for (const file of files) {
    const items = await loadRequirements(file);
    for (const item of items) {
      await prisma.requirement.upsert({
        where: { id: item.id },
        update: {
          framework: item.framework,
          family: item.family,
          title: item.title,
          description: item.description,
          objectives: item.objectives,
          evidencePrompts: item.evidencePrompts,
        },
        create: item,
      });
    }
  }
}

async function ensureProjectChecklist(projectId: string, framework: Framework) {
  const requirements = await prisma.requirement.findMany({ where: { framework } });
  for (const requirement of requirements) {
    await prisma.projectRequirement.upsert({
      where: { projectId_requirementId: { projectId, requirementId: requirement.id } },
      update: {},
      create: {
        projectId,
        requirementId: requirement.id,
        status: "NOT_MET",
      },
    });
  }
}

async function seedSampleData() {
  const ORG_ID = "org_sample_defense";

  const org = await prisma.org.upsert({
    where: { id: ORG_ID },
    update: { name: "Sample Defense LLC" },
    create: { id: ORG_ID, name: "Sample Defense LLC" },
  });

  const passwordHash = await bcrypt.hash("Password123!", 10);

  const owner = await prisma.user.upsert({
    where: { email: "owner@example.com" },
    update: {},
    create: {
      email: "owner@example.com",
      passwordHash,
      name: "Sample Owner",
      role: "OWNER",
      orgId: org.id,
    },
  });

  const client = await prisma.client.upsert({
    where: { id: "sample-client" },
    update: {},
    create: {
      id: "sample-client",
      name: "Internal Program",
      notes: "Default client for contractors",
      orgId: org.id,
    },
  });

  const l1Project = await prisma.project.upsert({
    where: { id: "sample-l1" },
    update: {},
    create: {
      id: "sample-l1",
      name: "CMMC Level 1 Demo",
      framework: "CMMC_L1",
      status: "ACTIVE",
      orgId: org.id,
      clientId: client.id,
    },
  });

  const l2Project = await prisma.project.upsert({
    where: { id: "sample-l2" },
    update: {},
    create: {
      id: "sample-l2",
      name: "CMMC Level 2 Sample",
      framework: "CMMC_L2",
      status: "PLANNING",
      orgId: org.id,
      clientId: client.id,
    },
  });

  await ensureProjectChecklist(l1Project.id, "CMMC_L1");
  await ensureProjectChecklist(l2Project.id, "CMMC_L2");

  await prisma.scope.upsert({
    where: { projectId: l1Project.id },
    update: {},
    create: {
      projectId: l1Project.id,
      cageCodes: ["1CAGE"],
      systems: "Demo enclave, email, ERP",
      boundaryNotes: "Sample boundary for demo purposes.",
      sspName: "Demo SSP",
      sspVersion: "1.0",
      sspDate: new Date(),
      assessorType: "SELF",
      attestorName: owner.name,
      attestorTitle: "Security Lead",
      attestorEmail: owner.email,
    },
  });

  const checklist = await prisma.projectRequirement.findMany({ where: { projectId: l1Project.id }, take: 3 });
  if (checklist[0]) {
    await prisma.projectRequirement.update({
      where: { id: checklist[0].id },
      data: { status: "MET", notes: "Seeded MET example." },
    });
  }
  if (checklist[1]) {
    await prisma.projectRequirement.update({
      where: { id: checklist[1].id },
      data: { status: "NOT_MET", notes: "Needs controls and evidence." },
    });
  }
  if (checklist[2]) {
    await prisma.projectRequirement.update({
      where: { id: checklist[2].id },
      data: {
        status: "POAM",
        poamStartDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        notes: "POA&M in progress.",
      },
    });
    await prisma.poamItem.create({
      data: {
        projectRequirementId: checklist[2].id,
        weakness: "Logging gaps for admin actions",
        plannedAction: "Enable centralized logging and alerting",
        owner: "Sample Owner",
        dueDate: new Date(Date.now() + 120 * 24 * 60 * 60 * 1000),
      },
    });
  }
}

async function main() {
  await seedRequirements();
  await seedSampleData();
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

