"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Dialog, DialogBackdrop, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@ui-sdk/react/menu";
import { spectraIcons } from "./icons";
import { reducedMotion, steps } from "./motion";

const rings = [
  "M25.20 10.85A11.6 11.6 0 0 1 33.15 18.80",
  "M33.15 25.20A11.6 11.6 0 0 1 25.20 33.15",
  "M18.80 33.15A11.6 11.6 0 0 1 10.85 25.20",
  "M10.85 18.80A11.6 11.6 0 0 1 18.80 10.85",
];

export type Icon = keyof typeof spectraIcons;
export function Glyph({ name, size = 22, className }: { name: Icon; size?: number; className?: string }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true"><path d={spectraIcons[name]} /></svg>;
}
function Logo({ size = 44 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 44 44" className="logo-mark" aria-hidden="true">
    <circle cx="22" cy="22" r="22" fill="var(--solid)" />
    <g fill="none" strokeWidth="5" strokeLinecap="round">{rings.map((path, index) => <path key={path} className="logo-stroke" d={path} stroke={"var(--c" + (index + 1) + ")"} style={{ animationDelay: (.45 + index * .1) + "s" }} />)}</g>
    <circle className="logo-core" cx="22" cy="22" r="3.1" fill="var(--on-solid)" />
  </svg>;
}
function Portrait({ size = 40 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="avatar-svg">
    <circle cx="20" cy="20" r="20" fill="#ebe5dc" />
    <path d="M5.5 40c1.2-7 7.2-10.6 14.5-10.6S33.3 33 34.5 40Z" fill="#2c3547" />
    <path d="M17 26.5h6v4.2c-1 1-2 1.4-3 1.4s-2-.4-3-1.4v-4.2Z" fill="#d9a07a" />
    <ellipse cx="12.6" cy="19.2" rx="1.4" ry="2" fill="#e2a982" /><ellipse cx="27.4" cy="19.2" rx="1.4" ry="2" fill="#e2a982" />
    <ellipse cx="20" cy="18.6" rx="7.4" ry="8.7" fill="#eab88f" />
    <path d="M12.5 18.4c-.9-6.4 2.7-10.6 7.7-10.6 5.4 0 8.4 3.8 7.4 10.4-.8-2.8-2.4-4.4-4.6-4.9-2.6.8-6.6.6-8.6-.8-.9 1.6-1.5 3.6-1.9 5.9Z" fill="#2a1d17" />
    <path d="M12.7 19.8c.2 6 3.5 9.6 7.3 9.6s7.1-3.6 7.3-9.6c-.8 2-2 3.1-3.3 3.3-1.2-1-2.6-1.4-4-1.4s-2.8.4-4 1.4c-1.3-.2-2.5-1.3-3.3-3.3Z" fill="#2a1d17" />
    <path d="M18.3 24.6c1.1.5 2.3.5 3.4 0" stroke="#e9b08c" strokeWidth=".9" strokeLinecap="round" fill="none" />
    <circle cx="17.1" cy="18.4" r=".85" fill="#2a1d17" /><circle cx="22.9" cy="18.4" r=".85" fill="#2a1d17" />
    <path d="M15.6 16.3c.9-.5 2-.6 2.9-.3m6 0c-.9-.3-2-.2-2.9.3" stroke="#2a1d17" strokeWidth=".9" strokeLinecap="round" fill="none" />
  </svg>;
}

export const palettes = [
  { id: "spectrum", label: "Spectrum", note: "Violet, pink, lime, amber", colors: ["#6d4cf2", "#ff5f8a", "#b4e14b", "#ffb43d"] },
  { id: "citrus", label: "Citrus", note: "Orange, sun, green, violet", colors: ["#f2632f", "#ffc83a", "#2db57b", "#8b5cf6"] },
  { id: "lagoon", label: "Lagoon", note: "Teal, coral, sand, lilac", colors: ["#0f9d8c", "#ff7a59", "#f2bf45", "#a073ff"] },
  { id: "berry", label: "Berry", note: "Magenta, violet, peach, mint", colors: ["#d63a7b", "#8d5cf6", "#ff9a5e", "#35c495"] },
] as const;
export type PaletteId = (typeof palettes)[number]["id"];
export type Theme = "light" | "dark";
export type Entry = { id: string; label: string; icon: Icon };
export type SearchEntry = { id: string; title: string; meta: string; icon: Icon; open: () => void };

const topTabs = [
  { id: "overview", label: "Overview", pages: ["overview"] },
  { id: "follow-ups", label: "Activity", pages: ["follow-ups", "notifications"] },
  { id: "leads", label: "Manage", pages: ["leads", "pipeline", "sales", "deals", "clients", "projects"] },
  { id: "marketing", label: "Program", pages: ["marketing"] },
  { id: "users", label: "Account", pages: ["users", "quotations", "invoices"] },
  { id: "reports", label: "Reports", pages: ["reports", "analytics"] },
];

function useIndicator<T extends HTMLElement = HTMLElement>(active: string, vertical: boolean) {
  const parent = useRef<T>(null);
  const indicator = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const node = parent.current;
    const visual = indicator.current;
    if (!node || !visual) return;
    function align() {
      if (!node || !visual) return;
      const target = node.querySelector<HTMLElement>("[data-indicator='" + active + "']");
      visual.style.opacity = target ? "1" : "0";
      if (!target) return;
      visual.style.transform = "translate(" + target.offsetLeft + "px," + (vertical ? target.offsetTop : 0) + "px)";
      visual.style.width = target.offsetWidth + "px";
      if (!vertical && node.scrollWidth > node.clientWidth) node.scrollTo({ left: target.offsetLeft - 24, behavior: reducedMotion() ? "instant" : "smooth" });
    }
    align();
    const observer = new ResizeObserver(align);
    observer.observe(node);
    return () => observer.disconnect();
  }, [active, vertical]);
  return [parent, indicator] as const;
}

function origin(element: HTMLElement): [number, number] {
  const box = element.getBoundingClientRect();
  return [box.left + box.width / 2, box.top + box.height / 2];
}

function Dots({ colors }: { colors: readonly string[] }) {
  return <span className="pal-dots" style={steps({ "--sz": "14px" })} aria-hidden="true">{colors.map((color, index) => <i key={color} style={steps({ background: color, "--n": index })} />)}</span>;
}

type HeaderNotice = { id: string; title: string; body: string; unread: boolean; open: () => void };

export function SpectraHeader({ view, unread, notifications, alerts, markRead, search, replay, openAppearance }: {
  view: string; unread: number; notifications: HeaderNotice[]; alerts: HeaderNotice[]; markRead: () => void;
  search: () => void; replay: () => void; openAppearance: () => void;
}) {
  const active = topTabs.find((item) => item.pages.includes(view))?.id ?? "";
  const [parent, indicator] = useIndicator(active, false);
  return <header className="topbar">
    <a href="#overview" className="pill brand" aria-label="Neoo Search FZE overview"><Logo /><span className="brand-name">Neoo Search FZE</span></a>
    <nav className="pill nav" ref={parent} aria-label="Primary navigation">
      <span className="nav-ind" ref={indicator} aria-hidden="true" />
      {topTabs.map((tab, index) => <a href={"#" + tab.id} data-indicator={tab.id} key={tab.id}
        className={tab.id === active ? "on" : undefined} aria-current={tab.id === active ? "page" : undefined} style={steps({ "--i": index })}>{tab.label}</a>)}
    </nav>
    <div className="pill tools">
      <button type="button" className="tool" aria-label="Search workspace" aria-keyshortcuts="Control+K Meta+K" onClick={search}><Glyph name="search" /></button>
      <Menu>
        <MenuTrigger className="tool" aria-label={"Notifications, " + unread + " unread"}><Glyph name="bell" />{unread > 0 && <span className="bell-dot" />}</MenuTrigger>
        <MenuContent className="pop notif-pop spectra-menu" align="end" sideOffset={10}>
          <div className="pop-head"><strong>Notifications</strong><MenuItem className="link" disabled={!unread} onSelect={markRead}>Mark all as read</MenuItem></div>
          <div className="notif-list">
            {notifications.map((item) => <MenuItem key={item.id} className={"notif" + (item.unread ? " unread" : "")} onSelect={item.open}>
              <span className="notif-ic accent"><Glyph name="bell" size={17} /></span><span className="notif-txt"><strong>{item.title}</strong><small>{item.body}</small></span>
            </MenuItem>)}
            {!notifications.length && <p className="palette-empty">You’re all caught up.</p>}
          </div>
          <MenuItem className="pop-foot" onSelect={() => { window.location.hash = "notifications"; }}>View all activity <Glyph name="arrowRight" size={16} /></MenuItem>
        </MenuContent>
      </Menu>
      <Menu>
        <MenuTrigger className="tool" aria-label="Workspace alerts"><Glyph name="info" /></MenuTrigger>
        <MenuContent className="pop alert-pop spectra-menu" align="end" sideOffset={10}>
          <div className="pop-head"><strong>Workspace alerts</strong><span className="pop-badge">{alerts.length}</span></div>
          {alerts.map((item) => <MenuItem key={item.id} className="alert-row" onSelect={item.open}>
            <span className="notif-ic amber"><Glyph name="clock" size={18} /></span><span className="notif-txt"><strong>{item.title}</strong><small>{item.body}</small></span>
          </MenuItem>)}
          {!alerts.length && <p className="palette-empty">No reminders are due.</p>}
          <MenuItem className="pop-foot" onSelect={() => { window.location.hash = "notifications"; }}>Open notifications <Glyph name="arrowRight" size={16} /></MenuItem>
        </MenuContent>
      </Menu>
    </div>
    <Menu>
      <MenuTrigger className="pill user" aria-label="Super admin menu"><Portrait /><span className="user-txt"><strong>Super Admin</strong><small>Neoo Search FZE</small></span><Glyph name="chevDown" className="user-chev" size={16} /></MenuTrigger>
      <MenuContent className="pop user-pop spectra-menu" align="end" sideOffset={10}>
        <MenuItem className="menu-item" onSelect={() => { window.location.hash = "users"; }}><Glyph name="user" size={17} />Users</MenuItem>
        <MenuItem className="menu-item" onSelect={openAppearance}><Glyph name="gear" size={17} />Appearance settings</MenuItem>
        <MenuItem className="menu-item" onSelect={replay}><Glyph name="replay" size={17} />Replay intro animation</MenuItem>
      </MenuContent>
    </Menu>
  </header>;
}

export function SpectraRail({ view, links, theme, palette, onTheme, onPalette, replay }: {
  view: string; links: Entry[]; theme: Theme; palette: PaletteId;
  onTheme: (value: Theme, point: [number, number]) => void;
  onPalette: (value: PaletteId, point: [number, number]) => void;
  replay: () => void;
}) {
  const current = palettes.find((item) => item.id === palette) ?? palettes[0];
  const primary = view === "invoices" ? "quotations" : view === "analytics" ? "reports" : view === "pipeline" ? "leads" : view === "deals" ? "sales" : view;
  const [nav, navIndicator] = useIndicator(primary, true);
  const [modes, modeIndicator] = useIndicator<HTMLDivElement>(theme, true);
  return <aside className="rail" aria-label="Workspace sections">
    <div className="rail-group theme-group" ref={modes}>
      <span className="rail-ind soft" ref={modeIndicator} aria-hidden="true" />
      {(["light", "dark"] as const).map((mode, index) => <button key={mode} type="button" aria-label={mode + " mode"} aria-pressed={theme === mode}
        className={"rail-btn" + (theme === mode ? " on" : "")} data-indicator={mode} data-tip={mode === "light" ? "Light mode" : "Dark mode"} style={steps({ "--i": index })}
        onClick={(event) => onTheme(mode, origin(event.currentTarget))}><Glyph name={mode === "light" ? "sun" : "moon"} className={mode === "light" ? "sun-ic" : "moon-ic"} /></button>)}
    </div>
    <div className="rail-group palette-group">
      <Menu>
        <MenuTrigger className="rail-btn pal-btn" aria-label="Colour palette" data-tip="Colour palette">
          <span className="pal-ring" aria-hidden="true">{current.colors.map((color, index) => <i key={color} style={steps({ "--n": index, "--pc": color, background: color })} />)}</span>
        </MenuTrigger>
        <MenuContent className="pop pal-pop spectra-menu" side="right" align="start" sideOffset={14} alignOffset={-4}>
          <div className="pop-head"><strong>Colour palette</strong></div>
          {palettes.map((item) => <MenuItem key={item.id} className={"pal-opt" + (palette === item.id ? " on" : "")}
            onSelect={(event) => onPalette(item.id, event instanceof MouseEvent && event.detail > 0 ? [event.clientX, event.clientY] : [innerWidth / 2, 0])}>
            <Dots colors={item.colors} /><span><b>{item.label}</b><small>{item.note}</small></span>{palette === item.id && <Glyph name="check" size={15} />}
          </MenuItem>)}
        </MenuContent>
      </Menu>
    </div>
    <nav className="rail-group main-group" ref={nav} aria-label="CRM modules">
      <span className="rail-ind" ref={navIndicator} aria-hidden="true" />
      {links.map((item, index) => <a key={item.id} className={"rail-btn" + (primary === item.id ? " on" : "")}
        href={"#" + item.id} data-indicator={item.id} data-tip={item.label} aria-label={item.label}
        aria-current={primary === item.id ? "page" : undefined} style={steps({ "--i": index + 2 })}><Glyph name={item.icon} /></a>)}
    </nav>
    <div className="rail-group foot-group">
      <a href="#notifications" className="rail-btn" data-tip="Notifications" aria-label="Notifications"><Glyph name="help" /></a>
      <button type="button" className="rail-btn" data-tip="Replay intro" aria-label="Replay intro animation" onClick={replay}><Glyph name="replay" /></button>
    </div>
  </aside>;
}

export function SpectraHeading({ title, caption, children }: { title: string; caption: string; children?: ReactNode }) {
  const words = title.split(" ");
  return <header className="page-head">
    <div><h1 aria-label={title}>{words.map((word, index) => <span className="word" style={steps({ "--i": index })} aria-hidden="true" key={index}>{word}{index < words.length - 1 && " "}</span>)}</h1>
      <p className="rv" style={steps({ "--i": words.length })}>{caption}</p></div>
    {children}
  </header>;
}

export function SpectraSearch({ close, entries }: { close: () => void; entries: SearchEntry[] }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const text = query.trim().toLowerCase();
  const matches = entries.filter((entry) => !text || (entry.title + " " + entry.meta).toLowerCase().includes(text)).slice(0, 9);
  const selected = Math.min(index, Math.max(0, matches.length - 1));
  function pick(entry: SearchEntry) { close(); entry.open(); }
  return <Dialog open onOpenChange={(next) => { if (!next) close(); }}>
    <DialogBackdrop className="spectra-veil" />
    <DialogContent className="palette spectra-command" initialFocus="#spectra-query">
      <DialogTitle className="sr-only">Search workspace</DialogTitle>
      <DialogDescription className="sr-only">Find a page, lead, or CRM record.</DialogDescription>
      <div className="palette-input"><Glyph name="search" /><input id="spectra-query" autoComplete="off" value={query} placeholder="Search anything…" aria-label="Search workspace"
        onChange={(event) => { setQuery(event.target.value); setIndex(0); }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") { event.preventDefault(); setIndex(Math.max(0, Math.min(matches.length - 1, selected + (event.key === "ArrowDown" ? 1 : -1)))); }
          if (event.key === "Enter" && matches[selected]) { event.preventDefault(); pick(matches[selected]); }
        }} /><kbd>Esc</kbd></div>
      <div className="palette-list" aria-live="polite">
        {matches.length ? matches.map((entry, row) => <button type="button" key={entry.id} className={"palette-row" + (row === selected ? " on" : "")} onMouseEnter={() => setIndex(row)} onClick={() => pick(entry)}>
          <span className="palette-ic"><Glyph name={entry.icon} size={18} /></span><span className="palette-txt"><strong>{entry.title}</strong><small>{entry.meta}</small></span><Glyph name="arrowRight" size={17} />
        </button>) : <p className="palette-empty">No matching results.</p>}
      </div>
      <div className="palette-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> Navigate</span><span><kbd>↵</kbd> Open</span></div>
    </DialogContent>
  </Dialog>;
}

export function SpectraPage({ children, initial }: { children: ReactNode; initial: boolean }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(true), initial ? 3000 : 1700);
    return () => window.clearTimeout(timer);
  }, [initial]);
  return <main id="main-content" tabIndex={-1} className={"main" + (settled ? " settled" : "")} style={steps({ "--base": initial ? "520ms" : "0ms" })}>{children}</main>;
}
