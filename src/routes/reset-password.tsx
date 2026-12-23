import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Choose a new password — ResumeFlow Studio" },
      { name: "description", content: "Set a new password for your ResumeFlow Studio account." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Choose a new password — ResumeFlow Studio" },
      {
        property: "og:description",
        content: "Set a new password for your ResumeFlow Studio account.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ResetPassword,
});

function ResetPassword() {
  const navigate = useNavigate();
  const [fromLink, setFromLink] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    // The emailed link carries type=recovery; without it this page has nothing to reset.
    if (window.location.hash.includes("type=recovery")) {
      setFromLink(true);
      return;
    }
    void supabase.auth.getSession().then(({ data }) => setFromLink(Boolean(data.session)));
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    const { error: failure } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (failure) {
      setError(failure.message);
      return;
    }
    await navigate({ to: "/", replace: true });
  };

  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4 py-6 pt-safe pb-safe">
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">Choose a new password</h1>
        {fromLink === false ? (
          <p className="mt-3 text-sm text-muted-foreground">
            This link is no longer valid. Go back and use "Forgot password?" to get a new one.
          </p>
        ) : (
          <form onSubmit={submit} className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="new-password">New password</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy || fromLink === null}>
              {busy ? "Please wait…" : "Save new password"}
            </Button>
          </form>
        )}
        <Link to="/" className="mt-4 inline-block text-sm underline underline-offset-4">
          Back to my resumes
        </Link>
      </div>
    </div>
  );
}
