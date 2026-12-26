import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";

import { useModalHistory } from "@/hooks/use-modal-history";
import { cn } from "@/lib/utils";

export type ResponsiveModalVariant = "sheet" | "fullscreen" | "dialog";

interface ResponsiveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  /**
   * "sheet": bottom sheet on mobile (<sm), centered dialog on desktop.
   * "fullscreen": full-screen 100dvh modal on mobile (<lg), large dialog on desktop.
   * "dialog": centered dialog with mobile edge margins and dvh scroll bounds.
   */
  variant?: ResponsiveModalVariant;
  /** Optional key to register Android/browser Back button closing while open. */
  historyKey?: string;
  /** Hide the default close button when rendering a custom header. */
  hideDefaultClose?: boolean;
  /** Visually hide the title (still exposed to screen readers). */
  hideTitle?: boolean;
  /** Return focus to a specific element when closing. */
  onCloseAutoFocus?: (event: Event) => void;
  className?: string;
  contentClassName?: string;
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * Shared accessible modal / bottom-sheet / full-screen-view primitive.
 * Built on Radix Dialog for WCAG AA role="dialog", focus trap, Escape handling,
 * and iOS Safari-compatible background scroll locking.
 */
export function ResponsiveModal({
  open,
  onOpenChange,
  title,
  description,
  variant = "sheet",
  historyKey,
  hideDefaultClose = false,
  hideTitle = false,
  onCloseAutoFocus,
  className,
  contentClassName,
  headerExtra,
  children,
}: ResponsiveModalProps) {
  useModalHistory(Boolean(historyKey && open), () => onOpenChange(false), historyKey ?? "");

  const positionClasses =
    variant === "fullscreen"
      ? "inset-0 h-[100dvh] w-full max-w-none rounded-none border-0 lg:inset-auto lg:left-1/2 lg:top-1/2 lg:h-auto lg:max-h-[90dvh] lg:w-[calc(100%-3rem)] lg:max-w-6xl lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-3xl lg:border"
      : variant === "sheet"
        ? "inset-x-0 bottom-0 top-auto max-h-[88dvh] w-full rounded-t-3xl border-t sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:border"
        : "left-1/2 top-1/2 max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border";

  const motionClasses =
    variant === "sheet"
      ? "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:slide-out-to-bottom sm:data-[state=closed]:slide-out-to-bottom-0 data-[state=open]:slide-in-from-bottom sm:data-[state=open]:slide-in-from-bottom-0 duration-200"
      : "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-180";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="no-print fixed inset-0 z-50 bg-[#18152B]/45 dark:bg-black/70 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-150" />
        <DialogPrimitive.Content
          aria-label={hideTitle ? title : undefined}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            "no-print fixed z-50 flex flex-col bg-background text-foreground border-border shadow-2xl outline-hidden overflow-hidden",
            positionClasses,
            motionClasses,
            className,
          )}
        >
          {variant === "sheet" && (
            <div className="sm:hidden flex justify-center pt-2.5 pb-1 shrink-0" aria-hidden="true">
              <div className="h-1.5 w-10 rounded-full bg-muted-foreground/25" />
            </div>
          )}

          {!hideTitle ? (
            <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-border shrink-0 pt-safe">
              <div className="min-w-0 flex-1">
                <DialogPrimitive.Title className="text-base sm:text-lg font-extrabold tracking-tight text-foreground truncate">
                  {title}
                </DialogPrimitive.Title>
                {description && (
                  <DialogPrimitive.Description className="text-xs text-muted-foreground mt-0.5">
                    {description}
                  </DialogPrimitive.Description>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {headerExtra}
                {!hideDefaultClose && (
                  <DialogPrimitive.Close
                    aria-label="Close"
                    className="touch-target inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
                  >
                    <X className="h-5 w-5" />
                  </DialogPrimitive.Close>
                )}
              </div>
            </div>
          ) : (
            <>
              <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="sr-only">
                  {description}
                </DialogPrimitive.Description>
              )}
            </>
          )}

          <div
            className={cn(
              "flex-1 min-h-0 overflow-y-auto overscroll-contain",
              variant === "sheet" && "pb-safe",
              contentClassName,
            )}
          >
            {children}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
