"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  Bell,
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  ChevronsUpDown,
  Home,
  Info,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  PanelLeft,
  Plus,
  RotateCcw,
  Search,
  Sun,
  TriangleAlert,
  X,
} from "lucide-react";
import { AbstractMark, PixelPortrait } from "@/components/real-estate/navigation/workspace-marks";
import { dayLabel } from "./labels";
import { DOCK, NAV, STARTS, TITLES, allowed, groupFor, screenOn, type Screen } from "./nav";
import { dealAttention, searchDesk } from "./rules";
import { useView } from "./ui";
import { TODAY } from "./types";

type Panel = "account" | "notices" | "companies" | "create" | "search" | null;

export function MockFrame({
  screen,
  dark,
  onNavigate,
  onToggleDark,
  onReplay,
  children,
}: {
  screen: Screen;
  dark: boolean;
  onNavigate: (screen: Screen, id?: string) => void;
  onToggleDark: () => void;
  onReplay: () => void;
  children: ReactNode;
}) {
  const view = useView();
  const { user, ws } = view;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const [rail, setRail] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [query, setQuery] = useState("");
  const [recordQuery, setRecordQuery] = useState("");
  const [unread, setUnread] = useState(true);
  const [openGroups, setOpenGroups] = useState<Set<string>>(() => new Set(groupFor(screen) ? [groupFor(screen)!] : []));
  const searchRef = useRef<HTMLInputElement>(null);
  const recordRef = useRef<HTMLInputElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const [menuBehind, setMenuBehind] = useState(false);
  const accountId = useId();
  const noticesId = useId();
  const companiesId = useId();
  const createId = useId();

  useEffect(() => {
    setRail(window.localStorage.getItem("mkt-rail") === "1");
  }, []);

  useEffect(() => {
    const el = navRef.current;
    if (!el) return;
    function sync() {
      const node = navRef.current;
      if (!node) return;
      setMenuBehind(node.scrollHeight - node.clientHeight - node.scrollTop > 1);
    }
    sync();
    el.addEventListener("scroll", sync, { passive: true });
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", sync);
      observer.disconnect();
    };
  }, [query, openGroups, screen, rail]);

  useEffect(() => {
    const group = groupFor(screen);
    if (!group) return;
    setOpenGroups((prev) => (prev.has(group) ? prev : new Set(prev).add(group)));
  }, [screen]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setPanel(null);
        setMobileOpen(false);
        return;
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPanel("search");
        recordRef.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (!panel) return;
    function onPointer(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-panel], [data-panel-trigger]")) return;
      setPanel(null);
    }
    document.addEventListener("mousedown", onPointer);
    return () => document.removeEventListener("mousedown", onPointer);
  }, [panel]);

  function go(next: Screen, id?: string) {
    setPanel(null);
    setMobileOpen(false);
    setQuery("");
    setRecordQuery("");
    onNavigate(next, id);
  }

  function togglePanel(next: Exclude<Panel, null>) {
    setPanel((current) => (current === next ? null : next));
    if (next === "notices") setUnread(false);
  }

  const role = user?.role;
  const nav = NAV.filter((item) => allowed(role, item.roles))
    .map((item) => ({ ...item, children: item.children?.filter((child) => allowed(role, child.roles)) }))
    .filter((item) => item.screen || (item.children && item.children.length > 0));
  const q = query.trim().toLowerCase();
  const visible = nav.flatMap((item) => {
    if (!q) return [item];
    if (item.label.toLowerCase().includes(q)) return [item];
    const children = item.children?.filter((child) => child.label.toLowerCase().includes(q));
    return children && children.length > 0 ? [{ ...item, children }] : [];
  });
  const starts = STARTS.filter((item) => allowed(role, item.roles));
  const hits = searchDesk(view.desk, recordQuery);
  const overdue = view.activities.filter((activity) => activity.status === "pending" && activity.due && activity.due < TODAY);
  const notices = [
    ...overdue.slice(0, 4).map((activity) => ({
      id: activity.id,
      title: activity.title,
      body: `Due ${dayLabel(activity.due)}.`,
      screen: "activities" as Screen,
      focus: activity.id,
    })),
    ...view.deals.flatMap((deal) =>
      dealAttention(deal, ws).slice(0, 1).map((note) => ({
        id: `${deal.id}-${note.id}`,
        title: deal.name,
        body: note.text,
        screen: "deal" as Screen,
        focus: deal.id,
      })),
    ),
  ].slice(0, 6);
  const leadCount = view.leads.filter((lead) => lead.stage === "new").length;

  if (screen === "signin") {
    return (
      <div data-theme={dark ? "dark" : "light"} className="re-mock re-frame sales-dashboard-premium bg-sales-bg text-sales-text-primary">
        {children}
      </div>
    );
  }

  return (
    <div data-theme={dark ? "dark" : "light"} className="re-mock re-frame sales-dashboard-premium bg-sales-bg text-sales-text-primary">
      {mobileOpen ? <button type="button" className="re-sb-backdrop" aria-label="Close menu" onClick={() => setMobileOpen(false)} /> : null}
      <aside className={mobileOpen ? `re-sb is-open${rail ? " mk-rail" : ""}` : `re-sb${rail ? " mk-rail" : ""}`}>
        <div className="re-sb-top">
          <button type="button" className="re-sb-switch" data-panel-trigger="companies" aria-expanded={panel === "companies"} aria-controls={companiesId} onClick={() => togglePanel("companies")}>
            <AbstractMark seed={ws.name} />
            <span className="re-sb-switch-name">{ws.name}</span>
            <span className="re-sb-pill is-plan">Marketing</span>
            <ChevronDown size={16} strokeWidth={2} aria-hidden className={panel === "companies" ? "re-sb-chev is-open" : "re-sb-chev"} />
          </button>
          <button type="button" className="re-sb-close" aria-label="Close menu" onClick={() => setMobileOpen(false)}>
            <X size={16} strokeWidth={1.8} aria-hidden />
          </button>
          {panel === "companies" ? (
            <div id={companiesId} role="dialog" aria-label="Companies" data-panel="companies" className="re-sb-pop re-sb-teams">
              {view.desk.workspaces.map((company) => {
                const current = company.id === ws.id;
                const member = company.users.some((person) => person.id === view.desk.userId);
                return (
                  <button key={company.id} type="button" className={current ? "re-sb-team is-current" : "re-sb-team"} aria-current={current ? "true" : undefined} onClick={() => { view.run({ type: "setWorkspace", workspaceId: company.id }); setPanel(null); }}>
                    <AbstractMark seed={company.name} />
                    <span className="re-sb-team-copy">
                      <span className="re-sb-team-name">{company.name}</span>
                    </span>
                    <span className="re-sb-pill is-plan">{member ? "Member" : "Hidden"}</span>
                    {current ? <Check size={14} strokeWidth={2} aria-hidden className="re-sb-check" /> : null}
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        <label className="re-sb-search re-sb-find">
          <Search size={16} strokeWidth={2} aria-hidden />
          <input ref={searchRef} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find" aria-label="Find a screen" />
          <kbd>F</kbd>
        </label>

        <nav ref={navRef} className="re-sb-nav" aria-label="Marketing company">
          {visible.length === 0 ? <p className="re-sb-empty-line">No matches.</p> : null}
          {visible.map((item) => {
            const Icon = item.icon;
            const expanded = Boolean(q) || openGroups.has(item.id);
            if (!item.children) {
              const current = item.screen ? screenOn(item.screen, screen) : false;
              return (
                <button key={item.id} type="button" className="re-sb-item" aria-current={current ? "page" : undefined} onClick={() => item.screen && go(item.screen)}>
                  <Icon size={18} strokeWidth={2} aria-hidden />
                  <span className="re-sb-label">{item.label}</span>
                  {item.id === "leads" && leadCount > 0 ? <span className="mk-count">{leadCount}</span> : null}
                </button>
              );
            }
            return (
              <div key={item.id} className="re-sb-group">
                <button type="button" className="re-sb-item" aria-expanded={expanded} onClick={() => setOpenGroups((prev) => { const next = new Set(prev); if (next.has(item.id)) next.delete(item.id); else next.add(item.id); return next; })}>
                  <Icon size={18} strokeWidth={2} aria-hidden />
                  <span className="re-sb-label">{item.label}</span>
                  <ChevronDown size={16} strokeWidth={2} aria-hidden className={expanded ? "re-sb-chev is-open" : "re-sb-chev"} />
                </button>
                {expanded ? (
                  <div className="re-sb-children">
                    {item.children.map((child) => (
                      <button key={child.id} type="button" className="re-sb-item is-child" aria-current={screenOn(child.screen, screen) ? "page" : undefined} onClick={() => go(child.screen)}>
                        <span className="re-sb-label">{child.label}</span>
                        {child.id === "activities" && overdue.length > 0 ? <span className="mk-count">{overdue.length}</span> : null}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>

        <div className={menuBehind ? "re-sb-foot is-covered" : "re-sb-foot"}>
          {notices[0] ? (
            <section className="re-sb-note" data-tone="danger" aria-label="Action required">
              <div className="re-sb-note-head">
                <span className="re-sb-note-icon" aria-hidden><TriangleAlert size={13} strokeWidth={1.8} /></span>
                <p className="re-sb-note-title">Action required</p>
              </div>
              <p className="re-sb-note-body">{notices[0].title}. {notices[0].body}</p>
              <button type="button" className="re-sb-note-action" onClick={() => go(notices[0].screen, notices[0].focus)}>Open</button>
            </section>
          ) : null}
          <div className="re-sb-user">
            <PixelPortrait seed={user?.name ?? ws.name} />
            <span className="re-sb-handle" title={user?.name}>{user?.name.split(" ")[0].toLowerCase() ?? "guest"}</span>
            <button type="button" className="re-sb-icon-btn" data-panel-trigger="account" aria-label="Account menu" aria-expanded={panel === "account"} aria-controls={accountId} onClick={() => togglePanel("account")}>
              <MoreHorizontal size={16} strokeWidth={1.8} aria-hidden />
            </button>
            <button type="button" className="re-sb-icon-btn" data-panel-trigger="notices" aria-label={unread ? "Notifications, unread" : "Notifications"} aria-expanded={panel === "notices"} aria-controls={noticesId} onClick={() => togglePanel("notices")}>
              <Bell size={16} strokeWidth={1.8} aria-hidden />
              {unread && notices.length > 0 ? <span className="re-sb-dot" aria-hidden /> : null}
            </button>
            {panel === "account" ? (
              <div id={accountId} role="dialog" aria-label="Account" data-panel="account" className="re-sb-pop re-sb-account">
                <div className="re-sb-menu-id">
                  <p className="re-sb-menu-name">{user?.name ?? "Not a member"}</p>
                  <p className="re-sb-menu-role">{user?.title ?? ws.name}</p>
                </div>
                <div className="re-sb-menu-row is-static">
                  <span className="re-sb-label">Theme</span>
                  <span className="re-sb-theme">
                    <button type="button" aria-label="Light theme" aria-pressed={!dark} onClick={() => dark && onToggleDark()}><Sun size={13} strokeWidth={1.8} aria-hidden /></button>
                    <button type="button" aria-label="Dark theme" aria-pressed={dark} onClick={() => !dark && onToggleDark()}><Moon size={13} strokeWidth={1.8} aria-hidden /></button>
                  </span>
                </div>
                {ws.users.map((person) => (
                  <button key={person.id} type="button" className="re-sb-menu-row" onClick={() => { view.run({ type: "setUser", userId: person.id, workspaceId: ws.id }); setPanel(null); }}>
                    <span className="re-sb-label">{person.name}</span>
                    <span className="re-sb-pill is-plan">{person.role === "account" ? "Account" : person.role === "administrator" ? "Admin" : person.role === "manager" ? "Manager" : "Sales"}</span>
                  </button>
                ))}
                <button type="button" className="re-sb-menu-row" onClick={() => go("guide")}><Info size={15} strokeWidth={1.7} aria-hidden /><span className="re-sb-label">How this studio works</span></button>
                <button type="button" className="re-sb-menu-row" onClick={() => go("dashboard")}><Home size={15} strokeWidth={1.7} aria-hidden /><span className="re-sb-label">Overview</span></button>
                <button type="button" className="re-sb-menu-row" onClick={() => { setPanel(null); onReplay(); }}><RotateCcw size={15} strokeWidth={1.7} aria-hidden /><span className="re-sb-label">Replay loading</span></button>
                <button type="button" className="re-sb-menu-row" onClick={() => { view.run({ type: "reset" }); setPanel(null); go("dashboard"); }}><RotateCcw size={15} strokeWidth={1.7} aria-hidden /><span className="re-sb-label">Reset studio data</span></button>
                {view.desk.userId === "u-lee" ? (
                  <button type="button" className="re-sb-menu-row" onClick={() => view.run({ type: "setUser", userId: "u-tatenda", workspaceId: "northline" })}><span className="re-sb-label">Return to Northline</span></button>
                ) : (
                  <button type="button" className="re-sb-menu-row" onClick={() => view.run({ type: "setUser", userId: "u-lee", workspaceId: "harbour" })}><span className="re-sb-label">Preview Harbour as Lee</span></button>
                )}
                <button type="button" className="re-sb-menu-row" onClick={() => go("signin")}><LogOut size={15} strokeWidth={1.7} aria-hidden /><span className="re-sb-label">Sign out</span></button>
                <div className="re-sb-status"><span className="re-sb-status-dot" aria-hidden />Local marketing studio</div>
              </div>
            ) : null}
            {panel === "notices" ? (
              <div id={noticesId} role="dialog" aria-label="Notifications" data-panel="notices" className="re-sb-pop re-sb-notices">
                <p className="re-sb-pop-title">Notifications</p>
                {notices.length === 0 ? <p className="re-sb-empty-line">Nothing waiting.</p> : notices.map((notice) => (
                  <button key={notice.id} type="button" className="re-sb-notice" onClick={() => go(notice.screen, notice.focus)}>
                    <span className="re-sb-notice-title">{notice.title}</span>
                    <span className="re-sb-notice-body">{notice.body}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </aside>

      <div className="re-frame-main">
        <header className="re-top">
          <button type="button" className="re-sb-bar-mark" aria-label="Open menu" onClick={() => setMobileOpen(true)}>
            <Menu size={18} strokeWidth={1.8} aria-hidden />
          </button>
          <button type="button" className="re-top-btn re-top-rail" aria-label={rail ? "Expand sidebar" : "Collapse sidebar"} onClick={() => { const next = !rail; setRail(next); window.localStorage.setItem("mkt-rail", next ? "1" : "0"); }}>
            <PanelLeft size={15} strokeWidth={2} aria-hidden />
          </button>
          <button type="button" className="re-top-btn re-top-property" data-panel-trigger="companies" aria-expanded={panel === "companies"} onClick={() => togglePanel("companies")}>
            <Building2 size={14} strokeWidth={2} aria-hidden className="re-top-property-icon" />
            <span className="re-top-screen">{TITLES[screen]}</span>
            <ChevronsUpDown size={14} strokeWidth={2} aria-hidden className="re-top-swap" />
          </button>
          <label className="mk-find">
            <Search size={14} strokeWidth={2} aria-hidden />
            <input
              ref={recordRef}
              value={recordQuery}
              onChange={(event) => { setRecordQuery(event.target.value); setPanel("search"); }}
              onFocus={() => setPanel("search")}
              placeholder="Search records"
              aria-label="Search leads, deals, companies, contacts, clients and proposals"
            />
            {panel === "search" && recordQuery.trim().length >= 2 ? (
              <div className="mk-hits" data-panel="search" role="listbox">
                {hits.length === 0 ? <p className="re-sb-empty-line">No records match.</p> : hits.map((hit) => (
                  <button key={`${hit.kind}-${hit.id}`} type="button" className="mk-hit" onClick={() => go(hit.screen as Screen, hit.id)}>
                    <b>{hit.title}</b>
                    <span>{hit.kind} · {hit.detail}</span>
                  </button>
                ))}
              </div>
            ) : null}
          </label>
          <button type="button" className="re-top-btn re-top-create" data-panel-trigger="create" aria-expanded={panel === "create"} aria-controls={createId} onClick={() => togglePanel("create")}>
            <Plus size={15} strokeWidth={2} aria-hidden />
            <span className="re-top-new-label">Create</span>
          </button>
          {panel === "create" ? (
            <div id={createId} role="dialog" aria-label="Create" data-panel="create" className="re-sb-pop re-top-pop re-top-pop-end">
              {starts.map((item) => (
                <button key={item.label} type="button" className="re-sb-menu-row" onClick={() => go(item.screen, item.id)}>
                  <span className="re-sb-label">{item.label}</span>
                </button>
              ))}
            </div>
          ) : null}
          <button type="button" className="re-sb-icon-btn re-top-bell" data-panel-trigger="notices" aria-label="Notifications" onClick={() => togglePanel("notices")}>
            <Bell size={16} strokeWidth={1.8} aria-hidden />
            {unread && notices.length > 0 ? <span className="re-sb-dot" aria-hidden /> : null}
          </button>
        </header>
        <main className="re-scroll">
          <div className="mx-auto max-w-[1120px] px-4 py-6 min-[480px]:px-5 min-[480px]:py-8">{children}</div>
        </main>
        <nav className={dockHidden ? "re-dock is-hidden" : "re-dock"} aria-label="Marketing company">
          <button type="button" className="re-dock-hide" aria-label="Hide menu" onClick={() => setDockHidden(true)}>
            <ChevronDown size={16} strokeWidth={2} aria-hidden />
          </button>
          {DOCK.filter((item) => allowed(role, nav.find((row) => row.screen === item.screen || row.children?.some((child) => child.screen === item.screen))?.roles)).map((item) => {
            const Icon = item.icon;
            const current = screenOn(item.screen, screen);
            return (
              <button key={item.id} type="button" className="re-dock-item" aria-current={current ? "page" : undefined} onClick={() => go(item.screen)}>
                <span className="re-dock-icon"><Icon size={20} strokeWidth={1.75} aria-hidden /></span>
                <span className="re-dock-label">{item.label}</span>
              </button>
            );
          })}
          <button type="button" className="re-dock-item" aria-expanded={mobileOpen} onClick={() => { setPanel(null); setMobileOpen((open) => !open); }}>
            <span className="re-dock-icon"><Menu size={20} strokeWidth={1.75} aria-hidden /></span>
            <span className="re-dock-label">More</span>
          </button>
        </nav>
        {dockHidden ? (
          <button type="button" className="re-dock-show" aria-label="Show menu" onClick={() => setDockHidden(false)}>
            <ChevronUp size={16} strokeWidth={2} aria-hidden />
          </button>
        ) : null}
      </div>
    </div>
  );
}
