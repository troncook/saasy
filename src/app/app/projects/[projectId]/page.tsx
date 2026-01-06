import { notFound } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { ProjectTabsClient } from "./tabs";

export default async function ProjectPage({ params }: { params: { projectId: string } }) {
  const session = await getSessionUser();
  if (!session?.orgId) return null;

  const project = await prisma.project.findFirst({
    where: { id: params.projectId, orgId: session.orgId },
    include: {
      scope: true,
      client: true,
      checklist: {
        include: { requirement: true, poamItems: true, evidenceItems: true },
        orderBy: { requirementId: "asc" },
      },
    },
  });

  if (!project) return notFound();

  const data = {
    id: project.id,
    name: project.name,
    framework: project.framework,
    status: project.status,
    clientName: project.client?.name ?? null,
    scope: project.scope
      ? {
          ...project.scope,
          cageCodes: project.scope.cageCodes,
          sspDate: project.scope.sspDate ? project.scope.sspDate.toISOString().slice(0, 10) : "",
        }
      : { projectId: project.id, cageCodes: [], assessorType: "SELF" as const },
    checklist: project.checklist.map((item) => ({
      id: item.id,
      requirementId: item.requirementId,
      family: item.requirement.family,
      title: item.requirement.title,
      description: item.requirement.description,
      objectives: item.requirement.objectives,
      evidencePrompts: item.requirement.evidencePrompts,
      status: item.status,
      notes: item.notes,
      lastUpdatedAt: item.lastUpdatedAt.toISOString(),
      poamStartDate: item.poamStartDate ? item.poamStartDate.toISOString() : null,
      poamItems: item.poamItems.map((p) => ({
        id: p.id,
        weakness: p.weakness,
        plannedAction: p.plannedAction,
        owner: p.owner,
        dueDate: p.dueDate.toISOString().slice(0, 10),
        createdAt: p.createdAt.toISOString(),
        updatedAt: p.updatedAt.toISOString(),
        closedAt: p.closedAt ? p.closedAt.toISOString() : null,
      })),
      evidenceItems: item.evidenceItems.map((e) => ({
        id: e.id,
        filename: e.filename,
        mimeType: e.mimeType,
        size: e.size,
        description: e.description,
        createdAt: e.createdAt.toISOString(),
        bucket: e.bucket,
        objectName: e.objectName,
      })),
    })),
  };

  return <ProjectTabsClient project={data} />;
}

export const runtime = "nodejs";

