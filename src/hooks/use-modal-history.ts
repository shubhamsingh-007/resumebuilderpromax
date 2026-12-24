import { useEffect, useRef } from "react";

/**
 * Tracks modal keys whose history entries need to be popped on programmatic close.
 * Coalesced into a single setTimeout(0) so:
 * 1. React StrictMode unmount/remount cancels the pending pop synchronously.
 * 2. Closing multiple stacked modals in the same tick issues a single history.go(-k).
 */
const pendingCloseKeys = new Set<string>();
let flushTimer: number | null = null;

function getModalStack(state: unknown): string[] {
  if (!state || typeof state !== "object") return [];
  const record = state as Record<string, unknown>;
  const raw = record["__rfModalStack"];
  if (Array.isArray(raw)) {
    return raw.filter((v): v is string => typeof v === "string");
  }
  const single = record["__rfModal"];
  return typeof single === "string" ? [single] : [];
}

function cancelPendingBack(modalKey: string) {
  pendingCloseKeys.delete(modalKey);
  if (pendingCloseKeys.size === 0 && flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
}

function scheduleHistoryBack(modalKey: string) {
  pendingCloseKeys.add(modalKey);
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    const stack = getModalStack(window.history.state);
    let popCount = 0;
    for (let i = stack.length - 1; i >= 0; i -= 1) {
      const key = stack[i];
      if (key && pendingCloseKeys.has(key)) {
        pendingCloseKeys.delete(key);
        popCount += 1;
      } else {
        break;
      }
    }
    pendingCloseKeys.clear();
    if (popCount > 0) {
      try {
        if (popCount === 1) {
          window.history.back();
        } else {
          window.history.go(-popCount);
        }
      } catch {
        // Ignore in restricted history environments
      }
    }
  }, 0);
}

/**
 * Integrates a modal, drawer, sheet, or nested sub-view with the browser / Android
 * Back button. Pushes a lightweight history entry on open so pressing Back closes
 * only the topmost overlay instead of navigating away from the current route.
 */
export function useModalHistory(open: boolean, onClose: () => void, modalKey: string) {
  const pushedRef = useRef(false);
  const closedByPopRef = useRef(false);
  const openRef = useRef(open);
  openRef.current = open;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (typeof window === "undefined" || !modalKey) return undefined;

    if (open) {
      cancelPendingBack(modalKey);
      closedByPopRef.current = false;

      if (!pushedRef.current) {
        const currentStack = getModalStack(window.history.state);
        if (currentStack.includes(modalKey)) {
          // Reuse existing entry after a StrictMode remount
          pushedRef.current = true;
        } else {
          try {
            const currentState =
              window.history.state && typeof window.history.state === "object"
                ? (window.history.state as Record<string, unknown>)
                : {};
            const nextStack = [...currentStack, modalKey];
            window.history.pushState(
              { ...currentState, __rfModal: modalKey, __rfModalStack: nextStack },
              "",
            );
            pushedRef.current = true;
          } catch {
            // Ignore in restricted history environments
          }
        }
      }

      const handlePopState = (event: PopStateEvent) => {
        if (!pushedRef.current) return;
        const nextStack = getModalStack(event.state);
        // A child modal stacked above this one was popped; keep this modal open.
        if (nextStack.includes(modalKey)) return;
        pushedRef.current = false;
        closedByPopRef.current = true;
        onCloseRef.current();
      };

      window.addEventListener("popstate", handlePopState);
      return () => {
        window.removeEventListener("popstate", handlePopState);
      };
    }

    // Modal was closed programmatically (Close button / Escape): clean up our history entry
    if (pushedRef.current && !closedByPopRef.current) {
      pushedRef.current = false;
      scheduleHistoryBack(modalKey);
    }
    closedByPopRef.current = false;
    return undefined;
  }, [open, modalKey]);

  // Clean up if component unmounts while open (deferred so StrictMode remount cancels it)
  useEffect(() => {
    if (typeof window === "undefined" || !modalKey) return undefined;
    cancelPendingBack(modalKey);
    return () => {
      if (pushedRef.current && getModalStack(window.history.state).includes(modalKey)) {
        pushedRef.current = false;
        scheduleHistoryBack(modalKey);
      }
    };
  }, [modalKey]);
}
