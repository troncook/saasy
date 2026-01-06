"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { firebaseAuth, googleProvider } from "@/lib/firebase-client";
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  UserCredential,
  getIdToken,
} from "firebase/auth";

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const registered = searchParams.get("registered");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function persistSession(cred: UserCredential) {
    const idToken = await getIdToken(cred.user, true);
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) throw new Error("Could not start session");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;

    try {
      if (!firebaseAuth) throw new Error("Auth not ready");
      const cred = await signInWithEmailAndPassword(firebaseAuth, email, password);
      await persistSession(cred);
      router.push("/app");
    } catch (err) {
      console.error(err);
      setError("Invalid email or password");
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setError(null);
    setLoading(true);
    try {
      if (!firebaseAuth || !googleProvider) throw new Error("Auth not ready");
      const cred = await signInWithPopup(firebaseAuth, googleProvider);
      await persistSession(cred);
      router.push("/app");
    } catch (err) {
      console.error(err);
      setError("Google sign-in failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      {registered && <div className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-700">Account created. Please sign in.</div>}
      {error && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      <div className="space-y-1">
        <Label htmlFor="email">Email</Label>
        <Input id="email" name="email" type="email" required autoComplete="email" />
      </div>
      <div className="space-y-1">
        <Label htmlFor="password">Password</Label>
        <Input id="password" name="password" type="password" required autoComplete="current-password" />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Signing in..." : "Sign in"}
      </Button>
      <Button type="button" variant="outline" className="w-full" disabled={loading} onClick={handleGoogle}>
        {loading ? "Signing in..." : "Sign in with Google"}
      </Button>
      <p className="text-xs text-muted-foreground">Demo: owner@example.com / Password123!</p>
    </form>
  );
}

