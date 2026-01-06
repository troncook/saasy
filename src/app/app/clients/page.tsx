import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getSessionUser } from "@/lib/session";
import { prisma } from "@/lib/db";
import { EditClientCard, NewClientForm } from "./forms";

export const dynamic = "force-dynamic";

export default async function ClientsPage() {
  const session = await getSessionUser();
  if (!session?.orgId) return null;
  const clients = await prisma.client.findMany({
    where: { orgId: session.orgId },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-foreground">Clients</h1>
        <p className="text-sm text-muted-foreground">Track contractor clients or use one default internal client.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-[1.4fr,1fr]">
        <div className="grid gap-3">
          {clients.length === 0 && (
            <Card>
              <CardContent className="py-4 text-sm text-muted-foreground">No clients yet.</CardContent>
            </Card>
          )}
          {clients.map((client) => (
            <EditClientCard key={client.id} client={client} />
          ))}
        </div>
        <Card>
          <CardHeader>
            <CardTitle>New client</CardTitle>
          </CardHeader>
          <CardContent>
            <NewClientForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export const runtime = "nodejs";

