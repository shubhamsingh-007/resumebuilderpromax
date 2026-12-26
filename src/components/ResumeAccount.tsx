import { useEffect, useState, type FormEvent } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  Check,
  KeyRound,
  Mail,
  Palette,
  RotateCcw,
  Settings,
  ShieldCheck,
  Trash2,
} from "lucide-react";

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
import { deleteAccount } from "@/lib/account.functions";
import {
  APP_ACCENT_EVENT,
  APP_ACCENT_PRESETS,
  DEFAULT_APP_ACCENT_ID,
  normalizeAppAccentId,
  readStoredAppAccent,
  setLocalAppAccent,
  type AppAccentId,
} from "@/lib/app-accent";
import { oauthReturnPath } from "@/lib/oauth-return-path";
import { DEV_TEST_USER, isDevTestAuthEnabled, signInDevTestUser } from "@/lib/dev-test-auth";
import { checkIsTelemetryAdmin, trackEvent } from "@/lib/telemetry";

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

function getProviderSummary(user: AccountUser): {
  label: string;
  hasGoogle: boolean;
  hasEmail: boolean;
} {
  if (user.isDevTest) {
    return { label: "Dev Test Mode (local)", hasGoogle: false, hasEmail: false };
  }
  const providers = new Set(
    [user.provider, ...(user.providers ?? [])].filter((p): p is string => Boolean(p)),
  );
  const hasGoogle = providers.has("google");
  const hasEmail = providers.has("email") || providers.size === 0;
  if (hasGoogle && hasEmail) return { label: "Google & Email", hasGoogle, hasEmail };
  if (hasGoogle) return { label: "Google Account", hasGoogle, hasEmail: false };
  const other = [...providers].find((p) => p !== "email");
  if (other) {
    const capitalized = other.charAt(0).toUpperCase() + other.slice(1);
    return { label: capitalized, hasGoogle: false, hasEmail };
  }
  return { label: "Email & Password", hasGoogle: false, hasEmail: true };
}

function formatMemberSince(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function AccountDialog({
  open,
  onOpenChange,
  initialMode = "login",
  prompt,
  returnTo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Which form the window shows each time it opens. */
  initialMode?: "login" | "signup";
  /** Optional context message shown above the form (e.g. when gated by download). */
  prompt?: string | undefined;
  /** Same-site path the confirmation email should bring a new account back to. */
  returnTo?: string | undefined;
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
        trackEvent("auth_completed", { method: "email", action: "login" });
        setPassword("");
        onOpenChange(false);
      } else if (mode === "signup") {
        const { data, error: failure } = await supabase.auth.signUp({
          email: address,
          password,
          options: {
            emailRedirectTo: returnTo
              ? new URL(oauthReturnPath(returnTo), window.location.origin).href
              : window.location.origin,
            data: { display_name: name.trim() },
          },
        });
        if (failure) throw failure;
        trackEvent("auth_completed", { method: "email", action: "signup" });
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
              : prompt ||
                "Your resumes are saved to your account, so you can open them on any device."}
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
          {isDevTestAuthEnabled() && mode !== "forgot" && (
            <div className="pt-2 border-t border-dashed border-slate-200 space-y-1.5">
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => {
                  signInDevTestUser();
                  onOpenChange(false);
                }}
                className="w-full border-slate-200 bg-[#FAF9FC] hover:bg-[#F3F2F7] text-[#18152B] font-semibold"
              >
                Quick Test Login (Dev only)
              </Button>
              <p className="text-[11px] text-center text-slate-500">
                Signs in locally as {DEV_TEST_USER.email} · Hidden in production
              </p>
            </div>
          )}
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

export function AccountSettingsDialog({
  open,
  onOpenChange,
  user,
  status,
  onUpdateName,
  onLogout,
  onAccountDeleted,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AccountUser | null;
  status?: AccountStatus;
  onUpdateName: (name: string) => Promise<void>;
  onLogout: () => Promise<void> | void;
  onAccountDeleted: () => Promise<void> | void;
}) {
  useModalHistory(open, () => onOpenChange(false), "account-settings-dialog");
  const runDeleteAccount = useServerFn(deleteAccount);

  const [displayName, setDisplayName] = useState(user?.name ?? "");
  const [nameBusy, setNameBusy] = useState(false);
  const [nameNotice, setNameNotice] = useState("");
  const [nameError, setNameError] = useState("");

  const [resetBusy, setResetBusy] = useState(false);
  const [passwordFormOpen, setPasswordFormOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [activeAccent, setActiveAccent] = useState<AppAccentId>(() => readStoredAppAccent());
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!open || !user || user.isDevTest) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    void checkIsTelemetryAdmin().then((allowed) => {
      if (!cancelled) setIsAdmin(allowed);
    });
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  useEffect(() => {
    if (open && user) {
      setDisplayName(user.name ?? "");
      setNameNotice("");
      setNameError("");
      setPasswordFormOpen(false);
      setNewPassword("");
      setConfirmPassword("");
      setPasswordNotice("");
      setPasswordError("");
      setDeleteOpen(false);
      setDeleteConfirmText("");
      setDeleteError("");
      setActiveAccent(readStoredAppAccent());
    }
  }, [open, user]);

  useEffect(() => {
    const onAccentChange = (event: Event) => {
      const detail = (event as CustomEvent<AppAccentId>).detail;
      setActiveAccent(normalizeAppAccentId(detail));
    };
    window.addEventListener(APP_ACCENT_EVENT, onAccentChange);
    return () => window.removeEventListener(APP_ACCENT_EVENT, onAccentChange);
  }, []);

  if (!user) return null;

  const providerInfo = getProviderSummary(user);
  const memberSince = formatMemberSince(user.createdAt);
  const trimmedName = displayName.trim();
  const nameUnchanged = trimmedName === (user.name ?? "").trim();

  const handleSaveName = async (event: FormEvent) => {
    event.preventDefault();
    if (!trimmedName || nameUnchanged) return;
    setNameBusy(true);
    setNameError("");
    setNameNotice("");
    try {
      await onUpdateName(trimmedName);
      setNameNotice("Account name saved.");
    } catch (failure) {
      setNameError(failure instanceof Error ? failure.message : "Couldn't update account name.");
    } finally {
      setNameBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    setResetBusy(true);
    setPasswordError("");
    setPasswordNotice("");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      if (error) throw error;
      setPasswordNotice(`Password reset link sent to ${user.email}.`);
    } catch (failure) {
      setPasswordError(
        failure instanceof Error ? failure.message : "Couldn't send password reset email.",
      );
    } finally {
      setResetBusy(false);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordNotice("");
    if (newPassword.length < 6) {
      setPasswordError("Password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match.");
      return;
    }
    setPasswordBusy(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword("");
      setConfirmPassword("");
      setPasswordFormOpen(false);
      setPasswordNotice("Password updated successfully.");
    } catch (failure) {
      setPasswordError(failure instanceof Error ? failure.message : "Couldn't update password.");
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== "DELETE") return;
    setDeleteBusy(true);
    setDeleteError("");
    try {
      if (!user.isDevTest) {
        await runDeleteAccount();
      }
      await onAccountDeleted();
      onOpenChange(false);
    } catch (failure) {
      setDeleteError(
        failure instanceof Error ? failure.message : "Couldn't delete your account right now.",
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleSelectAccent = (nextId: AppAccentId) => {
    setActiveAccent(nextId);
    setLocalAppAccent(nextId);
    trackEvent("app_accent_changed", { accent_id: nextId });
    if (!user.isDevTest) {
      void supabase.auth.updateUser({ data: { app_accent: nextId } }).catch(() => {});
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-[18px] border-[#ECE7E4]">
        <DialogHeader>
          <DialogTitle className="text-xl font-bold text-[#18152B] font-display">
            Account settings
          </DialogTitle>
          <DialogDescription>
            Manage your profile, app appearance, sign-in method, and account data.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 pt-1">
          {/* ACCOUNT OVERVIEW */}
          <section className="rounded-2xl border border-[#ECE7E4] bg-[#FBF8F6] p-4 space-y-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#18152B] text-base font-bold uppercase text-white">
                {(user.name || user.email).charAt(0) || "?"}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold text-[#18152B]">
                  {user.name || user.email}
                </div>
                <div className="truncate text-xs text-slate-600 flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5 shrink-0 text-slate-500" />
                  <span className="truncate">{user.email}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECE7E4] bg-white px-2.5 py-1 font-semibold text-[#18152B]">
                <ShieldCheck className="w-3.5 h-3.5 text-brand-primary" />
                {providerInfo.hasGoogle
                  ? `Signed in with Google (${user.email})`
                  : providerInfo.label}
              </span>
              {memberSince && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#ECE7E4] bg-white px-2.5 py-1 text-slate-600">
                  <Calendar className="w-3.5 h-3.5 text-slate-500" />
                  Member since {memberSince}
                </span>
              )}
            </div>

            {status && status !== "guest" && ACCOUNT_STATUS_TEXT[status] && (
              <p className="text-xs text-slate-600 border-t border-[#ECE7E4] pt-2.5">
                {ACCOUNT_STATUS_TEXT[status]}
              </p>
            )}
          </section>

          {/* PROFILE NAME */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Profile</h3>
            <form onSubmit={handleSaveName} className="space-y-2">
              <Label htmlFor="settings-account-name" className="text-sm font-medium text-[#18152B]">
                Account name
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="settings-account-name"
                  value={displayName}
                  maxLength={80}
                  placeholder="Your name"
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setNameNotice("");
                    setNameError("");
                  }}
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={nameBusy || !trimmedName || nameUnchanged}
                  className="shrink-0 bg-[#18152B] hover:bg-[#272245] text-white"
                >
                  {nameBusy ? "Saving…" : "Save"}
                </Button>
              </div>
              {nameNotice && (
                <p role="status" className="text-xs text-emerald-700 flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" /> {nameNotice}
                </p>
              )}
              {nameError && (
                <p role="alert" className="text-xs text-destructive">
                  {nameError}
                </p>
              )}
            </form>
          </section>

          {/* APPEARANCE */}
          <section
            className="space-y-2.5 border-t border-[#ECE7E4] pt-4"
            data-testid="account-appearance-section"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5" /> Appearance
              </h3>
              {activeAccent !== DEFAULT_APP_ACCENT_ID && (
                <button
                  type="button"
                  onClick={() => handleSelectAccent(DEFAULT_APP_ACCENT_ID)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-brand-primary transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset to default
                </button>
              )}
            </div>
            <p className="text-xs text-slate-600">
              Choose an accent color for the app interface. Your resume colors stay unchanged.
            </p>
            <div
              role="radiogroup"
              aria-label="App accent color"
              className="grid grid-cols-2 sm:grid-cols-3 gap-2"
            >
              {APP_ACCENT_PRESETS.map((preset) => {
                const selected = activeAccent === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    data-testid={`app-accent-${preset.id}`}
                    onClick={() => handleSelectAccent(preset.id)}
                    className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary ${
                      selected
                        ? "border-brand-primary bg-brand-selected-bg text-brand-selected-text"
                        : "border-[#ECE7E4] bg-white text-[#18152B] hover:border-slate-300 hover:bg-[#FBF8F6]"
                    }`}
                  >
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-2xs ring-1 ring-black/10"
                      style={{ backgroundColor: preset.primary }}
                      aria-hidden="true"
                    >
                      {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                    </span>
                    <span className="truncate text-xs font-semibold">{preset.name}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* PASSWORD & SECURITY */}
          <section className="space-y-2.5 border-t border-[#ECE7E4] pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5" /> Password &amp; security
            </h3>

            {user.isDevTest ? (
              <p className="text-xs text-slate-600 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] px-3 py-2.5">
                You&apos;re using the local Dev Test account. Password reset and security actions
                are only available for real accounts.
              </p>
            ) : providerInfo.hasGoogle && !providerInfo.hasEmail ? (
              <p className="text-xs text-slate-600 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] px-3 py-2.5">
                Your account is linked to Google ({user.email}). Manage your password and 2-step
                verification directly in your Google Account settings.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={resetBusy}
                    onClick={() => void handleSendResetEmail()}
                  >
                    {resetBusy ? "Sending…" : "Send password reset email"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPasswordFormOpen((v) => !v);
                      setPasswordError("");
                      setPasswordNotice("");
                    }}
                  >
                    {passwordFormOpen ? "Cancel" : "Change password"}
                  </Button>
                </div>

                {passwordFormOpen && (
                  <form
                    onSubmit={handleChangePassword}
                    className="rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] p-3.5 space-y-3"
                  >
                    <div className="grid gap-1.5">
                      <Label htmlFor="settings-new-password" className="text-xs">
                        New password
                      </Label>
                      <Input
                        id="settings-new-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                      />
                    </div>
                    <div className="grid gap-1.5">
                      <Label htmlFor="settings-confirm-password" className="text-xs">
                        Confirm new password
                      </Label>
                      <Input
                        id="settings-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                      />
                    </div>
                    <Button
                      type="submit"
                      size="sm"
                      disabled={passwordBusy}
                      className="bg-[#18152B] hover:bg-[#272245] text-white"
                    >
                      {passwordBusy ? "Updating…" : "Update password"}
                    </Button>
                  </form>
                )}

                {passwordNotice && (
                  <p role="status" className="text-xs text-emerald-700 flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 shrink-0" /> {passwordNotice}
                  </p>
                )}
                {passwordError && (
                  <p role="alert" className="text-xs text-destructive">
                    {passwordError}
                  </p>
                )}
              </div>
            )}
          </section>

          {/* DANGER ZONE */}
          <section className="space-y-2.5 border-t border-[#ECE7E4] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" /> Danger zone
              </h3>
              {!deleteOpen && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setDeleteOpen(true)}
                  className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete account
                </Button>
              )}
            </div>

            {deleteOpen && (
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-3">
                <p className="text-xs text-rose-900 leading-relaxed">
                  {user.isDevTest
                    ? "This clears the local Dev Test job board data and signs you out of Dev Test Mode."
                    : "This permanently deletes your account, all saved resumes, job tracker applications, interview notes, resume snapshots, and uploaded attachments. This cannot be undone."}
                </p>
                <div className="grid gap-1.5">
                  <Label htmlFor="settings-delete-confirm" className="text-xs text-rose-900">
                    Type <span className="font-bold">DELETE</span> to confirm
                  </Label>
                  <Input
                    id="settings-delete-confirm"
                    value={deleteConfirmText}
                    onChange={(e) => setDeleteConfirmText(e.target.value)}
                    placeholder="DELETE"
                    className="bg-white border-rose-200"
                  />
                </div>
                {deleteError && (
                  <p role="alert" className="text-xs text-rose-700 font-medium">
                    {deleteError}
                  </p>
                )}
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    disabled={deleteBusy || deleteConfirmText.trim() !== "DELETE"}
                    onClick={() => void handleDeleteAccount()}
                  >
                    {deleteBusy ? "Deleting…" : "Permanently delete account"}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={deleteBusy}
                    onClick={() => {
                      setDeleteOpen(false);
                      setDeleteConfirmText("");
                      setDeleteError("");
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </section>

          {isAdmin && (
            <section className="space-y-2 border-t border-[#ECE7E4] pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5" /> Founder tools
              </h3>
              <a
                href="/admin/analytics"
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center gap-2 rounded-xl border border-[#ECE7E4] bg-[#FBF8F6] px-3.5 py-2 text-xs font-semibold text-[#18152B] hover:border-brand-primary hover:bg-brand-selected-bg transition-colors"
              >
                <BarChart3 className="w-3.5 h-3.5 text-brand-primary" />
                Open Founder Analytics
              </a>
            </section>
          )}

          {/* FOOTER ACTIONS */}
          <div className="flex items-center justify-between gap-2 border-t border-[#ECE7E4] pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                void onLogout();
              }}
              className="gap-1.5"
            >
              <DarkLogOutIcon className="w-3.5 h-3.5 text-[#18152B]" />
              Log out
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => onOpenChange(false)}>
              Done
            </Button>
          </div>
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
  onOpenSettings,
}: {
  user: AccountUser | null;
  status: AccountStatus;
  onLogin: () => void;
  onLogout: () => void;
  onOpenSettings?: () => void;
}) {
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    if (!user || user.isDevTest) {
      setIsAdmin(false);
      return;
    }
    let cancelled = false;
    void checkIsTelemetryAdmin().then((allowed) => {
      if (!cancelled) setIsAdmin(allowed);
    });
    return () => {
      cancelled = true;
    };
  }, [user]);

  if (!user) {
    return (
      <button
        type="button"
        onClick={onLogin}
        aria-label="Log in"
        className="h-9 px-3 shrink-0 rounded-[10px] border border-slate-200 bg-white hover:bg-[#F3F2F7] flex items-center gap-2 text-sm font-semibold text-[#18152B] shadow-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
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
          className="h-9 shrink-0 rounded-[10px] border border-slate-200 bg-white hover:bg-[#F3F2F7] pl-1.5 pr-1.5 lg:pr-3 flex items-center gap-2 text-sm font-semibold text-[#18152B] shadow-xs transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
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
        {onOpenSettings && (
          <DropdownMenuItem onSelect={onOpenSettings}>
            <Settings className="w-4 h-4 text-[#18152B]" /> Account settings
          </DropdownMenuItem>
        )}
        {isAdmin && (
          <DropdownMenuItem asChild>
            <a href="/admin/analytics">
              <BarChart3 className="w-4 h-4 text-[#18152B]" /> Founder analytics
            </a>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={onLogout}>
          <DarkLogOutIcon className="w-4 h-4 text-[#18152B]" /> Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
