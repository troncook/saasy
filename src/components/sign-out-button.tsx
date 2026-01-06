"use client";

import { Button } from "@/components/ui/button";
import { firebaseAuth } from "@/lib/firebase-client";
import { useTransition } from "react";
import { signOut as firebaseSignOut } from "firebase/auth";

export function SignOutButton() {
  const [pending, startTransition] = useTransition();

  async function handleSignOut() {
    if (firebaseAuth) {
      await firebaseSignOut(firebaseAuth).catch(() => null);
    }
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => null);
    window.location.href = "/login";
  }

  return (
    <Button variant="outline" size="sm" onClick={() => startTransition(handleSignOut)} disabled={pending}>
      {pending ? "Signing out..." : "Sign out"}
    </Button>
  );
}

