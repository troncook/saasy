import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { getBucketName, getSignedUploadUrl } from "@/lib/gcs";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session?.orgId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const bucket = getBucketName();
  if (!bucket) return NextResponse.json({ error: "GCS_BUCKET not configured" }, { status: 400 });

  const body = await req.json().catch(() => null);
  const { projectRequirementId, filename, mimeType, size, description } = body || {};
  if (!projectRequirementId || !filename || !mimeType) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const requirement = await prisma.projectRequirement.findUnique({
    where: { id: projectRequirementId },
    include: { project: true },
  });
  if (!requirement || requirement.project.orgId !== session.orgId) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const objectName = `evidence/org_${session.orgId}/project_${requirement.projectId}/${Date.now()}_${filename.replace(
    /[^a-zA-Z0-9._-]/g,
    "_",
  )}`;
  const url = await getSignedUploadUrl(objectName, mimeType);
  if (!url) return NextResponse.json({ error: "Could not create signed URL" }, { status: 500 });

  await prisma.evidenceItem.create({
    data: {
      projectRequirementId,
      bucket,
      objectName,
      filename,
      mimeType,
      size: size ? Number(size) : 0,
      description,
      uploadedByUserId: session.dbId || session.uid,
    },
  });

  return NextResponse.json({ url, bucket, objectName });
}

