"use client";

import { BarChart3, Building2, CalendarClock, Kanban, LayoutDashboard, Menu, MoreHorizontal, PanelLeft, Plus, Search, Settings, Tags, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { DrawerProvider, useOpenDrawer } from "@/components/drawers/drawers";
import { initials } from "@/domain/initials";
import { useDemo } from "@/state/demo-store";
import { useWorkspaceQuery } from "@/state/use-query";
import { leadHaystack } from "@/domain/queue";
import { OFFLINE_CONTACT_KEY, OFFLINE_LEAD_KEY, OFFLINE_SEEN_KEY, attentionCount } from "@/domain/remaining";
import { WorkspaceRuntime } from "@/components/pwa/workspace-runtime";
import { scopeLabel } from "@/domain/time";
import type { DateScope } from "@/domain/types";
import { SCOPES } from "@/domain/types";

function Toaster({ notice, onDismiss }: { notice: { message: string; tone: "ok" | "error" } | null; onDismiss: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!notice || !node) return;
    if (!node.matches(":popover-open")) node.showPopover();
  }, [notice]);
  useEffect(() => {
    if (!notice || paused) return;
    const id = window.setTimeout(onDismiss, notice.tone === "error" ? 6000 : 4000);
    return () => window.clearTimeout(id);
  }, [notice, paused, onDismiss]);
  if (!notice) return null;
  return (
    <div
      ref={ref}
      popover="manual"
      className="toast"
      data-tone={notice.tone}
      role={notice.tone === "error" ? "alert" : "status"}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <p>{notice.message}</p>
      <button type="button" className="icon-btn" aria-label="Dismiss notice" onClick={onDismiss}>×</button>
    </div>
  );
}

function navFor(basePath: "/demo" | "/app") {
  return [
    { href: basePath, label: "Overview", icon: LayoutDashboard, match: (path: string) => path === basePath, secondary: false },
    { href: `${basePath}/leads`, label: "Leads", icon: Users, match: (path: string) => path.startsWith(`${basePath}/leads`), secondary: false },
    { href: `${basePath}/pipeline`, label: "Pipeline", icon: Kanban, match: (path: string) => path.startsWith(`${basePath}/pipeline`), secondary: false },
    { href: `${basePath}/follow-ups`, label: "Follow-ups", icon: CalendarClock, match: (path: string) => path.startsWith(`${basePath}/follow-ups`), secondary: false },
    { href: `${basePath}/prospects`, label: "Prospects", icon: Search, match: (path: string) => path.startsWith(`${basePath}/prospects`), secondary: true },
    { href: `${basePath}/sources`, label: "Sources", icon: Tags, match: (path: string) => path.startsWith(`${basePath}/sources`), secondary: true },
    { href: `${basePath}/tools`, label: "Tools", icon: Wrench, match: (path: string) => path.startsWith(`${basePath}/tools`), secondary: true },
    { href: `${basePath}/reports`, label: "Reports", icon: BarChart3, match: (path: string) => path.startsWith(`${basePath}/reports`), secondary: true },
    { href: `${basePath}/settings`, label: "Settings", icon: Settings, match: (path: string) => path.startsWith(`${basePath}/settings`), secondary: false },
  ];
}

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="boot" role="status">Loading.</p>}>
      <DrawerProvider>
        <ShellFrame>{children}</ShellFrame>
      </DrawerProvider>
    </Suspense>
  );
}

function ShellFrame({ children }: { children: React.ReactNode }) {
  const { state, ready, apply, reset, toast, dismissToast, mode, basePath, viewer } = useDemo();
  const pathname = usePathname();
  const { query, update, search } = useWorkspaceQuery();
  const openDrawer = useOpenDrawer();
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [orgOpen, setOrgOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [activeResult, setActiveResult] = useState(0);
  const [attention, setAttention] = useState(0);
  useEffect(() => {
    if (!state) return;
    setAttention(attentionCount(state, new Date()));
  }, [state]);

  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onFocusIn = (event: FocusEvent) => {
      const target = event.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
        document.body.dataset.keyboard = "open";
      }
    };
    const onFocusOut = () => {
      window.setTimeout(() => {
        const active = document.activeElement;
        if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
        delete document.body.dataset.keyboard;
      }, 0);
    };
    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      delete document.body.dataset.keyboard;
    };
  }, []);

  if (!ready || !state) {
    return <p className="boot" role="status">{mode === "remote" ? "Loading your workspace." : "Loading the local demo."}</p>;
  }

  const nav = navFor(basePath);
  const owner = state.members.find((member) => member.role === "Owner");
  const person = viewer ?? {
    name: owner?.name ?? "Owner",
    role: "Owner" as const,
    initials: initials(owner?.name ?? "Owner"),
  };

  const matches = query.q.trim()
    ? state.leads.filter((lead) => leadHaystack(state, lead).includes(query.q.trim().toLowerCase())).slice(0, 8)
    : [];

  function choose(leadId: string) {
    setSearchOpen(false);
    const next = new URLSearchParams(search);
    next.set("lead", leadId);
    window.location.assign(`${basePath}?${next.toString()}`);
  }

  return (
    <div className={state.railCompact ? "shell compact" : "shell"}>
      {menuOpen ? <button className="backdrop" aria-label="Close menu" onClick={() => setMenuOpen(false)} /> : null}
      <aside className={menuOpen ? "rail open" : "rail"} aria-label="Main navigation">
        <div className="rail-brand">
          <span className="logo" aria-hidden="true">A</span>
          <span className="rail-word">ActivLead HQ</span>
        </div>
        <nav className="nav">
          {nav.map((item) => {
            const Icon = item.icon;
            const href = search ? `${item.href}?${search}` : item.href;
            return (
              <Link key={item.href} href={href} className={item.secondary ? "nav-secondary" : undefined} aria-current={item.match(pathname) ? "page" : undefined}>
                <Icon size={20} aria-hidden="true" />
                <span className="nav-label">{item.label}{item.label === "Leads" && attention > 0 ? ` (${attention})` : ""}</span>
                <span className="tooltip" aria-hidden="true">{item.label}</span>
              </Link>
            );
          })}
        </nav>
        <div className="rail-spacer" />
        <button
          type="button"
          className="icon-btn"
          aria-pressed={state.railCompact}
          aria-label={state.railCompact ? "Expand navigation" : "Collapse navigation"}
          onClick={() => { void apply({ type: "set-rail", compact: !state.railCompact }); }}
        >
          <PanelLeft size={18} aria-hidden="true" />
        </button>
        <div className="who">
          <span className="avatar" aria-hidden="true">{person.initials}</span>
          <span>
            <strong>{person.name}</strong>
            <br />
            <small>{person.role}</small>
          </span>
        </div>
      </aside>
      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn mobile-only" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
            <Menu size={18} aria-hidden="true" />
          </button>
          <div className="popover">
            <button type="button" className="org" aria-expanded={orgOpen} onClick={() => setOrgOpen((open) => !open)}>
              <Building2 size={18} aria-hidden="true" />
              <span className="org-name">{state.businessName}</span>
            </button>
            {orgOpen ? (
              <p className="popover-panel" role="note">
                {mode === "remote"
                  ? "This account includes one business. Switching businesses is not available."
                  : "This demo includes one business. Switching businesses is not available."}
              </p>
            ) : null}
          </div>
          <div className="search">
            <input
              aria-label="Search customers"
              placeholder="Search customers..."
              role="combobox"
              aria-expanded={searchOpen && matches.length > 0}
              aria-controls="search-results"
              aria-autocomplete="list"
              value={query.q}
              onChange={(event) => {
                update({ q: event.target.value || null });
                setSearchOpen(true);
                setActiveResult(0);
              }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={(event) => {
                if (event.key === "Escape") setSearchOpen(false);
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActiveResult((index) => Math.min(matches.length - 1, index + 1));
                }
                if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActiveResult((index) => Math.max(0, index - 1));
                }
                if (event.key === "Enter" && matches[activeResult]) {
                  event.preventDefault();
                  choose(matches[activeResult].id);
                }
              }}
            />
            {searchOpen && matches.length > 0 ? (
              <div id="search-results" role="listbox" className="results">
                {matches.map((lead, index) => (
                  <button
                    type="button"
                    role="option"
                    key={lead.id}
                    aria-selected={index === activeResult}
                    onClick={() => choose(lead.id)}
                  >
                    <strong>{lead.name}</strong>
                    <br />
                    <small>{lead.service}</small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
          <select
            className="select scope"
            aria-label="Date range for figures"
            value={query.scope}
            onChange={(event) => update({ scope: event.target.value as DateScope })}
          >
            {SCOPES.map((scope) => (
              <option key={scope} value={scope}>{scopeLabel(scope)}</option>
            ))}
          </select>
          <button type="button" className="btn btn-primary" onClick={() => openDrawer({ type: "add" })}>
            <Plus size={18} aria-hidden="true" /> Quick add
          </button>
        </header>
        <div className="content" id="content">{children}</div>
        <footer className="demo-foot">
          {mode === "remote" ? (
            <>
              <span>Saved for this business · No messages are sent</span>
              <button
                type="button"
                className="linkish"
                onClick={() => {
                  void (async () => {
                    window.localStorage.removeItem(OFFLINE_LEAD_KEY);
                    window.localStorage.removeItem(OFFLINE_CONTACT_KEY);
                    window.localStorage.removeItem(OFFLINE_SEEN_KEY);
                    const badge = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
                    void badge.clearAppBadge?.();
                    if ("caches" in window) {
                      const keys = await caches.keys();
                      await Promise.all(keys.map((key) => caches.delete(key)));
                    }
                    await fetch("/api/auth/signout", {
                      method: "POST",
                      headers: { "x-activlead-request": "1" },
                    });
                    window.location.assign("/signin");
                  })();
                }}
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <span>Fictional data · No live integrations</span>
              <button
                type="button"
                className="linkish"
                onClick={() => {
                  if (window.confirm("Reset all fictional demo changes?")) reset();
                }}
              >
                Reset demo
              </button>
            </>
          )}
        </footer>
      </div>
      <nav className="mobile-nav" aria-label="Mobile">
        {[
          { href: basePath, label: "Today", icon: LayoutDashboard, current: pathname === basePath },
          { href: `${basePath}/leads`, label: "Leads", icon: Users, current: pathname.startsWith(`${basePath}/leads`) },
          { href: `${basePath}/follow-ups`, label: "Tasks", icon: CalendarClock, current: pathname.startsWith(`${basePath}/follow-ups`) },
        ].map((item) => {
          const Icon = item.icon;
          const href = search ? `${item.href}?${search}` : item.href;
          return (
            <Link key={item.label} href={href} aria-current={item.current ? "page" : undefined}>
              <Icon size={18} aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          aria-expanded={moreOpen}
          aria-haspopup="menu"
          aria-current={pathname.startsWith(`${basePath}/reports`) || pathname.startsWith(`${basePath}/settings`) || pathname.startsWith(`${basePath}/pipeline`) || pathname.startsWith(`${basePath}/sources`) || pathname.startsWith(`${basePath}/tools`) || pathname.startsWith(`${basePath}/prospects`) ? "page" : undefined}
          onClick={() => setMoreOpen((open) => !open)}
        >
          <MoreHorizontal size={18} aria-hidden="true" />
          More
        </button>
      </nav>
      {moreOpen ? (
        <div className="more-sheet" role="menu">
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/pipeline?${search}` : `${basePath}/pipeline`}>Pipeline</Link>
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/prospects?${search}` : `${basePath}/prospects`}>Prospects</Link>
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/sources?${search}` : `${basePath}/sources`}>Sources</Link>
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/tools?${search}` : `${basePath}/tools`}>Tools</Link>
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/reports?${search}` : `${basePath}/reports`}>Reports</Link>
          <Link role="menuitem" className="menu-item" href={search ? `${basePath}/settings?${search}` : `${basePath}/settings`}>Settings</Link>
        </div>
      ) : null}
      <WorkspaceRuntime />
      <Toaster notice={toast} onDismiss={dismissToast} />
    </div>
  );
}
