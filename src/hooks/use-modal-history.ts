import { useEffect, useRef } from "react";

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
    if (typeof window === "undefined") return undefined;

    if (open) {
      closedByPopRef.current = false;
      if (!pushedRef.current) {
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
      if (window.history.state?.__rfModal === modalKey) {
        try {
          window.history.back();
        } catch {
          // Ignore
        }
      }
    }
    closedByPopRef.current = false;
    return undefined;
  }, [open, modalKey]);

  // Clean up if component unmounts while open
  useEffect(() => {
    return () => {
      if (
        typeof window !== "undefined" &&
        pushedRef.current &&
        window.history.state?.__rfModal === modalKey
      ) {
        pushedRef.current = false;
        try {
          window.history.back();
        } catch {
          // Ignore
        }
      }
    };
  }, [modalKey]);
}
