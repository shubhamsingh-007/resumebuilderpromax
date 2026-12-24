import { useEffect, useState, type FormEvent } from "react";

import { DarkAccountIcon, DarkLogOutIcon } from "@/components/DarkSectionIcon";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useModalHistory } from "@/hooks/use-modal-history";
import type { AccountStatus, AccountUser } from "@/hooks/use-resume-account";
import { supabase } from "@/integrations/supabase/client";

type Mode = "login" | "signup" | "forgot";

export const ACCOUNT_STATUS_TEXT: Record<AccountStatus, string> = {
  guest: "",
  loading: "Loading your resumes…",
  pending: "Your latest changes are waiting to sync.",
  saving: "Saving…",
  saved: "All changes saved to your account.",
  offline: "You're offline. Changes will sync when you're back online.",
  error: "Couldn't save the latest changes. They stay in this browser and will be retried.",
  conflict: "A resume was changed on another device and needs your review.",
};

const TITLES: Record<Mode, string> = {
  login: "Log in",
  signup: "Create your account",
  forgot: "Reset your password",
};

export function AccountDialog({
  open,
  onOpenChange,
  initialMode = "login",
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which form the window shows each time it opens. */
  initialMode?: "login" | "signup";
}) {
  useModalHistory(open, () => onOpenChange(false), "account-dialog");
  const [mode, setMode] = useState<Mode>(initialMode);
  useEffect(() => {
    if (open) setMode(initialMode);
  }, [open, initialMode]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setNotice("");
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const address = email.trim();
      if (mode === "login") {
        const { error: failure } = await supabase.auth.signInWithPassword({
          email: address,
          password,
        });
        if (failure) throw failure;
        setPassword("");
        onOpenChange(false);
      } else if (mode === "signup") {
        const { data, error: failure } = await supabase.auth.signUp({
          email: address,
          password,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: name.trim() },
          },
        });
        if (failure) throw failure;
        setPassword("");
        if (data.session) onOpenChange(false);
        else
          setNotice("Check your email and click the link we sent to finish creating your account.");
      } else {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) throw failure;
        setNotice("If that email has an account, a link to set a new password is on its way.");
      }
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-sm max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{TITLES[mode]}</DialogTitle>
          <DialogDescription>
            {mode === "forgot"
              ? "Enter your email and we'll send you a link to choose a new password."
              : "Your resumes are saved to your account, so you can open them on any device."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="grid gap-4">
          {mode === "signup" && (
            <div className="grid gap-1.5">
              <Label htmlFor="account-name">Name</Label>
              <Input
                id="account-name"
                autoComplete="name"
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="account-email">Email</Label>
            <Input
              id="account-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {mode !== "forgot" && (
            <div className="grid gap-1.5">
              <Label htmlFor="account-password">Password</Label>
              <Input
                id="account-password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm text-foreground">
              {notice}
            </p>
          )}
          <Button type="submit" disabled={busy}>
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : mode === "signup"
                  ? "Create account"
                  : "Send reset link"}
          </Button>
        </form>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          {mode === "login" ? (
            <>
              <button
                type="button"
                className="underline underline-offset-4"
                onClick={() => switchMode("signup")}
              >
                Create an account
              </button>
              <button
                type="button"
                className="text-muted-foreground underline underline-offset-4"
                onClick={() => switchMode("forgot")}
              >
                Forgot password?
              </button>
            </>
          ) : (
            <button
              type="button"
              className="underline underline-offset-4"
              onClick={() => switchMode("login")}
            >
              Back to log in
            </button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function AccountButton({
  user,
  status,
  onLogin,
  onLogout,
}: {
  user: AccountUser | null;
  status: AccountStatus;
  onLogin: () => void;
  onLogout: () => void;
}) {
  if (!user) {
    return (
      <button
        type="button"
        onClick={onLogin}
        aria-label="Log in"
        className="h-9 px-3 shrink-0 rounded-[10px] border border-slate-200 bg-white hover:bg-[#F3F2F7] flex items-center gap-2 text-sm font-semibold text-[#18152B] shadow-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#BE185D]"
      >
        <DarkAccountIcon className="w-4 h-4 text-[#18152B]" />
        <span className="hidden lg:inline">Log in</span>
      </button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Account"
          className="h-9 shrink-0 rounded-[10px] border border-slate-200 bg-white hover:bg-[#F3F2F7] pl-1.5 pr-1.5 lg:pr-3 flex items-center gap-2 text-sm font-semibold text-[#18152B] shadow-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#BE185D]"
        >
          <span className="w-6 h-6 rounded-[7px] bg-[#18152B] text-white text-xs font-bold uppercase flex items-center justify-center">
            {(user.name || user.email).charAt(0) || "?"}
          </span>
          <span data-testid="account-name" className="hidden lg:inline max-w-32 truncate">
            {user.name || user.email}
          </span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="truncate">
          {user.name || user.email}
          {user.name && (
            <span className="block truncate text-xs font-normal text-slate-600">{user.email}</span>
          )}
        </DropdownMenuLabel>
        <p className="px-2.5 pb-1.5 text-xs text-slate-600">{ACCOUNT_STATUS_TEXT[status]}</p>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onLogout}>
          <DarkLogOutIcon className="w-4 h-4 text-[#18152B]" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
