import { cookies } from "next/headers";
import { getFirebaseAdminAuth } from "@/lib/firebaseAdmin";
import { prisma } from "./db";

export type SessionUser = {
  uid: string;
  email: string;
  dbId?: string;
  orgId?: string;
  role?: string;
  name?: string | null;
};

const SESSION_COOKIE = "fp_session";

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieJar = await cookies();
  const cookie = cookieJar.get(SESSION_COOKIE);
  if (!cookie?.value) return null;
  try {
    const admin = getFirebaseAdminAuth();
    const decoded = await admin.verifySessionCookie(cookie.value, true);
    const base: SessionUser = {
      uid: decoded.uid,
      email: decoded.email || "",
      orgId: decoded.orgId as string | undefined,
      role: decoded.role as string | undefined,
      name: decoded.name || null,
    };
    if (base.email) {
      const dbUser = await prisma.user.findUnique({ where: { email: base.email } });
      if (dbUser) {
        base.orgId = base.orgId || dbUser.orgId;
        base.role = base.role || dbUser.role;
        base.dbId = dbUser.id;
      }
    }
    return base;
  } catch {
    return null;
  }
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, "", { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 0 });
}

export const sessionCookieName = SESSION_COOKIE;

