import { createProjectFromTemplateAction } from "@/app/actions";
import { FormSubmit } from "@/components/form-submit";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { CreateProjectForm } from "./forms";

export const dynamic = "force-dynamic";

export default async function NewProjectPage() {
  const session = await getSessionUser();
  if (!session?.orgId) return null;
  const [clients, templates] = await Promise.all([
    prisma.client.findMany({ where: { orgId: session.orgId }, orderBy: { name: "asc" } }),
    prisma.project.findMany({ where: { orgId: session.orgId, isTemplate: true }, orderBy: { updatedAt: "desc" } }),
  ]);

  return (
    <div className="grid gap-4 md:grid-cols-[1.2fr,1fr]">
      <Card>
        <CardHeader>
          <CardTitle>New project</CardTitle>
        </CardHeader>
        <CardContent>
          <CreateProjectForm clients={clients} />
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Templates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!templates.length && <div className="text-sm text-muted-foreground">No templates yet.</div>}
          {templates.map((template) => (
            <form key={template.id} action={createProjectFromTemplateAction} className="flex items-center justify-between rounded-md border px-3 py-2">
              <div>
                <div className="text-sm font-semibold">{template.name}</div>
                <div className="text-xs text-muted-foreground">{template.framework}</div>
              </div>
              <div className="flex items-center gap-2">
                <input type="hidden" name="templateId" value={template.id} />
                <FormSubmit size="sm" pendingLabel="Cloning...">
                  Use template
                </FormSubmit>
              </div>
            </form>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export const runtime = "nodejs";

