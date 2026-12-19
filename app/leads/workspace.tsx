"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Button } from "@ui-sdk/react/button";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxItemIndicator, ComboboxLabel, ComboboxList, ComboboxTrigger } from "@ui-sdk/react/combobox";
import {
  ArrowDownToLine, Check, ChevronDown, CircleAlert, CircleCheck, Database, Plus, Search, X,
} from "lucide-react";
import { AnalyticsPanels, Metrics } from "./analytics";
import { Choice } from "./controls";
import { LeadPipeline } from "./dashboard";
import { active, activity, changeLead, dateKey, formatDate, nextFollowUp, type FollowUp, type Lead, type LeadFields, type Source } from "./data";
import { FollowUpForm, LeadPanel, type LeadUpdate, type PanelState } from "./lead-panel";
import { initializeLeads, saveLeads, useLeads } from "./store";
import { defaultFilters, FollowUpQueue, LeadTable, type Filters } from "./work-queue";
import { RecordDetail } from "../crm/detail";
import { byKind, clientFromLead, invoiceFromQuote, labels, nextNumber, sections, upsert, type CRMRecord, type Invoice, type Kind, type Section } from "../crm/model";
import { getNotices, ModulePage, Notifications, Reports, type Notice } from "../crm/pages";
import { updateCRM, useCRM } from "../crm/store";
import { Drawer, RecordForm } from "../crm/ui";
import { UserEditor, UsersPage, type UserSave } from "../crm/users";
import { saveWorkspaceUser } from "../crm/users-model";
import { Glyph, SpectraHeader, SpectraHeading, SpectraPage, SpectraRail, SpectraSearch, palettes, type Icon, type PaletteId, type SearchEntry, type Theme } from "../spectra/chrome";
import { SpectraOverview } from "../spectra/overview";
import { SpectraDeals } from "../spectra/deals";
import { liquidSwitch, reducedMotion, steps } from "../spectra/motion";

const navigation = [
  { id: "overview", title: "Overview", icon: "category", subtitle: "Track enquiry volume, pipeline progress, and the follow-ups that need attention." },
  { id: "leads", title: "Leads", icon: "users", subtitle: "Find contacts, assign owners, and update lead details." },
  { id: "pipeline", title: "Pipeline", icon: "layers", subtitle: "Drag a lead into another stage or use its stage dropdown." },
  { id: "follow-ups", title: "Follow-ups", icon: "calendar", subtitle: "Manage scheduled conversations and overdue reminders." },
  { id: "analytics", title: "Analytics", icon: "chart", subtitle: "See where leads come from and how they convert." },
  { id: "sales", title: "Sales", icon: "trend", subtitle: "Manage opportunities, follow-ups, and monthly sales targets." },
  { id: "deals", title: "Deals", icon: "layers", subtitle: "Drag cards to move deals through the pipeline, or choose a stage from the card." },
  { id: "marketing", title: "Marketing", icon: "gift", subtitle: "Plan campaigns, track spend, and measure enquiries by source." },
  { id: "clients", title: "Clients", icon: "user", subtitle: "Manage contacts, onboarding, and client communication." },
  { id: "projects", title: "Projects", icon: "layers", subtitle: "Assign work, monitor task progress, and track deadlines." },
  { id: "quotations", title: "Quotations", icon: "receipt", subtitle: "Prepare client quotations and track acceptance." },
  { id: "invoices", title: "Invoices", icon: "receipt", subtitle: "Issue invoices, record payments, and track outstanding balances." },
  { id: "reports", title: "Reports", icon: "chart", subtitle: "Review performance across sales, marketing, clients, projects, and billing." },
  { id: "users", title: "Users", icon: "gear", subtitle: "Manage workspace users, roles, and module permissions." },
  { id: "notifications", title: "Notifications", icon: "bell", subtitle: "Review CRM updates and upcoming deadlines in one place." },
] as const;
type View = (typeof navigation)[number]["id"];
type QueueFilter = "All open" | "Due now" | "Upcoming" | "Completed";
type BusinessPanel = { mode: "detail" | "edit"; id: string } | { mode: "new"; kind: Kind; preset?: Record<string, string> };
const leadViews: readonly View[] = ["leads", "pipeline", "follow-ups", "analytics"];
const billingViews: readonly View[] = ["quotations", "invoices"];
const salesViews: readonly View[] = ["sales", "deals"];
const preferenceKey = "neoo-search.crm.";
const railViews: readonly View[] = ["overview", "sales", "follow-ups", "leads", "quotations", "clients", "projects", "marketing", "users"];
const recordIcons: Record<Kind, Icon> = { deal: "trend", campaign: "gift", client: "user", project: "layers", quote: "note", invoice: "receipt" };

function getView(): View {
  const hash = window.location.hash.replace(/^#\/?/, "");
  return navigation.find((item) => item.id === hash)?.id ?? "overview";
}

function preference(key: string) {
  try {
    return window.localStorage.getItem(preferenceKey + key);
  } catch {
    return null;
  }
}

function persistPreference(key: string, value: string) {
  try {
    window.localStorage.setItem(preferenceKey + key, value);
  } catch {
    // The selected appearance still applies for the current visit.
  }
}

function getGreeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

function subscribeView(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function subscribeDate(callback: () => void) {
  const timer = window.setInterval(callback, 60_000);
  window.addEventListener("focus", callback);
  return () => { window.clearInterval(timer); window.removeEventListener("focus", callback); };
}

function exportCsv(leads: Lead[]) {
  const rows = [
    ["Name", "Company", "Email", "Phone", "Status", "Source", "Owner", "Next follow-up", "Added", "Converted", "Requirements"],
    ...leads.map((lead) => [lead.name, lead.company, lead.email, lead.phone, lead.status, lead.source, lead.owner, nextFollowUp(lead)?.date ?? "", lead.created, lead.converted ?? "", lead.requirement]),
  ];
  const csv = rows.map((row) => row.map((value) => {
    const text = /^[\s]*[=+@-]|^[\r\n\t]/.test(value) ? "'" + value : value;
    return '"' + text.replaceAll('"', '""') + '"';
  }).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "neoo-search-leads-" + dateKey() + ".csv";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

function ModuleNavigation({ view, due }: { view: View; due: number }) {
  const pages = leadViews.includes(view) ? leadViews : salesViews.includes(view) ? salesViews : billingViews;
  return <nav className="seg spectra-module-nav" aria-label="Module pages">
    {pages.map((id) => {
      const page = navigation.find((item) => item.id === id)!;
      return <a key={id} href={"#" + id} aria-current={view === id ? "page" : undefined}>
        {page.title}{id === "follow-ups" && due > 0 && <small aria-label={due + " due"}>{due}</small>}
      </a>;
    })}
  </nav>;
}

function ScheduleDialog({ leads, today, close, schedule }: {
  leads: Lead[]; today: string; close: () => void; schedule: (id: string, item: FollowUp) => void;
}) {
  const [leadId, setLeadId] = useState("");
  const [scrollTop, setScrollTop] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const rowHeight = 37;
  const visibleHeight = 220;
  const items = leads.map((lead) => ({ value: lead.id, label: lead.name + (lead.company ? " · " + lead.company : "") }))
    .sort((a, b) => a.label.localeCompare(b.label));
  function requestClose() {
    if (dirty) setDiscard(true);
    else close();
  }
  return <Dialog open onOpenChange={(open) => { if (!open) requestClose(); }} closeOnOutsidePress={false}>
    <DialogBackdrop className="drawer-backdrop" />
    <DialogContent className="lead-drawer" initialFocus="content">
      <div className="drawer-header"><div><DialogTitle>Schedule follow-up</DialogTitle><DialogDescription>Choose a lead and set a reminder.</DialogDescription></div><DialogClose className="button button-icon button-ghost" aria-label="Close schedule panel"><X size={20} aria-hidden="true" /></DialogClose></div>
      {discard && <div className="discard-banner" role="alert"><span>Discard unsaved changes?</span><Button className="button button-outline" onClick={() => setDiscard(false)}>Keep editing</Button><Button className="button button-danger" onClick={close}>Discard</Button></div>}
      <div className="drawer-scroll schedule-scroll">
        <Combobox items={items} value={leadId || null} onValueChange={(value) => setLeadId(typeof value === "string" ? value : "")}
          onQueryChange={() => { if (scroller.current) scroller.current.scrollTop = 0; setScrollTop(0); }}
          onHighlight={(_, { index }) => {
            const element = scroller.current;
            if (!element || index < 0) return;
            const top = index * rowHeight;
            if (top < element.scrollTop) element.scrollTop = top;
            else if (top + rowHeight > element.scrollTop + element.clientHeight) element.scrollTop = top + rowHeight - element.clientHeight;
          }}>
          <div className="field">
            <ComboboxLabel>Lead</ComboboxLabel>
            <div className="search-box combo-trigger">
              <Search size={16} aria-hidden="true" /><ComboboxInput placeholder="Search leads by name or company…" />
              <ComboboxTrigger className="button button-ghost button-icon" aria-label="Show leads"><ChevronDown size={16} aria-hidden="true" /></ComboboxTrigger>
            </div>
          </div>
          <ComboboxContent className="select-content">
            <ComboboxEmpty className="empty-inline">No matching leads.</ComboboxEmpty>
            <div className="combo-scroll" ref={scroller} onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}>
              <ComboboxList>{(state) => {
                const choices = state.items as { value: string; label: string }[];
                const start = Math.max(0, Math.min(choices.length - 1, Math.floor(scrollTop / rowHeight)) - 3);
                const end = Math.min(choices.length, Math.ceil((scrollTop + visibleHeight) / rowHeight) + 3);
                return <div className="combo-results" style={{ height: choices.length * rowHeight }}>
                  {choices.slice(start, end).map((item, offset) => <ComboboxItem className="select-item combo-option" key={item.value} value={item.value} label={item.label} index={start + offset}
                    style={{ top: (start + offset) * rowHeight, height: rowHeight }}><span>{item.label}</span><ComboboxItemIndicator><Check size={15} aria-hidden="true" /></ComboboxItemIndicator></ComboboxItem>)}
                </div>;
              }}</ComboboxList>
            </div>
          </ComboboxContent>
        </Combobox>
        {leadId && <FollowUpForm today={today} save={(item) => schedule(leadId, item)} dirty={() => setDirty(true)} close={requestClose} />}
      </div>
    </DialogContent>
  </Dialog>;
}

export function LeadWorkspace() {
  const view = useSyncExternalStore(subscribeView, getView, () => "overview" as View);
  const [palette, setPalette] = useState<PaletteId>("spectrum");
  const [theme, setTheme] = useState<Theme>("light");
  const [motion, setMotion] = useState<"full" | "reduced">("full");
  const [searchOpen, setSearchOpen] = useState(false);
  const [appearance, setAppearance] = useState(false);
  const [intro, setIntro] = useState(0);
  const [booting, setBooting] = useState(true);
  const greeting = useSyncExternalStore(subscribeDate, getGreeting, () => "Good afternoon");
  const today = useSyncExternalStore(subscribeDate, dateKey, () => "2026-12-19");
  const page = navigation.find((item) => item.id === view) ?? navigation[0];
  const leads = useLeads();
  const crm = useCRM();
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [listVersion, setListVersion] = useState(0);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("All open");
  const [panel, setPanel] = useState<PanelState | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const [business, setBusiness] = useState<BusinessPanel | null>(null);
  const [userEditor, setUserEditor] = useState<{ id?: string } | null>(null);
  const [notice, setNotice] = useState<{ text: string; saved: boolean }>();
  const searchRef = useRef<HTMLInputElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const dueCount = leads.flatMap((lead) => lead.followups).filter((item) => !item.done && item.date <= today).length;
  const selectedLead = panel && "id" in panel ? leads.find((lead) => lead.id === panel.id) : undefined;
  const selectedRecord = business && "id" in business ? crm.records.find((record) => record.id === business.id) : undefined;
  const section = Object.hasOwn(sections, view) ? view as Section : undefined;
  const selectedUser = userEditor?.id ? crm.users.find((user) => user.id === userEditor.id) : undefined;
  const notifications = getNotices(crm, leads, today);
  const unread = notifications.filter((item) => !crm.read.includes(item.id)).length;

  const showSearch = useCallback(() => {
    returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSearchOpen(true);
  }, []);

  useEffect(() => {
    initializeLeads();
    const frame = requestAnimationFrame(() => {
      const saved = preference("palette");
      const match = palettes.find((item) => item.id === saved);
      if (match) setPalette(match.id);
      setTheme(preference("theme") === "dark" ? "dark" : "light");
      setMotion(preference("motion") === "reduced" ? "reduced" : "full");
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setBooting(false), 3200);
    return () => window.clearTimeout(timer);
  }, [intro]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: reducedMotion() ? "instant" : "smooth" });
  }, [view]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (panel || business || scheduling || userEditor || appearance || event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      if (searchOpen) setSearchOpen(false);
      else showSearch();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [appearance, business, panel, scheduling, searchOpen, showSearch, userEditor]);

  useEffect(() => {
    if (!notice || !notice.saved) return;
    const timer = window.setTimeout(() => setNotice(undefined), 4_500);
    return () => window.clearTimeout(timer);
  }, [notice]);

  function open(next: PanelState | "schedule") {
    if (!searchOpen) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (next === "schedule") setScheduling(true);
    else setPanel(next);
  }

  function close() {
    setPanel(null);
    setScheduling(false);
    setBusiness(null);
    setUserEditor(null);
    requestAnimationFrame(() => returnFocus.current?.focus());
  }

  function showLeads(status = defaultFilters.status, source: Filters["source"] = defaultFilters.source) {
    setFilters({ ...defaultFilters, status, source });
    setListVersion((value) => value + 1);
    if (view !== "leads") window.location.hash = "leads";
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document.getElementById("lead-list")?.scrollIntoView({ block: "start" });
    }));
  }

  function updateFilter<Key extends keyof Filters>(key: Key, value: Filters[Key]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function onSource(source: Source) {
    showLeads(defaultFilters.status, source);
  }

  const update: LeadUpdate = (id, change, message) => {
    const saved = saveLeads((current) => current.map((lead) => lead.id === id ? change(lead) : lead));
    setNotice({ saved, text: message });
  };

  function save(fields: LeadFields) {
    const today = dateKey();
    if (selectedLead) {
      update(selectedLead.id, (lead) => changeLead(lead, fields, today), "Lead updated");
      setPanel({ mode: "detail", id: selectedLead.id });
      return;
    }
    const id = crypto.randomUUID();
    const history = [activity("created", "Lead captured through " + fields.source + ".")];
    if (fields.owner !== "Unassigned") history.unshift(activity("owner", "Assigned to " + fields.owner + "."));
    if (fields.status !== "New") history.unshift(activity("status", "Status set to " + fields.status + "."));
    const lead = { ...fields, id, created: today, converted: fields.status === "Converted" ? today : null, followups: [], history };
    const saved = saveLeads((current) => [lead, ...current]);
    setNotice({ saved, text: "Lead created" });
    setPanel({ mode: "detail", id });
  }

  function schedule(id: string, item: FollowUp) {
    const entry = activity("followup", "Scheduled “" + item.subject + "” for " + formatDate(item.date) + ".");
    update(id, (lead) => ({ ...lead, followups: [...lead.followups, item], history: [entry, ...lead.history] }), "Follow-up scheduled");
    setQueueFilter("All open");
    close();
  }

  const query = filters.query.trim().toLocaleLowerCase();
  const filteredLeads = leads.filter((lead) => (
    (!query || [lead.name, lead.company, lead.email, lead.phone].some((value) => value.toLocaleLowerCase().includes(query))) &&
    (filters.status === "All statuses" || (filters.status === "Active leads" ? active(lead) : lead.status === filters.status)) &&
    (filters.source === "All sources" || lead.source === filters.source) &&
    (filters.owner === "All owners" || lead.owner === filters.owner)
  )).sort((a, b) => filters.sort === "Name A–Z" ? a.name.localeCompare(b.name) : filters.sort === "Oldest first" ? a.created.localeCompare(b.created) : b.created.localeCompare(a.created));

  function showDue() {
    setQueueFilter("Due now");
    window.location.hash = "follow-ups";
  }

  function changePalette(value: PaletteId, point: [number, number]) {
    if (value === palette) return;
    liquidSwitch(point, () => {
      setPalette(value);
      persistPreference("palette", value);
    });
  }

  function changeTheme(value: Theme, point: [number, number]) {
    if (value === theme) return;
    liquidSwitch(point, () => {
      setTheme(value);
      persistPreference("theme", value);
    });
  }

  function replay() {
    setBooting(true);
    setIntro((value) => value + 1);
    window.location.hash = "overview";
  }

  const openLead = (id: string) => open({ mode: "detail", id });

  function openUser(id?: string) {
    if (!searchOpen) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setUserEditor({ id });
  }

  const saveUser: UserSave = (input, id) => {
    let error: ReturnType<UserSave>;
    const userId = id ?? crypto.randomUUID();
    const saved = updateCRM((data) => {
      const result = saveWorkspaceUser(data.users, input, userId);
      if ("error" in result) {
        error = result;
        return data;
      }
      return { ...data, users: result.users };
    });
    if (error) return error;
    setNotice({ saved, text: id ? "User updated" : "User added" });
    close();
  };

  function openBusiness(next: BusinessPanel) {
    if (!business && !panel && !searchOpen) returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setPanel(null);
    setBusiness(next);
  }

  function openRecord(record: CRMRecord) {
    openBusiness({ mode: "detail", id: record.id });
  }

  function openLinkedLead(id: string) {
    setBusiness(null);
    setPanel({ mode: "detail", id });
  }

  function saveRecord(record: CRMRecord, message?: string, showDetail = true) {
    let leadSaved = true;
    if (record.kind === "deal" && record.status === "Won" && selectedRecord?.status !== "Won" && record.leadId) {
      const lead = leads.find((item) => item.id === record.leadId);
      if (lead && lead.status !== "Converted") leadSaved = saveLeads((current) => current.map((item) => item.id === lead.id ? changeLead(item, { status: "Converted" }, today) : item));
    }
    const saved = updateCRM((state) => {
      if (record.kind === "deal" && record.status === "Won" && !record.clientId) {
        const lead = leads.find((item) => item.id === record.leadId);
        if (lead) {
          const client = clientFromLead(state, lead, today);
          return upsert(upsert(state, client), { ...record, clientId: client.id });
        }
      }
      if ((record.kind === "quote" || record.kind === "invoice") && !state.records.some((item) => item.id === record.id)) {
        return upsert(state, { ...record, number: nextNumber(state.records, record.kind) });
      }
      return upsert(state, record);
    });
    setNotice({ saved: saved && leadSaved, text: message ?? labels[record.kind] + " saved" });
    if (showDetail) setBusiness({ mode: "detail", id: record.id });
  }

  function convertClient(lead: Lead) {
    const client = clientFromLead(crm, lead, today);
    saveRecord(client, "Client record ready");
    setPanel(null);
  }

  function openNotice(item: Notice) {
    if (item.leadId) openLead(item.leadId);
    else if (item.recordId) {
      const record = crm.records.find((candidate) => candidate.id === item.recordId);
      if (record) openRecord(record);
    }
  }

  function markNotices(ids: string[]) {
    if (!updateCRM((data) => ({ ...data, read: [...new Set([...data.read, ...ids])] }))) {
      setNotice({ saved: false, text: "Notifications marked read" });
    }
  }

  function headerNotice(item: Notice) {
    return {
      id: item.id,
      title: item.title,
      body: item.detail,
      unread: !crm.read.includes(item.id),
      open: () => {
        markNotices([item.id]);
        openNotice(item);
      },
    };
  }

  const rail = railViews.map((id) => {
    const item = navigation.find((candidate) => candidate.id === id)!;
    return { id, label: id === "quotations" ? "Billing" : item.title, icon: item.icon };
  });
  const searchEntries: SearchEntry[] = searchOpen ? [
    ...navigation.map((item) => ({ id: "page-" + item.id, title: item.title, meta: "Go to page", icon: item.icon, open: () => { window.location.hash = item.id; } })),
    ...leads.map((lead) => ({ id: lead.id, title: lead.name, meta: "Lead · " + lead.company, icon: "users" as const, open: () => openLead(lead.id) })),
    ...crm.records.map((record) => ({ id: record.id, title: record.title, meta: labels[record.kind], icon: recordIcons[record.kind], open: () => openRecord(record) })),
    ...crm.users.map((user) => ({ id: "user-" + user.id, title: user.name, meta: user.role, icon: "user" as const, open: () => openUser(user.id) })),
  ] : [];

  return (
    <div className="app-shell v64" data-palette={palette} data-theme={theme} data-motion={motion}>
      <a className="skip-link" href="#main-content" onClick={(event) => {
        event.preventDefault();
        document.getElementById("main-content")?.focus();
      }}>Skip to main content</a>
      <div key={intro} className={"shell" + (booting ? " booting" : "")}>
        <SpectraHeader view={view} unread={unread} search={showSearch} replay={replay} openAppearance={() => setAppearance(true)}
          notifications={notifications.slice(0, 5).map(headerNotice)}
          alerts={notifications.filter((item) => item.date <= today && /follow-up|reminder|deadline/i.test(item.category)).slice(0, 4).map(headerNotice)}
          markRead={() => markNotices(notifications.map((item) => item.id))} />
        <div className="frame">
          <SpectraRail view={view} links={rail} theme={theme} palette={palette} onTheme={changeTheme} onPalette={changePalette} replay={replay} />
          <SpectraPage key={view} initial={booting}>
          <SpectraHeading title={view === "overview" ? greeting + ", Super Admin" : page.title}
            caption={view === "overview" ? "Stay on top of your tasks, monitor progress, and track status." : page.subtitle}>
            {view !== "overview" && <div className="page-actions rv" style={steps({ "--i": 6 })}>
              {view === "leads" && <Button className="button button-outline" disabled={!filteredLeads.length} onClick={() => { exportCsv(filteredLeads); setNotice({ text: "Lead export downloaded", saved: true }); }}><ArrowDownToLine size={17} aria-hidden="true" />Export</Button>}
              {view === "users" ? <Button className="button button-primary" onClick={() => openUser()}><Plus size={18} aria-hidden="true" />Add user</Button>
                : view === "deals" ? <Button className="button button-primary" onClick={() => openBusiness({ mode: "new", kind: "deal" })}><Plus size={18} aria-hidden="true" />Add deal</Button>
                : section ? <Button className="button button-primary" onClick={() => openBusiness({ mode: "new", kind: sections[section] })}><Plus size={18} aria-hidden="true" />New {labels[sections[section]].toLowerCase()}</Button>
                : view === "follow-ups" ? <Button className="button button-primary" onClick={() => open("schedule")}><Plus size={18} aria-hidden="true" />Schedule follow-up</Button>
                : view !== "reports" && view !== "notifications" && <Button className="button button-primary" onClick={() => open({ mode: "new" })}><Plus size={18} aria-hidden="true" />New lead</Button>}
            </div>}
          </SpectraHeading>
          {(leadViews.includes(view) || billingViews.includes(view) || salesViews.includes(view)) && <ModuleNavigation view={view} due={dueCount} />}
          {view === "users" ? <UsersPage users={crm.users} open={openUser} />
            : view === "deals" ? <SpectraDeals deals={byKind(crm.records, "deal")} records={crm.records} open={openRecord}
              create={() => openBusiness({ mode: "new", kind: "deal" })}
              move={(deal, status) => saveRecord({ ...deal, status, closed: status === "Won" || status === "Lost" ? today : "" }, "Deal moved to " + status.toLowerCase(), false)} />
            : section ? <ModulePage key={section} section={section} data={crm} leads={leads} today={today} open={openRecord}
            saveTargets={(targets) => setNotice({ saved: updateCRM((data) => ({ ...data, targets })), text: "Monthly targets saved" })} />
            : view === "reports" ? <Reports data={crm} leads={leads} today={today} onSource={onSource} />
            : view === "notifications" ? <Notifications notices={notifications} read={crm.read} open={openNotice} mark={markNotices} />
            : view === "follow-ups" ? (
            <FollowUpQueue leads={leads} today={today} filter={queueFilter} setFilter={setQueueFilter} openLead={openLead} update={update} schedule={() => open("schedule")} />
          ) : view === "pipeline" ? (
            <LeadPipeline leads={leads} openLead={openLead} openStatus={showLeads} move={(id, status) => update(id, (lead) => changeLead(lead, { status }, dateKey()), status === "Converted" ? "Lead marked as converted" : "Lead moved to " + status.toLowerCase())} />
          ) : view === "leads" ? (
            <LeadTable key={listVersion} leads={filteredLeads} filters={filters} updateFilter={updateFilter} reset={() => setFilters(defaultFilters)}
              openLead={openLead} create={() => open({ mode: "new" })} today={today} searchRef={searchRef} />
          ) : view === "overview" ? (
            <SpectraOverview leads={leads} crm={crm} today={today} initial={booting} openLead={openLead} openRecord={openRecord}
              newLead={() => open({ mode: "new" })} newInvoice={() => openBusiness({ mode: "new", kind: "invoice" })} />
          ) : (
            <>
              <Metrics leads={leads} today={today} navigate={(target) => {
                if (target === "followups") showDue();
                else if (target === "analytics") window.location.hash = "analytics";
                else showLeads(target === "active" ? "Active leads" : defaultFilters.status);
              }} />
              <AnalyticsPanels leads={leads} today={today} onSource={onSource} detailed />
            </>
          )}
          <footer className="workspace-footer"><Database size={14} aria-hidden="true" />Demo workspace<span>Changes saved in this browser</span></footer>
          </SpectraPage>
        </div>
      </div>
      {searchOpen && <SpectraSearch entries={searchEntries} close={() => {
        setSearchOpen(false);
        requestAnimationFrame(() => returnFocus.current?.focus());
      }} />}
      {appearance && <Drawer title="Appearance" subtitle="Choose your theme, colour palette, and motion preferences." close={() => setAppearance(false)}>
        <div className="crm-form">
          <Choice label="Theme" field value={theme} options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }]} onChange={(value) => changeTheme(value, [innerWidth / 2, 0])} />
          <Choice label="Colour palette" field value={palette} options={palettes.map((item) => ({ value: item.id, label: item.label }))} onChange={(value) => changePalette(value, [innerWidth / 2, 0])} />
          <Choice label="Motion" field value={motion} options={[{ value: "full", label: "Full motion" }, { value: "reduced", label: "Reduced motion" }]} onChange={(value) => { setMotion(value); persistPreference("motion", value); }} />
          <Button className="button button-outline" onClick={() => { setAppearance(false); replay(); }}><Glyph name="replay" size={17} />Replay intro animation</Button>
        </div>
      </Drawer>}
      {panel && <LeadPanel key={panel.mode + (selectedLead?.id ?? "")} panel={panel} lead={selectedLead} today={today} close={close} save={save} update={update}
        edit={() => { if (selectedLead) setPanel({ mode: "edit", id: selectedLead.id }); }}
        back={() => { if (selectedLead) setPanel({ mode: "detail", id: selectedLead.id }); }}
        changeStatus={(status) => { if (selectedLead) update(selectedLead.id, (lead) => changeLead(lead, { status }, dateKey()), status === "Converted" ? "Lead marked as converted" : "Lead status updated"); }}
        changeOwner={(owner) => { if (selectedLead) update(selectedLead.id, (lead) => changeLead(lead, { owner }, dateKey()), owner === "Unassigned" ? "Lead unassigned" : "Lead assigned"); }}
        client={selectedLead?.status === "Converted" ? () => convertClient(selectedLead) : undefined} />}
      {scheduling && <ScheduleDialog leads={leads} today={today} close={close} schedule={schedule} />}
      {userEditor && (!userEditor.id || selectedUser) && <UserEditor key={userEditor.id ?? "new"} user={selectedUser} save={saveUser} close={close} />}
      {business && (business.mode === "new" || selectedRecord) && <Drawer
        key={business.mode + (business.mode === "new" ? business.kind : business.id)}
        title={business.mode === "new" ? "New " + labels[business.kind].toLowerCase() : business.mode === "edit" ? "Edit " + labels[selectedRecord!.kind].toLowerCase() : selectedRecord!.title}
        subtitle={business.mode === "detail" ? labels[selectedRecord!.kind] + " details" : "Enter the record information and save."} close={close}
        footer={business.mode === "detail" && selectedRecord && <Button className="button button-outline" onClick={() => setBusiness({ mode: "edit", id: selectedRecord.id })}>Edit {labels[selectedRecord.kind].toLowerCase()}</Button>}>
        {business.mode === "detail" && selectedRecord ? <RecordDetail record={selectedRecord} records={crm.records} leads={leads} today={today} actions={{
          save: saveRecord, open: openRecord, openLead: openLinkedLead,
          newQuote: (clientId, dealId) => openBusiness({ mode: "new", kind: "quote", preset: { clientId, dealId, title: selectedRecord.title, notes: selectedRecord.notes } }),
          invoice: (quote) => {
            let invoice: Invoice | undefined;
            const saved = updateCRM((data) => {
              const latest = data.records.find((item) => item.kind === "quote" && item.id === quote.id);
              if (latest?.kind !== "quote") return data;
              invoice = invoiceFromQuote(data, latest, today);
              return invoice ? upsert(data, invoice) : data;
            });
            if (invoice) {
              setNotice({ saved, text: "Invoice ready" });
              openRecord(invoice);
            }
          },
        }} /> : <RecordForm kind={business.mode === "new" ? business.kind : selectedRecord!.kind} record={selectedRecord}
          preset={business.mode === "new" ? business.preset : undefined} records={crm.records} leads={leads} today={today} save={saveRecord}
          cancel={() => { if (business.mode === "edit" && selectedRecord) setBusiness({ mode: "detail", id: selectedRecord.id }); else close(); }} />}
      </Drawer>}
      <div className="toast-region" role="status" aria-live="polite">
        {notice && <div className="toast">{notice.saved ? <CircleCheck size={19} className="positive" aria-hidden="true" /> : <CircleAlert size={19} className="negative" aria-hidden="true" />}
          <span>{notice.saved ? notice.text : notice.text + ". Browser storage is unavailable, so this change may be lost when you close or reload the page."}</span>
          <Button className="button button-icon button-ghost" aria-label="Dismiss notice" onClick={() => setNotice(undefined)}><X size={17} aria-hidden="true" /></Button>
        </div>}
      </div>
    </div>
  );
}
