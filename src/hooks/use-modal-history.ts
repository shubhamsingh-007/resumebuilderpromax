import { useEffect, useRef } from "react";

/**
 * Pending history-cleanup timers keyed by modalKey so a React StrictMode
 * unmount/remount cycle (which completes synchronously before setTimeout 0)
 * cancels the cleanup instead of firing a stray history.back() popstate.
 */
const pendingBackTimers = new Map<string, number>();

function cancelPendingBack(modalKey: string) {
  const timerId = pendingBackTimers.get(modalKey);
  if (timerId !== undefined) {
    window.clearTimeout(timerId);
    pendingBackTimers.delete(modalKey);
  }
}

function scheduleHistoryBack(modalKey: string) {
  cancelPendingBack(modalKey);
  const timerId = window.setTimeout(() => {
    pendingBackTimers.delete(modalKey);
    if (window.history.state?.__rfModal === modalKey) {
      try {
        window.history.back();
      } catch {
        // Ignore in restricted history environments
      }
    }
  }, 0);
  pendingBackTimers.set(modalKey, timerId);
}

/**
 * Integrates a full-screen mobile modal with the browser / Android back button.
 * Pushes a lightweight history entry on open so pressing Back closes the modal
 * instead of navigating away from the current route.
 */
export function useModalHistory(open: boolean, onClose: () => void, modalKey: string) {
  const pushedRef = useRef(false);
  const closedByPopRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (typeof window === "undefined" || !modalKey) return undefined;

    if (open) {
      cancelPendingBack(modalKey);
      closedByPopRef.current = false;

      if (!pushedRef.current) {
        if (window.history.state?.__rfModal === modalKey) {
          // Reuse existing entry after a StrictMode remount
          pushedRef.current = true;
        } else {
          try {
            const currentState =
              window.history.state && typeof window.history.state === "object"
                ? window.history.state
                : {};
            window.history.pushState({ ...currentState, __rfModal: modalKey }, "");
            pushedRef.current = true;
          } catch {
            // Ignore in restricted history environments
          }
        }
      }

      const handlePopState = () => {
        if (!pushedRef.current) return;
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
      if (pushedRef.current && window.history.state?.__rfModal === modalKey) {
        pushedRef.current = false;
        scheduleHistoryBack(modalKey);
      }
    };
  }, [modalKey]);
}
