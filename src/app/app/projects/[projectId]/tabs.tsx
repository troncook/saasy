"use client";

import { cloneAsTemplateAction, updateChecklistAction, updateScopeAction, upsertPoamAction } from "@/app/actions";
import { FormSubmit } from "@/components/form-submit";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { poamDaysRemaining, formatDate } from "@/lib/utils";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

type ChecklistItem = {
  id: string;
  requirementId: string;
  family: string;
  title: string;
  description: string;
  objectives: string[];
  evidencePrompts: string[];
  status: "MET" | "NOT_MET" | "POAM";
  notes: string | null;
  lastUpdatedAt: string;
  poamStartDate: string | null;
  poamItems: {
    id: string;
    weakness: string;
    plannedAction: string;
    owner: string;
    dueDate: string;
    createdAt: string;
    updatedAt: string;
    closedAt: string | null;
  }[];
  evidenceItems: {
    id: string;
    filename: string;
    mimeType: string;
    size: number;
    description: string | null;
    createdAt: string;
    bucket: string | null;
    objectName: string | null;
  }[];
};

type ScopeData = {
  projectId: string;
  cageCodes: string[];
  systems?: string | null;
  boundaryNotes?: string | null;
  sspName?: string | null;
  sspVersion?: string | null;
  sspDate?: string | null;
  assessorType: "SELF" | "THIRD_PARTY";
  attestorName?: string | null;
  attestorTitle?: string | null;
  attestorEmail?: string | null;
};

export function ProjectTabsClient({
  project,
}: {
  project: {
    id: string;
    name: string;
    framework: string;
    status: string;
    clientName: string | null;
    scope: ScopeData;
    checklist: ChecklistItem[];
  };
}) {
  const [tab, setTab] = useState<"scope" | "checklist" | "poam" | "evidence" | "export">("scope");

  const summary = useMemo(() => {
    const met = project.checklist.filter((c) => c.status === "MET").length;
    const poam = project.checklist.filter((c) => c.status === "POAM").length;
    const notMet = project.checklist.filter((c) => c.status === "NOT_MET").length;
    return { met, poam, notMet };
  }, [project.checklist]);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-xl">{project.name}</CardTitle>
            <div className="text-sm text-muted-foreground">
              Framework: {project.framework} {project.clientName ? `· Client: ${project.clientName}` : ""}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <div className="flex items-center gap-2 rounded-md bg-emerald-50 px-3 py-1 text-emerald-800">
              <span className="font-semibold">{summary.met}</span> MET
            </div>
            <div className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-1 text-amber-800">
              <span className="font-semibold">{summary.poam}</span> POA&M
            </div>
            <div className="flex items-center gap-2 rounded-md bg-slate-100 px-3 py-1 text-slate-800">
              <span className="font-semibold">{summary.notMet}</span> NOT MET
            </div>
            <form action={cloneAsTemplateAction}>
              <input type="hidden" name="projectId" value={project.id} />
              <FormSubmit size="sm" variant="outline" pendingLabel="Cloning...">
                Clone as template
              </FormSubmit>
            </form>
          </div>
        </CardHeader>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Project tools</CardTitle>
          <Tabs
            tabs={[
              { id: "scope", label: "Scope" },
              { id: "checklist", label: "Checklist" },
              { id: "poam", label: "POA&M" },
              { id: "evidence", label: "Evidence" },
              { id: "export", label: "Export" },
            ]}
            active={tab}
            onChange={(id) => setTab(id as any)}
          />
        </CardHeader>
        <CardContent className="space-y-6">
          {tab === "scope" && <ScopeForm scope={project.scope} />}
          {tab === "checklist" && <ChecklistTable checklist={project.checklist} />}
          {tab === "poam" && <PoamSection checklist={project.checklist} />}
          {tab === "evidence" && <EvidenceSection checklist={project.checklist} projectId={project.id} />}
          {tab === "export" && <ExportSection projectId={project.id} />}
        </CardContent>
      </Card>
    </div>
  );
}

function ScopeForm({ scope }: { scope: ScopeData }) {
  const cageCodes = scope.cageCodes?.join(", ") || "";
  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">Assessment scope</h3>
        <p className="text-sm text-muted-foreground">CAGE codes, boundary, SSP metadata, attestor info.</p>
      </div>
      <form action={updateScopeAction} className="grid gap-4 md:grid-cols-2">
        <input type="hidden" name="projectId" value={scope.projectId} />
        <div className="space-y-1">
          <Label>CAGE Codes</Label>
          <Input name="cageCodes" defaultValue={cageCodes} placeholder="1CAGE, 2TEST" />
        </div>
        <div className="space-y-1">
          <Label>Systems</Label>
          <Input name="systems" defaultValue={scope.systems ?? ""} placeholder="ERP, email, enclave" />
        </div>
        <div className="space-y-1 md:col-span-2">
          <Label>Boundary notes</Label>
          <Textarea name="boundaryNotes" defaultValue={scope.boundaryNotes ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>SSP Name</Label>
          <Input name="sspName" defaultValue={scope.sspName ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>SSP Version</Label>
          <Input name="sspVersion" defaultValue={scope.sspVersion ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>SSP Date</Label>
          <Input type="date" name="sspDate" defaultValue={scope.sspDate ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>Assessor type</Label>
          <Select name="assessorType" defaultValue={scope.assessorType}>
            <option value="SELF">Self</option>
            <option value="THIRD_PARTY">Third party</option>
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Attestor name</Label>
          <Input name="attestorName" defaultValue={scope.attestorName ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>Attestor title</Label>
          <Input name="attestorTitle" defaultValue={scope.attestorTitle ?? ""} />
        </div>
        <div className="space-y-1">
          <Label>Attestor email</Label>
          <Input type="email" name="attestorEmail" defaultValue={scope.attestorEmail ?? ""} />
        </div>
        <div className="md:col-span-2">
          <FormSubmit pendingLabel="Saving scope...">Save scope</FormSubmit>
        </div>
      </form>
    </div>
  );
}

function ChecklistTable({ checklist }: { checklist: ChecklistItem[] }) {
  const [family, setFamily] = useState("all");
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");

  const families = useMemo(() => Array.from(new Set(checklist.map((c) => c.family))).sort(), [checklist]);

  const filtered = useMemo(() => {
    return checklist.filter((item) => {
      const matchesFamily = family === "all" || item.family === family;
      const matchesStatus = status === "all" || item.status === status;
      const matchesSearch =
        item.title.toLowerCase().includes(search.toLowerCase()) ||
        item.requirementId.toLowerCase().includes(search.toLowerCase());
      return matchesFamily && matchesStatus && matchesSearch;
    });
  }, [checklist, family, status, search]);

  const badgeVariant: Record<string, "success" | "warning" | "outline"> = {
    MET: "success",
    POAM: "warning",
    NOT_MET: "outline",
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Input placeholder="Search requirements" className="w-full max-w-xs" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select value={family} onChange={(e) => setFamily(e.target.value)} className="w-40">
          <option value="all">All families</option>
          {families.map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value)} className="w-36">
          <option value="all">All statuses</option>
          <option value="MET">MET</option>
          <option value="NOT_MET">NOT MET</option>
          <option value="POAM">POA&M</option>
        </Select>
      </div>
      <div className="overflow-hidden rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-36">Req ID</TableHead>
              <TableHead>Title</TableHead>
              <TableHead className="w-32">Status</TableHead>
              <TableHead className="w-64">Notes</TableHead>
              <TableHead className="w-36">Last updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((req) => (
              <TableRow key={req.id}>
                <TableCell className="font-medium">
                  <div>{req.requirementId}</div>
                  <div className="text-xs text-muted-foreground">{req.family}</div>
                </TableCell>
                <TableCell>
                  <div className="font-semibold">{req.title}</div>
                  <div className="text-xs text-muted-foreground line-clamp-2">{req.description}</div>
                </TableCell>
                <TableCell>
                  <Badge variant={badgeVariant[req.status]}>{req.status}</Badge>
                </TableCell>
                <TableCell>
                  <form action={updateChecklistAction} className="space-y-2">
                    <input type="hidden" name="projectRequirementId" value={req.id} />
                    <Select name="status" defaultValue={req.status}>
                      <option value="MET">MET</option>
                      <option value="NOT_MET">NOT MET</option>
                      <option value="POAM">POA&M</option>
                    </Select>
                    <Textarea name="notes" defaultValue={req.notes ?? ""} rows={3} />
                    <FormSubmit size="sm" pendingLabel="Saving...">
                      Save
                    </FormSubmit>
                  </form>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{formatDate(req.lastUpdatedAt)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function PoamSection({ checklist }: { checklist: ChecklistItem[] }) {
  const poam = checklist.filter((c) => c.status === "POAM");
  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-lg font-semibold">Plan of Actions & Milestones</h3>
        <p className="text-sm text-muted-foreground">Items flagged as POA&M with 180-day timers.</p>
      </div>
      {poam.length === 0 && (
        <div className="rounded-md border bg-slate-50 px-4 py-3 text-sm text-muted-foreground">No POA&M items.</div>
      )}
      <div className="space-y-4">
        {poam.map((req) => {
          const timer = poamDaysRemaining(req.poamStartDate);
          return (
            <div key={req.id} className="rounded-lg border bg-white p-4 shadow-sm">
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <div className="text-sm font-semibold">
                    {req.requirementId} · {req.title}
                  </div>
                  <div className="text-xs text-muted-foreground">POA&M days remaining: {timer.days}</div>
                </div>
                <Badge variant={timer.overdue ? "destructive" : "warning"}>
                  {timer.overdue ? "Overdue" : `${timer.days} days left`}
                </Badge>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-[2fr,1fr]">
                <div className="space-y-2">
                  {req.poamItems.length ? (
                    req.poamItems.map((poamItem) => (
                      <div key={poamItem.id} className="rounded-md border px-3 py-2">
                        <div className="text-sm font-semibold">{poamItem.weakness}</div>
                        <div className="text-sm text-muted-foreground">{poamItem.plannedAction}</div>
                        <div className="text-xs text-muted-foreground">Owner: {poamItem.owner} · Due {formatDate(poamItem.dueDate)}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-sm text-muted-foreground">No POA&M entries yet.</div>
                  )}
                </div>
                <form action={upsertPoamAction} className="space-y-2 rounded-md border bg-slate-50 p-3">
                  <input type="hidden" name="projectRequirementId" value={req.id} />
                  <div className="space-y-1">
                    <Label>Weakness</Label>
                    <Input name="weakness" required />
                  </div>
                  <div className="space-y-1">
                    <Label>Planned action</Label>
                    <Textarea name="plannedAction" rows={2} required />
                  </div>
                  <div className="space-y-1">
                    <Label>Owner</Label>
                    <Input name="owner" required />
                  </div>
                  <div className="space-y-1">
                    <Label>Due date</Label>
                    <Input type="date" name="dueDate" required />
                  </div>
                  <FormSubmit className="w-full" pendingLabel="Saving POA&M...">
                    Save POA&M
                  </FormSubmit>
                </form>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function EvidenceSection({ checklist, projectId }: { checklist: ChecklistItem[]; projectId: string }) {
  const router = useRouter();
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleUpload(reqId: string, formData: FormData) {
    setError(null);
    const file = formData.get("file") as File | null;
    if (!file) {
      setError("File required");
      return;
    }
    setUploading(reqId);
    const description = (formData.get("description") as string) || "";
    const payload = {
      projectRequirementId: reqId,
      filename: file.name,
      mimeType: file.type || "application/octet-stream",
      size: file.size,
      description,
    };
    try {
      const res = await fetch("/api/evidence/upload-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to create signed URL");
      }
      const data = await res.json();
      const uploadRes = await fetch(data.url, {
        method: "PUT",
        headers: { "Content-Type": payload.mimeType },
        body: file,
      });
      if (!uploadRes.ok) {
        throw new Error("Upload failed");
      }
      router.refresh();
    } catch (err: any) {
      setError(err.message || "Upload failed");
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">
        Upload sanitized evidence only. Do not store anything labeled CUI.
      </div>
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="space-y-3">
        {checklist.map((req) => (
          <div key={req.id} className="rounded-lg border bg-white p-4 shadow-sm">
            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
              <div>
                <div className="text-sm font-semibold">
                  {req.requirementId} · {req.title}
                </div>
                <div className="text-xs text-muted-foreground">Prompts: {req.evidencePrompts.join("; ")}</div>
              </div>
              <Badge variant="outline">{req.status}</Badge>
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-[2fr,1fr]">
              <div>
                {req.evidenceItems.length === 0 && <div className="text-sm text-muted-foreground">No evidence uploaded.</div>}
                <div className="space-y-2">
                  {req.evidenceItems.map((item) => (
                    <div key={item.id} className="rounded-md border px-3 py-2">
                      <div className="text-sm font-semibold">{item.filename}</div>
                      <div className="text-xs text-muted-foreground">
                        {item.mimeType} · {(item.size / 1024).toFixed(1)} KB · {formatDate(item.createdAt)}
                      </div>
                      {item.description && <div className="text-sm">{item.description}</div>}
                      {item.objectName && (
                        <div className="text-xs text-muted-foreground">Stored in bucket: {item.bucket || "n/a"}</div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <form
                className="space-y-2 rounded-md border bg-slate-50 p-3"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  await handleUpload(req.id, fd);
                  e.currentTarget.reset();
                }}
              >
                <div className="space-y-1 text-sm">
                  <Label>Evidence file</Label>
                  <Input name="file" type="file" required />
                </div>
                <div className="space-y-1 text-sm">
                  <Label>Description (optional)</Label>
                  <Input name="description" placeholder="What does this file prove?" />
                </div>
                <Button type="submit" className="w-full" disabled={uploading === req.id}>
                  {uploading === req.id ? "Uploading..." : "Upload evidence"}
                </Button>
                <div className="text-[11px] text-muted-foreground">
                  Files stored in GCS via signed URL. Max size enforced by browser/GCS.
                </div>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function ExportSection({ projectId }: { projectId: string }) {
  const [status, setStatus] = useState<string | null>(null);

  async function handleExport() {
    setStatus("Generating...");
    try {
      const res = await fetch(`/api/export/${projectId}`);
      if (res.headers.get("content-type")?.includes("application/zip")) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `EvidencePack_${projectId}.zip`;
        a.click();
        URL.revokeObjectURL(url);
        setStatus("Download ready");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Export failed");
      if (data.url) {
        window.open(data.url, "_blank");
        setStatus("Signed URL ready");
      } else {
        setStatus("Export completed");
      }
    } catch (err: any) {
      setStatus(err.message || "Export failed");
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-lg font-semibold">Generate Export Pack (ZIP)</h3>
        <p className="text-sm text-muted-foreground">
          Summary HTML, Scope.json, Requirements.csv, POAM.csv, SPRS_Submission_Worksheet.csv. If GCS configured, file is uploaded and a signed URL is returned.
        </p>
      </div>
      <Button onClick={handleExport}>Generate Export Pack</Button>
      {status && <div className="text-sm text-muted-foreground">{status}</div>}
    </div>
  );
}

