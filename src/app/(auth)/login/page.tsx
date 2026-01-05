import Link from "next/link";
import { Suspense } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { LoginForm } from "./login-form";

export default function LoginPage() {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Sign in to EvidencePack</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Suspense>
          <LoginForm />
        </Suspense>
        <p className="text-sm text-muted-foreground">
          Need an account?{" "}
          <Link href="/register" className="text-primary hover:underline">
            Register your org
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}

