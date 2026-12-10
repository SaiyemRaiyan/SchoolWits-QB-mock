"use client";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { signInWithGoogle } from "@/lib/api";

/** UI only. Every /api/admin route checks the session again. */
export function AdminGate() {
  return (
    <Card className="mx-auto mt-16 max-w-md">
      <CardContent className="grid gap-3 p-6 text-center">
        <h2 className="text-xl font-semibold text-ink">Admin sign-in required</h2>
        <p className="text-sm text-muted-foreground">
          This part of the site is for admins. Sign in with an admin account to continue; papers and
          modules stay open to everyone.
        </p>
        <Button onClick={() => void signInWithGoogle()} className="mt-2">
          Continue with Google
        </Button>
      </CardContent>
    </Card>
  );
}
