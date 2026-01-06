import { NextResponse } from "next/server";
import { getFirebaseAdminAuth } from "@/lib/firebaseAdmin";
import { sessionCookieName } from "@/lib/session";
import { prisma } from "@/lib/db";

export async function POST(req: Request) {
  const { idToken } = await req.json().catch(() => ({}));
  if (!idToken) return NextResponse.json({ error: "Missing idToken" }, { status: 400 });

  try {
    const admin = getFirebaseAdminAuth();
    const decoded = await admin.verifyIdToken(idToken, true);
    const email = decoded.email;
    if (!email) return NextResponse.json({ error: "Email missing" }, { status: 400 });

    // Ensure user/org exist in Prisma
    let dbUser = await prisma.user.findUnique({ where: { email } });
    if (!dbUser) {
      const org = await prisma.org.create({ data: { name: `Org for ${email}` } });
      dbUser = await prisma.user.create({
        data: {
          email,
          name: decoded.name || email,
          passwordHash: "",
          role: "OWNER",
          orgId: org.id,
        },
      });
      await admin.setCustomUserClaims(decoded.uid, { orgId: org.id, role: "OWNER" });
    }

    // Attach org/role if present in custom claims
    const expiresIn = 1000 * 60 * 60 * 24 * 5; // 5 days
    const sessionCookie = await admin.createSessionCookie(idToken, { expiresIn });

    const res = NextResponse.json({ ok: true, email: decoded.email });
    res.cookies.set(sessionCookieName, sessionCookie, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/",
      maxAge: expiresIn / 1000,
    });
    return res;
  } catch (err) {
    console.error("session verify failed", err);
    return NextResponse.json({ error: "Invalid token", detail: (err as Error)?.message ?? "verifyIdToken failed" }, { status: 401 });
  }
}

