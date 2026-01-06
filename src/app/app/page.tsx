import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export const dynamic = "force-dynamic";

async function getProjects(orgId: string, search?: string) {
  const projects = await prisma.project.findMany({
    where: {
      orgId,
      name: search ? { contains: search, mode: "insensitive" } : undefined,
    },
    orderBy: { updatedAt: "desc" },
  });
  const counts = await prisma.projectRequirement.groupBy({
    by: ["projectId", "status"],
    where: { projectId: { in: projects.map((p) => p.id) } },
    _count: true,
  });
  return projects.map((project) => {
    const c = counts.filter((x) => x.projectId === project.id);
    const met = c.find((x) => x.status === "MET")?._count ?? 0;
    const poam = c.find((x) => x.status === "POAM")?._count ?? 0;
    const notMet = c.find((x) => x.status === "NOT_MET")?._count ?? 0;
    const total = met + poam + notMet;
    const progress = total ? Math.round((met / total) * 100) : 0;
    return { project, met, poam, notMet, total, progress };
  });
}

export default async function DashboardPage({ searchParams }: { searchParams: { q?: string } }) {
  const session = await getSessionUser();
  if (!session?.email || !session.orgId) return null;
  const query = searchParams.q;
  const org = await prisma.org.findUnique({ where: { id: session.orgId } });
  const projects = await getProjects(session.orgId, query);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Projects</h1>
          <p className="text-sm text-muted-foreground">
            Org: {org?.name || "Org"} · Manage assessments and export packs.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/app/projects/new"
            className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90"
          >
            New project
          </Link>
          <Link
            href="/app/clients"
            className="rounded-md border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted"
          >
            Clients
          </Link>
        </div>
      </div>

      <form className="flex max-w-md items-center gap-2">
        <Input name="q" placeholder="Search projects" defaultValue={query} />
        <button className="rounded-md border px-3 py-2 text-sm font-medium hover:bg-muted" type="submit">
          Filter
        </button>
      </form>

      {!projects.length && (
        <Card>
          <CardContent className="py-5 text-sm text-muted-foreground">No projects yet. Create one to get started.</CardContent>
        </Card>
      )}

      <div className="grid gap-3">
        {projects.map(({ project, met, poam, notMet, total, progress }) => (
          <Card key={project.id} className="border border-slate-200">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle className="text-lg">{project.name}</CardTitle>
                <div className="text-sm text-muted-foreground">
                  {project.framework} · Updated {project.updatedAt.toLocaleDateString()}
                </div>
              </div>
              <Badge variant={project.isTemplate ? "secondary" : "outline"}>{project.isTemplate ? "Template" : project.status}</Badge>
            </CardHeader>
            <CardContent className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div className="flex gap-4 text-sm text-muted-foreground">
                <div>
                  <span className="font-semibold text-foreground">{met}</span> MET
                </div>
                <div>
                  <span className="font-semibold text-foreground">{poam}</span> POA&M
                </div>
                <div>
                  <span className="font-semibold text-foreground">{notMet}</span> NOT MET
                </div>
                <div>
                  <span className="font-semibold text-foreground">{total}</span> total
                </div>
              </div>
              <div className="flex items-center gap-2">
                <div className="h-2 w-32 overflow-hidden rounded-full bg-slate-200">
                  <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                </div>
                <span className="text-sm text-muted-foreground">{progress}% MET</span>
              </div>
              <Link href={`/app/projects/${project.id}`} className="text-sm font-medium text-primary hover:underline">
                Open →
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export const runtime = "nodejs";

