import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";

export async function requireSession() {
  const session = await getSessionUser();
  if (!session?.orgId) {
    redirect("/login");
  }
  return session;
}

export async function assertProjectAccess(projectId: string) {
  const session = await requireSession();
  const project = await prisma.project.findFirst({
    where: { id: projectId, orgId: session.orgId },
  });
  if (!project) {
    throw new Error("Project not found or access denied");
  }
  return { session, project };
}

export async function assertClientAccess(clientId: string) {
  const session = await requireSession();
  const client = await prisma.client.findFirst({
    where: { id: clientId, orgId: session.orgId },
  });
  if (!client) {
    throw new Error("Client not found or access denied");
  }
  return { session, client };
}

