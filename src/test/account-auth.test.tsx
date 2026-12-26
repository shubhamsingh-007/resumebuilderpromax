import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  signInWithPasswordMock,
  signUpMock,
  resetPasswordForEmailMock,
  signInWithOAuthMock,
  signInWithOtpMock,
  verifyOtpMock,
} = vi.hoisted(() => ({
  signInWithPasswordMock: vi.fn(),
  signUpMock: vi.fn(),
  resetPasswordForEmailMock: vi.fn(),
  signInWithOAuthMock: vi.fn(),
  signInWithOtpMock: vi.fn(),
  verifyOtpMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      signInWithPassword: signInWithPasswordMock,
      signUp: signUpMock,
      resetPasswordForEmail: resetPasswordForEmailMock,
      signInWithOAuth: signInWithOAuthMock,
      signInWithOtp: signInWithOtpMock,
      verifyOtp: verifyOtpMock,
    },
  },
}));

vi.mock("@/lib/telemetry", () => ({
  trackEvent: vi.fn(),
  checkIsTelemetryAdmin: vi.fn().mockResolvedValue(false),
}));

vi.mock("@/lib/dev-test-auth", () => ({
  DEV_TEST_USER: { email: "dev@example.com" },
  isDevTestAuthEnabled: () => false,
  signInDevTestUser: vi.fn(),
}));

import { AccountDialog } from "@/components/ResumeAccount";
import {
  clearPendingDownload,
  consumePendingDownload,
  PENDING_DOWNLOAD_TTL_MS,
  readAuthRedirectError,
  savePendingDownload,
} from "@/lib/pending-download";

describe("pending-download & OAuth redirect helpers", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("saves and consumes a pending download intent once", () => {
    savePendingDownload("pdf", "resume-1");
    const intent = consumePendingDownload();
    expect(intent?.format).toBe("pdf");
    expect(intent?.resumeId).toBe("resume-1");
    expect(consumePendingDownload()).toBeNull();
  });

  it("expires stale pending downloads beyond TTL", () => {
    savePendingDownload("docx", "resume-2");
    const expired = consumePendingDownload(Date.now() + PENDING_DOWNLOAD_TTL_MS + 1000);
    expect(expired).toBeNull();
  });

  it("clears pending downloads explicitly", () => {
    savePendingDownload("pdf");
    clearPendingDownload();
    expect(consumePendingDownload()).toBeNull();
  });

  it("reads friendly OAuth cancellation and error descriptions", () => {
    expect(readAuthRedirectError("?error=access_denied", "")).toMatch(/cancelled/i);
    expect(readAuthRedirectError("", "#error=server_error&error_description=Provider+failed")).toBe(
      "Provider failed",
    );
    expect(readAuthRedirectError("", "")).toBeNull();
  });
});

describe("AccountDialog login methods", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    signInWithOAuthMock.mockResolvedValue({ data: { url: "https://auth.example" }, error: null });
    signInWithOtpMock.mockResolvedValue({ data: {}, error: null });
    verifyOtpMock.mockResolvedValue({ data: { session: {} }, error: null });
  });

  afterEach(() => {
    cleanup();
  });

  it("renders Google, LinkedIn, Email + Password by default, and 6-digit code option", () => {
    render(<AccountDialog open={true} onOpenChange={vi.fn()} />);

    expect(screen.getByRole("button", { name: /continue with google/i })).toBeTruthy();
    expect(screen.getByRole("button", { name: /continue with linkedin/i })).toBeTruthy();
    expect(screen.getByLabelText(/^email$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^password$/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: /email me a 6-digit code/i })).toBeTruthy();
  });

  it("starts Google OAuth with a safe redirect URL", async () => {
    render(<AccountDialog open={true} onOpenChange={vi.fn()} returnTo="/jobs" />);

    fireEvent.click(screen.getByRole("button", { name: /continue with google/i }));

    await waitFor(() => {
      expect(signInWithOAuthMock).toHaveBeenCalledWith({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/jobs`,
        },
      });
    });
  });

  it("starts LinkedIn OIDC OAuth with a safe redirect URL", async () => {
    render(<AccountDialog open={true} onOpenChange={vi.fn()} returnTo="/" />);

    fireEvent.click(screen.getByRole("button", { name: /continue with linkedin/i }));

    await waitFor(() => {
      expect(signInWithOAuthMock).toHaveBeenCalledWith({
        provider: "linkedin_oidc",
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
    });
  });

  it("sends and verifies a 6-digit Email OTP code", async () => {
    const onOpenChange = vi.fn();
    render(<AccountDialog open={true} onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByRole("button", { name: /email me a 6-digit code/i }));

    const emailInput = screen.getByLabelText(/^email$/i);
    fireEvent.change(emailInput, { target: { value: "shubham@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: /send 6-digit code/i }));

    await waitFor(() => {
      expect(signInWithOtpMock).toHaveBeenCalledWith({
        email: "shubham@example.com",
        options: expect.objectContaining({ shouldCreateUser: true }),
      });
    });

    await waitFor(() => {
      expect(screen.getByLabelText("Digit 1")).toBeTruthy();
    });

    const code = "482910";
    for (let i = 0; i < 6; i += 1) {
      fireEvent.change(screen.getByLabelText(`Digit ${i + 1}`), { target: { value: code[i] } });
    }

    fireEvent.click(screen.getByRole("button", { name: /verify & sign in/i }));

    await waitFor(() => {
      expect(verifyOtpMock).toHaveBeenCalledWith({
        email: "shubham@example.com",
        token: "482910",
        type: "email",
      });
      expect(onOpenChange).toHaveBeenCalledWith(false);
    });
  });
});
