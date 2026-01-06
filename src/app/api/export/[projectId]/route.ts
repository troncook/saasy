import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { uploadBufferToGCS, getBucketName, getSignedReadUrl } from "@/lib/gcs";
import { computeScore } from "@/lib/utils";
import { stringify } from "csv-stringify/sync";
import archiver from "archiver";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { PassThrough } from "stream";

export const runtime = "nodejs";

async function buildZip(projectId: string, orgId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, orgId },
    include: {
      org: true,
      scope: true,
      checklist: {
        include: { requirement: true, poamItems: true, evidenceItems: true },
        orderBy: { requirementId: "asc" },
      },
    },
  });

  if (!project) return null;

  type ChecklistItem = (typeof project)["checklist"][number];
  const statuses = project.checklist.map((c: ChecklistItem) => c.status);
  const score = computeScore(project.framework, statuses);
  const assessmentDate = new Date().toISOString().slice(0, 10);
  const bucketName = getBucketName();

  const requirementsCsv = stringify(
    [
      ["Requirement ID", "Family", "Title", "Status", "Notes", "Last Updated"],
      ...project.checklist.map((c: ChecklistItem) => [
        c.requirementId,
        c.requirement.family,
        c.requirement.title,
        c.status,
        (c.notes || "").replace(/\r?\n/g, " "),
        c.lastUpdatedAt.toISOString(),
      ]),
    ],
    { header: false },
  );

  const poamCsv = stringify(
    [
      ["Requirement ID", "Weakness", "Planned Action", "Owner", "Due Date", "Days Remaining"],
      ...project.checklist
        .filter((c: ChecklistItem) => c.status === "POAM")
        .flatMap((c: ChecklistItem) =>
          c.poamItems.map((p: ChecklistItem["poamItems"][number]) => {
            const start = c.poamStartDate || p.createdAt;
            const remaining =
              180 -
              Math.floor((Date.now() - new Date(start).getTime()) / (1000 * 60 * 60 * 24));
            return [
              c.requirementId,
              p.weakness,
              p.plannedAction,
              p.owner,
              p.dueDate.toISOString().slice(0, 10),
              remaining,
            ];
          }),
        ),
    ],
    { header: false },
  );

  const sprsCsv = stringify(
    [
      [
        "Assessment Date",
        "Framework",
        "Score",
        "CAGE Codes",
        "SSP Name",
        "SSP Version",
        "SSP Date",
        "Assessor Type",
        "Attestor Name",
        "Attestor Title",
        "Attestor Email",
      ],
      [
        assessmentDate,
        project.framework,
        score,
        project.scope?.cageCodes.join("; ") || "",
        project.scope?.sspName || "",
        project.scope?.sspVersion || "",
        project.scope?.sspDate?.toISOString().slice(0, 10) || "",
        project.scope?.assessorType || "",
        project.scope?.attestorName || "",
        project.scope?.attestorTitle || "",
        project.scope?.attestorEmail || "",
      ],
    ],
    { header: false },
  );

  const scopeJson = {
    project: {
      id: project.id,
      name: project.name,
      framework: project.framework,
      org: project.org.name,
    },
    scope: project.scope,
  };

  const evidenceManifest = await Promise.all(
    project.checklist.flatMap((c: ChecklistItem) =>
      c.evidenceItems.map(async (evidence: ChecklistItem["evidenceItems"][number]) => ({
        requirementId: c.requirementId,
        filename: evidence.filename,
        mimeType: evidence.mimeType,
        size: evidence.size,
        bucket: evidence.bucket,
        objectName: evidence.objectName,
        url: evidence.objectName ? await getSignedReadUrl(evidence.objectName) : null,
        description: evidence.description,
        createdAt: evidence.createdAt,
      })),
    ),
  );

  const archive = archiver("zip", { zlib: { level: 9 } });
  const stream = new PassThrough();
  archive.pipe(stream);

  archive.append(
    `<html><body><h1>EvidencePack Summary</h1><p>${project.name} (${project.framework})</p><p>Score: ${score}</p><p>Assessment date: ${assessmentDate}</p><p>Org: ${project.org.name}</p><p>Files: Scope.json, Requirements.csv, POAM.csv, SPRS_Submission_Worksheet.csv, Evidence/manifest.json</p><p>${
      bucketName
        ? "Evidence binaries stay in GCS; manifest includes signed links."
        : "Evidence uploads optional and not bundled."
    }</p></body></html>`,
    { name: "EvidencePack/index.html" },
  );

  archive.append(JSON.stringify(scopeJson, null, 2), { name: "EvidencePack/Scope.json" });
  archive.append(requirementsCsv, { name: "EvidencePack/Requirements.csv" });
  archive.append(poamCsv, { name: "EvidencePack/POAM.csv" });
  archive.append(sprsCsv, { name: "EvidencePack/SPRS_Submission_Worksheet.csv" });
  archive.append(JSON.stringify(evidenceManifest, null, 2), {
    name: "EvidencePack/Evidence/manifest.json",
  });

  await archive.finalize();

  const chunks: Buffer[] = [];
  for await (const chunk of stream) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export async function GET(_req: NextRequest, context: { params: Promise<{ projectId: string }> }) {
  const session = await getSessionUser();
  if (!session?.orgId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId } = await context.params;

  const buffer = await buildZip(projectId, session.orgId);
  if (!buffer) return NextResponse.json({ error: "Project not found" }, { status: 404 });

  const bucket = getBucketName();
  if (bucket) {
    const objectName = `exports/org_${session.orgId}/project_${projectId}/EvidencePack_${new Date()
      .toISOString()
      .slice(0, 10)}.zip`;
    const file = await uploadBufferToGCS(objectName, buffer, "application/zip");
    const url = file ? await getSignedReadUrl(objectName, 60) : null;
    return NextResponse.json({ url, bucket, objectName });
  }

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="EvidencePack_${projectId}.zip"`,
    },
  });
}



