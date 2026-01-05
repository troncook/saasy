import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { SignOutButton } from "@/components/sign-out-button";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const org = session?.user?.orgId ? await prisma.org.findUnique({ where: { id: session.user.orgId } }) : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-4">
            <Link href="/app" className="text-lg font-semibold text-primary">
              EvidencePack
            </Link>
            <nav className="flex items-center gap-3 text-sm text-muted-foreground">
              <Link href="/app" className="hover:text-foreground">
                Dashboard
              </Link>
              <Link href="/app/clients" className="hover:text-foreground">
                Clients
              </Link>
              <Link href="/app/projects/new" className="hover:text-foreground">
                New Project
              </Link>
            </nav>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted-foreground">
            {session?.user && (
              <div className="text-right">
                <div className="font-semibold text-foreground">{session.user.email}</div>
                <div>{org?.name || "Org"}</div>
              </div>
            )}
            <SignOutButton />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}

export const runtime = "nodejs";

