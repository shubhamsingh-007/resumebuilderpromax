export const DEV_TEST_USER = {
  id: "dev-test-user",
  email: "test@resumetypeset.dev",
  name: "Test User (Dev)",
} as const;

const DEV_TEST_AUTH_KEY = "resumeflow_dev_test_user";
const DEV_TEST_NAME_KEY = "resumeflow_dev_test_name";
const DEV_BOARD_STORAGE_KEY = "resumeflow_dev_job_board_v1";
export const DEV_AUTH_EVENT = "resumeflow-dev-auth-change";

export interface DevTestUser {
  id: string;
  email: string;
  name: string;
  provider: "dev";
  providers: string[];
  isDevTest: true;
}

export function isDevTestAuthEnabled(): boolean {
  return Boolean(import.meta.env.DEV && import.meta.env.MODE !== "test");
}

export function isDevTestUserId(id: string | null | undefined): boolean {
  return isDevTestAuthEnabled() && id === DEV_TEST_USER.id;
}

export function getDevTestUser(): DevTestUser | null {
  if (!isDevTestAuthEnabled()) return null;
  try {
    if (
      typeof window !== "undefined" &&
      window.sessionStorage?.getItem(DEV_TEST_AUTH_KEY) === "1"
    ) {
      const savedName = window.sessionStorage?.getItem(DEV_TEST_NAME_KEY)?.trim();
      return {
        ...DEV_TEST_USER,
        name: savedName || DEV_TEST_USER.name,
        provider: "dev",
        providers: ["dev"],
        isDevTest: true,
      };
    }
  } catch {
    // Ignore storage restrictions
  }
  return null;
}

export function updateDevTestUserName(name: string): string {
  const trimmed = name.trim() || DEV_TEST_USER.name;
  if (!isDevTestAuthEnabled()) return trimmed;
  try {
    window.sessionStorage?.setItem(DEV_TEST_NAME_KEY, trimmed);
  } catch {
    // Ignore storage restrictions
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DEV_AUTH_EVENT));
  }
  return trimmed;
}

export function signInDevTestUser(): void {
  if (!isDevTestAuthEnabled()) return;
  try {
    window.sessionStorage?.setItem(DEV_TEST_AUTH_KEY, "1");
  } catch {
    // Ignore storage restrictions
  }
  window.dispatchEvent(new Event(DEV_AUTH_EVENT));
}

export function signOutDevTestUser(): void {
  try {
    window.sessionStorage?.removeItem(DEV_TEST_AUTH_KEY);
  } catch {
    // Ignore storage restrictions
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DEV_AUTH_EVENT));
  }
}

export function clearDevTestAccountData(): void {
  try {
    window.sessionStorage?.removeItem(DEV_TEST_NAME_KEY);
    window.sessionStorage?.removeItem(DEV_BOARD_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
  signOutDevTestUser();
}
