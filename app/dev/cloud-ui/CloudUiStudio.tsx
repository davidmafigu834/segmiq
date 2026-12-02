"use client";

import { useState } from "react";
import {
  Bell,
  Camera,
  ChevronsUpDown,
  Cloud,
  Folder,
  FolderOpen,
  Grid,
  HelpCircle,
  LayoutGrid,
  Plus,
  UserPlus,
  X,
} from "lucide-react";

type Screen = "home" | "projects" | "upload" | "notifications" | "help" | "team";

const WORKSPACE = [
  { id: "home" as const, label: "Home", Icon: Grid },
  { id: "projects" as const, label: "Projects", Icon: Folder },
  { id: "upload" as const, label: "Upload", Icon: Camera },
];

const ACCOUNT = [
  { id: "notifications" as const, label: "Notifications", Icon: Bell },
  { id: "help" as const, label: "Help", Icon: HelpCircle },
];

const MOBILE = [
  { id: "home" as const, label: "Home", Icon: Grid },
  { id: "projects" as const, label: "Projects", Icon: Folder },
  { id: "upload" as const, label: "Upload", Icon: Camera },
  { id: "notifications" as const, label: "Alerts", Icon: Bell },
  { id: "help" as const, label: "More", Icon: LayoutGrid },
];

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export function CloudUiStudio() {
  const [screen, setScreen] = useState<Screen>("home");
  const [menuOpen, setMenuOpen] = useState(false);
  const [sheet, setSheet] = useState<"project" | "invite" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  function open(next: Screen) {
    setMenuOpen(false);
    setSheet(null);
    setScreen(next);
  }

  function flash(message: string) {
    setNotice(message);
    window.setTimeout(() => setNotice(null), 2400);
  }

  return (
    <div className="cloud-dashboard flex h-[100dvh] min-h-screen overflow-x-clip bg-[var(--cloud-bg)] font-cloud-body text-[var(--cloud-text-primary)]">
      <aside className="cloud-shell-sidebar fixed inset-y-0 left-0 z-30 hidden flex-col lg:flex">
        <div className="shrink-0 px-3 pt-3">
          <button type="button" onClick={() => open("home")} className="cloud-shell-workspace">
            <span className="cloud-shell-workspace-mark overflow-hidden p-0">
              <img src="/brand/segmiq-q.png" alt="" width={28} height={28} className="h-full w-full object-cover" />
            </span>
            <span className="min-w-0 flex-1 text-left">
              <span className="block truncate text-[13px] font-semibold leading-tight tracking-[-0.01em]">SunVolt Solar</span>
              <span className="mt-0.5 block truncate text-[11px] text-[var(--cloud-text-tertiary)]">SegmiQ Cloud</span>
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--cloud-text-tertiary)]" strokeWidth={1.8} />
          </button>
        </div>

        {screen !== "upload" && (
          <div className="shrink-0 px-3 pt-3">
            <button type="button" onClick={() => open("upload")} className="cloud-shell-upload-btn">
              <Camera className="h-3.5 w-3.5" strokeWidth={2.2} />
              Upload photos
            </button>
          </div>
        )}

        <nav className="cloud-shell-nav flex-1 px-3 pb-3 pt-3" aria-label="Workspace">
          <p className="cloud-nav-section-label">Workspace</p>
          {WORKSPACE.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => open(id)}
              className={`cloud-nav-link w-full ${screen === id ? "cloud-nav-link--active" : ""}`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={screen === id ? 2.1 : 1.7} />
              <span className="min-w-0 flex-1 truncate text-left">{label}</span>
            </button>
          ))}
          <p className="cloud-nav-section-label">Account</p>
          {ACCOUNT.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => open(id)}
              className={`cloud-nav-link w-full ${screen === id ? "cloud-nav-link--active" : ""}`}
            >
              <Icon className="h-4 w-4 shrink-0" strokeWidth={screen === id ? 2.1 : 1.7} />
              <span className="min-w-0 flex-1 truncate text-left">{label}</span>
            </button>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[var(--cloud-border)] p-3">
          <div className="relative">
            <button type="button" onClick={() => setMenuOpen((open) => !open)} className="cloud-shell-account">
              <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--cloud-ink)] text-[10px] font-bold text-[var(--cloud-accent)]">
                TM
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#2E7D5E]" />
              </span>
              <span className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-semibold tracking-[-0.01em]">Tatenda Marufu</span>
                <span className="mt-0.5 block truncate text-[11px] text-[var(--cloud-text-tertiary)]">Salesperson</span>
              </span>
              <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--cloud-text-tertiary)]" strokeWidth={1.8} />
            </button>
            {menuOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
                <div className="cloud-user-menu cloud-user-menu--up">
                  <button
                    type="button"
                    className="cloud-user-menu-item"
                    onClick={() => {
                      setMenuOpen(false);
                      flash("This mock stays on the page. Sign out is not wired.");
                    }}
                  >
                    Sign out
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </aside>

      <div className="flex h-[100dvh] min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:ml-[var(--cloud-sidebar-width)]">
        <header className="cloud-shell-topbar sticky top-0 z-20 shrink-0 px-4 lg:hidden">
          <div className="cloud-shell-topbar-inner">
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-semibold tracking-[-0.01em]">SunVolt Solar</p>
              <p className="text-[11px] font-medium text-[var(--cloud-text-tertiary)]">SegmiQ Cloud</p>
            </div>
            <button type="button" onClick={() => open("notifications")} className="cloud-topbar-icon-btn relative !h-11 !w-11" aria-label="Notifications">
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.8} />
            </button>
          </div>
        </header>

        <main className="cloud-scroll-y min-h-0 flex-1 overflow-x-clip pb-[var(--cloud-main-pad-bottom)] lg:!pb-0">
          {screen === "home" && <Home onNew={() => setSheet("project")} onOpen={open} />}
          {screen === "projects" && <ProjectsEmpty onNew={() => setSheet("project")} />}
          {screen === "upload" && <UploadDesk onNeedProject={() => setSheet("project")} onSample={() => flash("Sample only. No photo was added.")} />}
          {screen === "notifications" && <NotificationsDesk />}
          {screen === "help" && <HelpDesk />}
          {screen === "team" && <TeamDesk onInvite={() => setSheet("invite")} />}
        </main>
      </div>

      <nav className="cloud-bottom-nav fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t border-[var(--cloud-border)] px-1 font-cloud-body backdrop-blur-xl lg:hidden" aria-label="Primary">
        {MOBILE.map(({ id, label, Icon }, index) => {
          const active = screen === id || (id === "help" && (screen === "help" || screen === "team"));
          return (
            <button key={id} type="button" onClick={() => open(id)} className="cloud-bottom-nav-item" aria-current={active ? "page" : undefined}>
              {index === 2 ? (
                <span className="cloud-bottom-nav-fab">
                  <Icon className="h-5 w-5 text-[var(--cloud-accent)]" strokeWidth={2.2} />
                </span>
              ) : (
                <>
                  <span className={`flex h-9 w-9 items-center justify-center rounded-[10px] ${active ? "bg-[var(--cloud-accent-muted)]" : ""}`}>
                    <Icon className="h-5 w-5" style={{ color: active ? "var(--cloud-text-primary)" : "var(--cloud-text-secondary)" }} strokeWidth={active ? 2.2 : 1.8} />
                  </span>
                  <span className="max-w-full truncate px-0.5 text-[10px]" style={{ color: active ? "var(--cloud-text-primary)" : "var(--cloud-text-secondary)", fontWeight: active ? 700 : 500 }}>
                    {label}
                  </span>
                </>
              )}
            </button>
          );
        })}
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[rgba(11,13,18,0.4)] p-0 sm:items-center sm:p-6" onClick={() => setSheet(null)}>
          <div className="cloud-card w-full max-w-md p-5" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="cloud-mock-sheet-title">
            <div className="mb-4 flex items-center justify-between">
              <h2 id="cloud-mock-sheet-title" className="font-cloud-display text-[22px] leading-tight">
                {sheet === "project" ? "New project" : "Invite team"}
              </h2>
              <button type="button" onClick={() => setSheet(null)} className="cloud-topbar-icon-btn" aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <label className="mb-1.5 block text-[12px] font-semibold text-[var(--cloud-text-secondary)]">
              {sheet === "project" ? "Project name" : "Email"}
            </label>
            <input className="cloud-input mb-4" placeholder={sheet === "project" ? "Borrowdale 8kW" : "name@sunvolt.co.zw"} />
            <button
              type="button"
              className="cloud-btn-lime h-12 w-full"
              onClick={() => {
                setSheet(null);
                flash(sheet === "project" ? "Sample only. Nothing was saved." : "Sample only. No invite was sent.");
              }}
            >
              {sheet === "project" ? "Create a project" : "Send invite"}
            </button>
          </div>
        </div>
      )}

      {notice && (
        <div className="fixed bottom-28 left-1/2 z-[90] -translate-x-1/2 rounded-xl bg-[var(--cloud-ink)] px-5 py-3 text-[13px] font-medium text-white lg:bottom-6">
          {notice}
        </div>
      )}
    </div>
  );
}

const quietButton =
  "cloud-card flex h-12 w-full min-w-0 items-center justify-center gap-1.5 whitespace-nowrap px-2.5 text-[12.5px] font-semibold hover:bg-[var(--cloud-surface-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cloud-ink)] lg:gap-2 lg:px-3 lg:text-[13px]";

function Home({ onNew, onOpen }: { onNew: () => void; onOpen: (screen: Screen) => void }) {
  return (
    <div className="cloud-page overflow-x-hidden !px-4 !pb-6 !pt-3 sm:!pt-5">
      <div className="mb-3 min-w-0">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--cloud-text-tertiary)]">{greeting()}</p>
        <h1 className="font-cloud-display text-[clamp(26px,4vw,34px)] font-normal leading-[1.1] tracking-[-0.02em]">SunVolt Solar</h1>
      </div>

      <div className="cloud-stat-grid mb-2">
        <div className="cloud-card cloud-storage-card relative flex h-full flex-col overflow-hidden p-4 lg:p-5">
          <div className="cloud-storage-card__glow" aria-hidden />
          <Cloud className="cloud-storage-card__bg-cloud" strokeWidth={1.2} aria-hidden />
          <div className="relative flex h-full flex-col">
            <div className="mb-1.5 flex items-center gap-2.5">
              <span className="cloud-storage-card__icon-wrap">
                <Cloud size={15} strokeWidth={2} />
              </span>
              <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-white/50">Cloud storage</p>
            </div>
            <p className="font-cloud-display text-[30px] font-normal leading-none text-white lg:text-[34px]">0 MB</p>
            <p className="mt-1 text-[12px] text-white/55">of 20.00 GB · Starter plan</p>
            <div className="mt-3 lg:mt-auto lg:pt-5">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[11px] font-medium text-white/40">Storage used</span>
                <span className="text-[11px] font-bold text-white/55">0%</span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10 lg:h-2">
                <div className="cloud-storage-card__bar h-full rounded-full" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
        </div>

        <button type="button" onClick={() => onOpen("projects")} className="cloud-card cloud-count-card p-3.5 text-left lg:p-5">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--cloud-text-tertiary)]">Projects</p>
          <p className="font-cloud-display text-[28px] font-normal leading-none lg:text-[32px]">0</p>
          <p className="mt-auto pt-2 text-[12px] text-[var(--cloud-text-secondary)] lg:pt-4">None yet</p>
        </button>
        <button type="button" onClick={() => onOpen("upload")} className="cloud-card cloud-count-card p-3.5 text-left lg:p-5">
          <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--cloud-text-tertiary)]">Photos</p>
          <p className="font-cloud-display text-[28px] font-normal leading-none lg:text-[32px]">0</p>
          <p className="mt-auto pt-2 text-[12px] text-[var(--cloud-text-secondary)] lg:pt-4">None yet</p>
        </button>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-2 min-[640px]:grid-cols-4">
        <button type="button" onClick={onNew} className="cloud-btn-lime h-12 w-full min-w-0 px-2.5 text-[12.5px] lg:px-3.5 lg:text-[13px]">
          <Plus size={15} strokeWidth={2.2} />
          New project
        </button>
        <button type="button" onClick={() => onOpen("projects")} className={quietButton}>
          <FolderOpen size={15} strokeWidth={2.2} />
          All projects
        </button>
        <button type="button" onClick={() => onOpen("upload")} className={quietButton}>
          <Camera size={15} strokeWidth={2.2} />
          Upload photos
        </button>
        <button type="button" onClick={() => onOpen("team")} className={quietButton}>
          <UserPlus size={15} strokeWidth={2.2} />
          Invite team
        </button>
      </div>

      <p className="cloud-section-label">Recent projects</p>
      <div className="cloud-card flex flex-col items-center px-6 py-8 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cloud-surface-muted)]">
          <Camera size={20} className="text-[var(--cloud-text-secondary)]" strokeWidth={1.6} />
        </div>
        <p className="font-cloud-display text-[24px] font-normal leading-tight">Add your first project</p>
        <p className="mt-1.5 max-w-[36ch] text-[14px] leading-relaxed text-[var(--cloud-text-secondary)]">
          Create a project for a job, then upload photos from the field.
        </p>
        <button type="button" onClick={onNew} className="cloud-btn-lime mt-4">
          <Plus size={15} strokeWidth={2.5} />
          Create a project
        </button>
      </div>
    </div>
  );
}

function PageTitle({ children }: { children: string }) {
  return (
    <h1 className="mb-4 font-cloud-display text-[clamp(26px,4vw,34px)] font-normal leading-[1.1]">{children}</h1>
  );
}

function ProjectsEmpty({ onNew }: { onNew: () => void }) {
  return (
    <div className="cloud-page !pb-6">
      <PageTitle>Projects</PageTitle>
      <div className="cloud-card flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--cloud-surface-muted)]">
          <Folder size={18} className="text-[var(--cloud-text-secondary)]" strokeWidth={1.7} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-cloud-display text-[20px] font-normal leading-tight">No projects yet</p>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--cloud-text-secondary)]">
            A project holds the photos and milestones for one job.
          </p>
        </div>
        <button type="button" onClick={onNew} className="cloud-btn-lime shrink-0">
          <Plus size={15} strokeWidth={2.5} />
          New project
        </button>
      </div>
    </div>
  );
}

function UploadDesk({ onNeedProject, onSample }: { onNeedProject: () => void; onSample: () => void }) {
  return (
    <div className="cloud-page !pb-6">
      <PageTitle>Upload photos</PageTitle>
      <button
        type="button"
        onClick={onSample}
        className="cloud-card flex w-full flex-col items-center border-dashed px-6 py-10 text-center hover:bg-[var(--cloud-surface-hover)]"
      >
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--cloud-surface-muted)]">
          <Camera size={20} className="text-[var(--cloud-text-secondary)]" strokeWidth={1.6} />
        </span>
        <span className="font-cloud-display text-[22px] font-normal leading-tight">Drop photos here</span>
        <span className="mt-1.5 max-w-[36ch] text-[14px] leading-relaxed text-[var(--cloud-text-secondary)]">
          SunVolt has no project to attach them to yet.
        </span>
      </button>
      <button type="button" onClick={onNeedProject} className="cloud-btn-lime mt-3">
        <Plus size={15} strokeWidth={2.5} />
        New project
      </button>
    </div>
  );
}

function NotificationsDesk() {
  return (
    <div className="cloud-page !pb-6">
      <PageTitle>Notifications</PageTitle>
      <div className="cloud-card flex items-center gap-3 p-5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--cloud-surface-muted)]">
          <Bell size={18} className="text-[var(--cloud-text-secondary)]" strokeWidth={1.7} />
        </span>
        <div>
          <p className="font-cloud-display text-[20px] font-normal leading-tight">You are caught up</p>
          <p className="mt-1 text-[14px] text-[var(--cloud-text-secondary)]">Nothing new for Tatenda.</p>
        </div>
      </div>
    </div>
  );
}

function HelpDesk() {
  const items = [
    { title: "Start a project", body: "One job, one record. Photos and milestones stay with it." },
    { title: "Upload from the field", body: "Use Upload photos on this desk, or the camera on a phone." },
    { title: "Share the record", body: "A public project link is how a customer sees the work." },
  ];
  return (
    <div className="cloud-page !pb-6">
      <PageTitle>Help</PageTitle>
      <div className="flex flex-col gap-2">
        {items.map((item) => (
          <div key={item.title} className="cloud-card p-4">
            <p className="text-[14px] font-semibold">{item.title}</p>
            <p className="mt-1 text-[13px] leading-relaxed text-[var(--cloud-text-secondary)]">{item.body}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function TeamDesk({ onInvite }: { onInvite: () => void }) {
  return (
    <div className="cloud-page !pb-6">
      <PageTitle>Team</PageTitle>
      <div className="cloud-card flex items-center gap-3 p-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--cloud-ink)] text-[11px] font-bold text-[var(--cloud-accent)]">TM</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold">Tatenda Marufu</p>
          <p className="text-[12px] text-[var(--cloud-text-tertiary)]">Salesperson</p>
        </div>
      </div>
      <button type="button" onClick={onInvite} className="cloud-btn-lime mt-3">
        <UserPlus size={15} strokeWidth={2.2} />
        Invite
      </button>
    </div>
  );
}
