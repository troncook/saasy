import Image from "next/image";

import { getSessionUser } from "@/lib/session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function Home() {
  const session = await getSessionUser();
  if (session?.email) redirect("/app");
  redirect("/login");
}

export const runtime = "nodejs";
