import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Calendar,
  Check,
  KeyRound,
  Loader2,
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
import { markOAuthSignInStarted } from "@/lib/pending-download";
import { DEV_TEST_USER, isDevTestAuthEnabled, signInDevTestUser } from "@/lib/dev-test-auth";
import { checkIsTelemetryAdmin, trackEvent } from "@/lib/telemetry";

type Mode = "login" | "signup" | "forgot" | "otp-request" | "otp-verify";
type OAuthProvider = "google" | "linkedin_oidc";

const OTP_LENGTH = 6;
const OTP_RESEND_SECONDS = 30;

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
  "otp-request": "Sign in with a 6-digit code",
  "otp-verify": "Check your inbox",
};

function formatProviderName(provider: string): string {
  if (provider === "google") return "Google";
  if (provider === "linkedin_oidc" || provider === "linkedin") return "LinkedIn";
  if (provider === "email") return "Email";
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}

function getProviderSummary(user: AccountUser): {
  label: string;
  hasGoogle: boolean;
  hasLinkedIn: boolean;
  hasEmail: boolean;
  oauthOnlyProviderName: string | null;
} {
  if (user.isDevTest) {
    return {
      label: "Dev Test Mode (local)",
      hasGoogle: false,
      hasLinkedIn: false,
      hasEmail: false,
      oauthOnlyProviderName: null,
    };
  }
  const providers = new Set(
    [user.provider, ...(user.providers ?? [])].filter((p): p is string => Boolean(p)),
  );
  const hasGoogle = providers.has("google");
  const hasLinkedIn = providers.has("linkedin_oidc") || providers.has("linkedin");
  const hasEmail = providers.has("email") || providers.size === 0;

  const oauthNames: string[] = [];
  if (hasGoogle) oauthNames.push("Google");
  if (hasLinkedIn) oauthNames.push("LinkedIn");
  for (const p of providers) {
    if (p !== "google" && p !== "linkedin_oidc" && p !== "linkedin" && p !== "email") {
      oauthNames.push(formatProviderName(p));
    }
  }

  const oauthOnlyProviderName = !hasEmail && oauthNames.length > 0 ? oauthNames.join(" & ") : null;

  if (oauthNames.length > 0 && hasEmail) {
    return {
      label: `${oauthNames.join(", ")} & Email`,
      hasGoogle,
      hasLinkedIn,
      hasEmail,
      oauthOnlyProviderName: null,
    };
  }
  if (oauthNames.length === 1) {
    return {
      label: `${oauthNames[0]} Account`,
      hasGoogle,
      hasLinkedIn,
      hasEmail: false,
      oauthOnlyProviderName,
    };
  }
  if (oauthNames.length > 1) {
    return {
      label: oauthNames.join(" & "),
      hasGoogle,
      hasLinkedIn,
      hasEmail: false,
      oauthOnlyProviderName,
    };
  }
  return {
    label: "Email & Password",
    hasGoogle: false,
    hasLinkedIn: false,
    hasEmail: true,
    oauthOnlyProviderName: null,
  };
}

function formatMemberSince(iso?: string): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function GoogleMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.55-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.29V6.61H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.39l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.61l4 3.1c.94-2.84 3.59-4.95 6.71-4.95z"
      />
    </svg>
  );
}

function LinkedInMark() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="#0A66C2" aria-hidden="true">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
    </svg>
  );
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
  /** Same-site path the confirmation or OAuth redirect should bring the user back to. */
  returnTo?: string | undefined;
}) {
  useModalHistory(open, () => onOpenChange(false), "account-dialog");
  const [mode, setMode] = useState<Mode>(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpDigits, setOtpDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [resendSeconds, setResendSeconds] = useState(0);
  const [busy, setBusy] = useState(false);
  const [oauthBusy, setOauthBusy] = useState<OAuthProvider | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setError("");
      setNotice("");
      setOauthBusy(null);
      setBusy(false);
      setOtpDigits(Array(OTP_LENGTH).fill(""));
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = window.setTimeout(() => setResendSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendSeconds]);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError("");
    setNotice("");
    if (next === "otp-verify") {
      setOtpDigits(Array(OTP_LENGTH).fill(""));
    }
  };

  const resolveRedirectUrl = () => {
    const rawTarget = returnTo ?? window.location.pathname + window.location.search;
    return new URL(oauthReturnPath(rawTarget), window.location.origin).href;
  };

  const handleOAuthSignIn = async (provider: OAuthProvider) => {
    setError("");
    setNotice("");
    setOauthBusy(provider);
    try {
      markOAuthSignInStarted(provider);
      const { error: failure } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: resolveRedirectUrl(),
        },
      });
      if (failure) throw failure;
    } catch (failure) {
      setOauthBusy(null);
      setError(
        failure instanceof Error
          ? failure.message
          : "Couldn't start sign-in with that provider. Please try again.",
      );
    }
  };

  const sendOtpCode = async (address: string) => {
    const { error: failure } = await supabase.auth.signInWithOtp({
      email: address,
      options: {
        shouldCreateUser: true,
        emailRedirectTo: resolveRedirectUrl(),
      },
    });
    if (failure) throw failure;
    setResendSeconds(OTP_RESEND_SECONDS);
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
            emailRedirectTo: resolveRedirectUrl(),
            data: { display_name: name.trim() },
          },
        });
        if (failure) throw failure;
        trackEvent("auth_completed", { method: "email", action: "signup" });
        setPassword("");
        if (data.session) onOpenChange(false);
        else
          setNotice("Check your email and click the link we sent to finish creating your account.");
      } else if (mode === "forgot") {
        const { error: failure } = await supabase.auth.resetPasswordForEmail(address, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (failure) throw failure;
        setNotice("If that email has an account, a link to set a new password is on its way.");
      } else if (mode === "otp-request") {
        await sendOtpCode(address);
        setOtpDigits(Array(OTP_LENGTH).fill(""));
        setMode("otp-verify");
        window.setTimeout(() => otpRefs.current[0]?.focus(), 30);
      } else if (mode === "otp-verify") {
        const code = otpDigits.join("");
        if (code.length < OTP_LENGTH) {
          setError("Enter all 6 digits from your email.");
          return;
        }
        const { error: failure } = await supabase.auth.verifyOtp({
          email: address,
          token: code,
          type: "email",
        });
        if (failure) throw failure;
        trackEvent("auth_completed", { method: "email_otp", action: "otp" });
        onOpenChange(false);
      }
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleOtpInputChange = (index: number, rawValue: string) => {
    const digits = rawValue.replace(/\D/g, "");
    if (!digits) {
      setOtpDigits((prev) => prev.map((d, i) => (i === index ? "" : d)));
      return;
    }
    if (digits.length > 1) {
      const next = [...otpDigits];
      for (let offset = 0; offset < digits.length && index + offset < OTP_LENGTH; offset += 1) {
        next[index + offset] = digits[offset] ?? "";
      }
      setOtpDigits(next);
      const nextFocus = Math.min(OTP_LENGTH - 1, index + digits.length);
      otpRefs.current[nextFocus]?.focus();
      return;
    }
    setOtpDigits((prev) => prev.map((d, i) => (i === index ? digits : d)));
    if (index < OTP_LENGTH - 1) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const text = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!text) return;
    event.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < text.length; i += 1) next[i] = text[i] ?? "";
    setOtpDigits(next);
    otpRefs.current[Math.min(OTP_LENGTH - 1, text.length)]?.focus();
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0 || busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      await sendOtpCode(email.trim());
      setNotice(`Sent a fresh 6-digit code to ${email.trim()}.`);
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : "Couldn't resend code. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  };

  const anyBusy = busy || oauthBusy !== null;
  const showSocialButtons = mode === "login" || mode === "signup";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-[400px] max-h-[90dvh] overflow-y-auto rounded-[18px] border-[#ECE7E4]">
        {(mode === "otp-request" || mode === "otp-verify" || mode === "forgot") && (
          <button
            type="button"
            onClick={() => switchMode(mode === "otp-verify" ? "otp-request" : "login")}
            className="inline-flex w-fit items-center gap-1 text-xs font-semibold text-slate-500 hover:text-[#18152B] transition-colors cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {mode === "otp-verify" ? "Change email" : "All sign-in options"}
          </button>
        )}

        <DialogHeader>
          <DialogTitle className="font-display text-lg font-extrabold text-[#18152B]">
            {TITLES[mode]}
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-600 leading-relaxed">
            {mode === "forgot"
              ? "Enter your email and we'll send you a link to choose a new password."
              : mode === "otp-request"
                ? "No password needed. We'll email a 6-digit code you enter right here."
                : mode === "otp-verify"
                  ? `We sent a 6-digit login code to ${email.trim()}. Stay on this tab and enter it below.`
                  : prompt ||
                    "Your resumes are saved to your account, so you can open them on any device."}
          </DialogDescription>
        </DialogHeader>

        {showSocialButtons && (
          <div className="space-y-2.5 pt-1">
            <Button
              type="button"
              variant="outline"
              disabled={anyBusy}
              onClick={() => void handleOAuthSignIn("google")}
              className="w-full h-11 rounded-xl border-[#DDD7D3] bg-white hover:bg-[#FAF7F5] text-[#18152B] font-semibold gap-2.5 shadow-[0_1px_2px_rgba(24,21,43,0.05)]"
            >
              {oauthBusy === "google" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Connecting to Google…
                </>
              ) : (
                <>
                  <GoogleMark />
                  Continue with Google
                </>
              )}
            </Button>

            <Button
              type="button"
              variant="outline"
              disabled={anyBusy}
              onClick={() => void handleOAuthSignIn("linkedin_oidc")}
              className="w-full h-11 rounded-xl border-[#DDD7D3] bg-white hover:bg-[#FAF7F5] text-[#18152B] font-semibold gap-2.5 shadow-[0_1px_2px_rgba(24,21,43,0.05)]"
            >
              {oauthBusy === "linkedin_oidc" ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-[#0A66C2]" />
                  Connecting to LinkedIn…
                </>
              ) : (
                <>
                  <LinkedInMark />
                  Continue with LinkedIn
                </>
              )}
            </Button>

            <div className="relative py-2 flex items-center">
              <div className="flex-1 border-t border-[#ECE7E4]" />
              <span className="px-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                or continue with email
              </span>
              <div className="flex-1 border-t border-[#ECE7E4]" />
            </div>
          </div>
        )}

        <form onSubmit={submit} className="grid gap-3.5">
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

          {mode !== "otp-verify" && (
            <div className="grid gap-1.5">
              <Label htmlFor="account-email">Email</Label>
              <Input
                id="account-email"
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          )}

          {(mode === "login" || mode === "signup") && (
            <div className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor="account-password">Password</Label>
                {mode === "login" && (
                  <button
                    type="button"
                    className="text-xs text-slate-500 hover:text-brand-primary underline underline-offset-2 cursor-pointer"
                    onClick={() => switchMode("forgot")}
                  >
                    Forgot?
                  </button>
                )}
              </div>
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

          {mode === "otp-verify" && (
            <div
              className="flex items-center justify-between gap-1.5 py-1"
              role="group"
              aria-label="6-digit verification code"
            >
              {otpDigits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    otpRefs.current[index] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={1}
                  aria-label={`Digit ${index + 1}`}
                  value={digit}
                  onChange={(e) => handleOtpInputChange(index, e.target.value)}
                  onKeyDown={(e) => handleOtpKeyDown(index, e)}
                  onPaste={handleOtpPaste}
                  className="h-12 w-11 rounded-xl border border-[#DDD7D3] bg-white text-center text-lg font-bold text-[#18152B] transition-colors focus:border-brand-primary focus:outline-hidden focus:ring-2 focus:ring-brand-primary/20"
                />
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-destructive">
              {error}
            </p>
          )}
          {notice && (
            <p
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
            >
              {notice}
            </p>
          )}

          <Button
            type="submit"
            disabled={anyBusy}
            className="h-10 rounded-xl bg-[#292524] hover:bg-[#1C1917] text-white font-semibold"
          >
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : mode === "signup"
                  ? "Create account"
                  : mode === "forgot"
                    ? "Send reset link"
                    : mode === "otp-request"
                      ? "Send 6-digit code"
                      : "Verify & sign in"}
          </Button>

          {mode === "otp-verify" && (
            <div className="text-center">
              <button
                type="button"
                disabled={resendSeconds > 0 || anyBusy}
                onClick={() => void handleResendOtp()}
                className="text-xs font-medium text-slate-600 hover:text-[#18152B] disabled:text-slate-400 underline underline-offset-4 disabled:no-underline cursor-pointer disabled:cursor-default"
              >
                {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : "Resend 6-digit code"}
              </button>
            </div>
          )}

          {isDevTestAuthEnabled() && showSocialButtons && (
            <div className="pt-2 border-t border-dashed border-slate-200 space-y-1.5">
              <Button
                type="button"
                variant="outline"
                disabled={anyBusy}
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

        {showSocialButtons && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#ECE7E4] pt-3 text-xs">
            <button
              type="button"
              className="font-semibold text-brand-primary hover:underline underline-offset-4 cursor-pointer"
              onClick={() => switchMode("otp-request")}
            >
              Email me a 6-digit code
            </button>
            {mode === "login" ? (
              <button
                type="button"
                className="text-slate-600 hover:text-[#18152B] underline underline-offset-4 cursor-pointer"
                onClick={() => switchMode("signup")}
              >
                Create account
              </button>
            ) : (
              <button
                type="button"
                className="text-slate-600 hover:text-[#18152B] underline underline-offset-4 cursor-pointer"
                onClick={() => switchMode("login")}
              >
                Back to log in
              </button>
            )}
          </div>
        )}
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
                {providerInfo.oauthOnlyProviderName
                  ? `Signed in with ${providerInfo.oauthOnlyProviderName} (${user.email})`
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
            ) : providerInfo.oauthOnlyProviderName ? (
              <p className="text-xs text-slate-600 rounded-xl bg-[#FBF8F6] border border-[#ECE7E4] px-3 py-2.5">
                Your account is linked to {providerInfo.oauthOnlyProviderName} ({user.email}).
                Manage your password and 2-step verification directly in your{" "}
                {providerInfo.oauthOnlyProviderName} account settings.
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
