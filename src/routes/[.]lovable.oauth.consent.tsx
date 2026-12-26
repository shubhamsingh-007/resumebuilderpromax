import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AccountDialog } from "@/components/ResumeAccount";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

const SCOPE_LABELS: Record<string, string> = {
  openid: "Confirm who you are",
  profile: "Share your basic profile",
  email: "Share your email address",
};

type Details = {
  clientName: string;
  redirectUri: string;
  scopes: string[];
};

type View =
  | { kind: "checking" }
  | { kind: "signedOut" }
  | { kind: "loading" }
  | { kind: "ready"; details: Details }
  | { kind: "redirecting" }
  | { kind: "failed"; message: string };

export const Route = createFileRoute("/.lovable/oauth/consent")({
  // The sign-in session lives in the browser, so this page renders there only.
  ssr: false,
  validateSearch: (s: Record<string, unknown>): { authorization_id?: string } =>
    typeof s["authorization_id"] === "string" && s["authorization_id"]
      ? { authorization_id: s["authorization_id"] }
      : {},
  head: () => ({
    meta: [
      { title: "Connect an assistant — Resume Typeset" },
      {
        name: "description",
        content: "Approve or cancel an assistant's request to use your account.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Consent,
  errorComponent: ({ error }: ErrorComponentProps) => (
    <Shell>
      <p role="alert" className="text-sm text-destructive">
        Could not load this connection request:{" "}
        {error instanceof Error ? error.message : "unknown error"}
      </p>
    </Shell>
  ),
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background text-foreground grid place-items-center p-4">
      <div className="w-full max-w-md rounded-xl border bg-card p-6 shadow-sm grid gap-4">
        {children}
      </div>
    </main>
  );
}

function Consent() {
  const { authorization_id: authorizationId } = Route.useSearch();
  const [view, setView] = useState<View>({ kind: "checking" });
  const [email, setEmail] = useState<string | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      setSignedIn(Boolean(data.session));
      setEmail(data.session?.user.email ?? null);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      setSignedIn(Boolean(session));
      setEmail(session?.user.email ?? null);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!authorizationId) {
      setView({
        kind: "failed",
        message: "This connection link is incomplete. Start again from your assistant.",
      });
      return;
    }
    if (signedIn === null) return;
    if (!signedIn) {
      setView({ kind: "signedOut" });
      return;
    }
    let active = true;
    setLoginOpen(false);
    setView({ kind: "loading" });
    void supabase.auth.oauth.getAuthorizationDetails(authorizationId).then(({ data, error }) => {
      if (!active) return;
      if (error || !data) {
        setView({
          kind: "failed",
          message:
            "This connection request has expired or is no longer valid. Start again from your assistant.",
        });
        return;
      }
      if (!("client" in data)) {
        setView({ kind: "redirecting" });
        window.location.href = data.redirect_url;
        return;
      }
      setView({
        kind: "ready",
        details: {
          clientName: data.client.name || "An assistant",
          redirectUri: data.redirect_uri,
          scopes: (data.scope ?? "").split(/\s+/).filter(Boolean),
        },
      });
    });
    return () => {
      active = false;
    };
  }, [authorizationId, signedIn]);

  async function decide(approve: boolean) {
    if (!authorizationId) return;
    setBusy(true);
    setActionError("");
    const { data, error } = approve
      ? await supabase.auth.oauth.approveAuthorization(authorizationId)
      : await supabase.auth.oauth.denyAuthorization(authorizationId);
    if (error || !data?.redirect_url) {
      setBusy(false);
      setActionError(
        approve
          ? "The connection could not be approved. Please try again."
          : "The connection could not be cancelled. Please try again.",
      );
      return;
    }
    window.location.href = data.redirect_url;
  }

  const returnTo =
    typeof window === "undefined" ? "/" : window.location.pathname + window.location.search;

  if (view.kind === "checking" || view.kind === "loading" || view.kind === "redirecting") {
    return (
      <Shell>
        <p role="status" className="text-sm text-muted-foreground">
          {view.kind === "redirecting" ? "Returning to your assistant…" : "Loading…"}
        </p>
      </Shell>
    );
  }

  if (view.kind === "failed") {
    return (
      <Shell>
        <h1 className="text-lg font-semibold">Connection request unavailable</h1>
        <p role="alert" className="text-sm text-destructive">
          {view.message}
        </p>
      </Shell>
    );
  }

  if (view.kind === "signedOut") {
    return (
      <Shell>
        <h1 className="text-lg font-semibold">Connect an assistant to Resume Typeset</h1>
        <p className="text-sm text-muted-foreground">
          Log in to choose whether the assistant may use your account.
        </p>
        <Button onClick={() => setLoginOpen(true)}>Log in to continue</Button>
        <AccountDialog
          open={loginOpen}
          onOpenChange={setLoginOpen}
          returnTo={returnTo}
          prompt="Log in to continue connecting your assistant."
        />
      </Shell>
    );
  }

  const { details } = view;
  let redirectHost = details.redirectUri;
  try {
    redirectHost = new URL(details.redirectUri).host;
  } catch {
    // Show the raw value when it is not a web address.
  }

  return (
    <Shell>
      <h1 className="text-lg font-semibold">Connect {details.clientName} to Resume Typeset</h1>
      <p className="text-sm">
        This lets {details.clientName} use this app as you. It will be able to read your saved
        resumes and your Job Tracker.
      </p>
      <dl className="grid gap-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Signed in as</dt>
          <dd className="break-all">{email ?? "your account"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Returns to</dt>
          <dd className="break-all">{redirectHost}</dd>
        </div>
      </dl>
      {details.scopes.length > 0 && (
        <ul className="list-disc pl-5 text-sm">
          {details.scopes.map((scope) => (
            <li key={scope}>
              {SCOPE_LABELS[scope] ?? `Additional permission requested: ${scope}`}
            </li>
          ))}
        </ul>
      )}
      <p className="text-xs text-muted-foreground">
        This does not bypass this app's permissions: only your own data is reachable.
      </p>
      {actionError && (
        <p role="alert" className="text-sm text-destructive">
          {actionError}
        </p>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        <Button disabled={busy} onClick={() => void decide(true)}>
          Approve
        </Button>
        <Button variant="outline" disabled={busy} onClick={() => void decide(false)}>
          Cancel connection
        </Button>
      </div>
      <button
        type="button"
        className="text-xs text-muted-foreground underline underline-offset-4 justify-self-start"
        onClick={() => void supabase.auth.signOut()}
      >
        Use a different account
      </button>
    </Shell>
  );
}
