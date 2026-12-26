import { Link } from "@tanstack/react-router";
import { Briefcase, FileText } from "lucide-react";

import BrandMark from "@/components/BrandMark";
import { DarkAccountIcon, DarkLogOutIcon } from "@/components/DarkSectionIcon";
import { clearEnteredStudio, resetStudioNavToOverview } from "@/lib/studio-nav-state";

export interface SidebarUser {
  id: string;
  email: string;
  name?: string;
}

export function AppSidebar({
  active,
  user,
  onLogin,
  onLogout,
  onOpenSettings,
  onSelectResume,
  onLogoClick,
}: {
  active: "resume" | "jobs";
  user: SidebarUser | null;
  onLogin: () => void;
  onLogout: () => void;
  onOpenSettings?: () => void;
  onSelectResume?: () => void;
  onLogoClick?: () => void;
}) {
  const navItemClass = (isActive: boolean) =>
    `touch-target flex items-center justify-center lg:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-xs sm:text-sm transition cursor-pointer whitespace-nowrap ${
      isActive
        ? "bg-white font-bold text-[#18152B] shadow-xs"
        : "font-medium text-[#4A4658] hover:bg-white/60 hover:text-[#18152B]"
    }`;

  const handleGoToOverview = () => {
    resetStudioNavToOverview();
    onSelectResume?.();
  };

  return (
    <aside className="no-print flex shrink-0 flex-row items-center justify-between gap-2 sm:gap-3 border-b border-[#E7E2DC] bg-[#EFECE7] px-3 sm:px-4 py-2.5 sm:py-3 pt-[calc(var(--safe-top)+0.625rem)] lg:sticky lg:top-0 lg:h-dvh lg:w-60 lg:flex-col lg:items-stretch lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0 lg:flex-col lg:items-stretch lg:gap-6">
        {/* Brand */}
        <Link
          to="/"
          onClick={() => {
            clearEnteredStudio();
            onLogoClick?.();
          }}
          className="flex items-center gap-2.5 px-1 sm:px-1.5 shrink-0"
        >
          <BrandMark className="h-9 w-9" />
          <span className="hidden sm:inline whitespace-nowrap text-[17px] font-bold tracking-tight text-[#18152B] font-display">
            Resume <span className="text-brand-primary">Typeset</span>
          </span>
        </Link>

        {/* Primary navigation */}
        <nav
          aria-label="Main navigation"
          className="flex items-center gap-1 sm:gap-1.5 min-w-0 lg:flex-col lg:items-stretch lg:gap-1"
        >
          {active === "resume" ? (
            <button
              type="button"
              onClick={handleGoToOverview}
              aria-current="page"
              className={navItemClass(true)}
            >
              <FileText className="h-4 w-4 shrink-0" />
              <span>Resume</span>
            </button>
          ) : (
            <Link to="/" onClick={handleGoToOverview} className={navItemClass(false)}>
              <FileText className="h-4 w-4 shrink-0" />
              <span>Resume</span>
            </Link>
          )}

          <Link
            to="/jobs"
            aria-current={active === "jobs" ? "page" : undefined}
            className={navItemClass(active === "jobs")}
          >
            <Briefcase className="h-4 w-4 shrink-0" />
            <span>Jobs</span>
          </Link>
        </nav>
      </div>

      {/* Bottom account section */}
      <div className="flex items-center gap-1.5 shrink-0 lg:flex-col lg:items-stretch lg:border-t lg:border-[#E2DDD6] lg:pt-4">
        {user ? (
          <div className="flex items-center justify-between gap-1 rounded-xl px-1.5 sm:px-2 py-1">
            <button
              type="button"
              onClick={onOpenSettings}
              title="Account settings"
              aria-label="Account settings"
              className="touch-target flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-1.5 py-1 text-left transition hover:bg-white/70 cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-brand-primary"
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] bg-[#18152B] text-xs font-bold uppercase text-white">
                {(user.name || user.email).charAt(0) || <DarkAccountIcon className="h-3.5 w-3.5" />}
              </span>
              <div className="hidden min-w-0 lg:block">
                <div className="truncate text-xs font-bold text-[#18152B]">
                  {user.name || user.email}
                </div>
                {user.name && user.email && user.name !== user.email && (
                  <div className="truncate text-[11px] text-slate-500">{user.email}</div>
                )}
              </div>
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Log out"
              aria-label="Log out"
              className="touch-target inline-flex h-10 w-10 lg:h-8 lg:w-8 shrink-0 items-center justify-center rounded-lg text-[#18152B] transition hover:bg-white hover:text-rose-600 cursor-pointer"
            >
              <DarkLogOutIcon className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onLogin}
            aria-label="My account"
            className="touch-target flex items-center justify-center lg:justify-start gap-2 rounded-xl px-3 sm:px-4 py-2.5 text-left text-xs sm:text-sm font-medium text-[#4A4658] transition hover:bg-white/60 hover:text-[#18152B] cursor-pointer whitespace-nowrap"
          >
            <DarkAccountIcon className="h-4 w-4 shrink-0 text-[#18152B]" />
            <span className="hidden sm:inline">My account</span>
          </button>
        )}
      </div>
    </aside>
  );
}
