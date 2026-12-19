"use client";

import { useState, type ReactNode, type Ref } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import {
  ArrowDown, ArrowRight, CalendarClock, CalendarDays, Check, ChevronLeft, ChevronRight, CircleCheck, Clock3, Search, UsersRound, X,
} from "lucide-react";
import { Avatar, Choice, OwnerLabel, StatusLabel } from "./controls";
import { completeFollowUp, type LeadUpdate } from "./lead-panel";
import {
  formatDate, formatTime, formatWeekday, number, nextFollowUp, owners, sources, statuses, compareFollowUps,
  type FollowUp, type Lead, type Owner, type Source, type Status,
} from "./data";

export type Filters = { query: string; status: "All statuses" | "Active leads" | Status; source: "All sources" | Source; owner: "All owners" | Owner; sort: "Newest first" | "Oldest first" | "Name A–Z" };
export const defaultFilters: Filters = { query: "", status: "All statuses", source: "All sources", owner: "All owners", sort: "Newest first" };

const avatarTones = ["purple", "blue", "green", "amber", "pink", "slate"];
const pageSize = 8;

function dueLabel(item: FollowUp, today: string) {
  if (item.date === today) return "Today";
  return formatDate(item.date);
}

export function EmptyState({ icon, title, children, action }: { icon: ReactNode; title: string; children: ReactNode; action?: ReactNode }) {
  return <div className="empty-state"><div className="empty-icon">{icon}</div><h3>{title}</h3><p>{children}</p>{action}</div>;
}

export function LeadTable({ leads, filters, updateFilter, reset, openLead, create, today, searchRef }: {
  leads: Lead[];
  filters: Filters;
  updateFilter: <Key extends keyof Filters>(key: Key, value: Filters[Key]) => void;
  reset: () => void;
  openLead: (id: string) => void;
  create: () => void;
  today: string;
  searchRef: Ref<HTMLInputElement>;
}) {
  const [page, setPage] = useState(1);
  const pages = Math.max(1, Math.ceil(leads.length / pageSize));
  const currentPage = Math.min(page, pages);
  const start = (currentPage - 1) * pageSize;
  const filtered = filters.query || filters.status !== defaultFilters.status || filters.source !== defaultFilters.source || filters.owner !== defaultFilters.owner;
  return (
    <section className="surface list-panel" id="lead-list" aria-labelledby="list-title">
      <div className="list-heading"><h2 id="list-title">All leads</h2><span className="count-label">{number.format(leads.length)}</span></div>
      <div className="table-toolbar">
        <div className="search-box">
          <Search size={16} aria-hidden="true" />
          <Input name="lead-search" type="search" aria-label="Search leads" autoComplete="off" placeholder="Search name, company or email…" value={filters.query} ref={searchRef}
            onValueChange={(value) => { setPage(1); updateFilter("query", value); }} />
          {filters.query && <Button className="clear-search button-icon" aria-label="Clear lead search" onClick={() => { setPage(1); updateFilter("query", ""); }}><X size={15} aria-hidden="true" /></Button>}
        </div>
        <div className="table-filters">
          <Choice label="Filter by status" value={filters.status} options={["All statuses", "Active leads", ...statuses]} onChange={(value) => { setPage(1); updateFilter("status", value); }} />
          <Choice label="Filter by source" value={filters.source} options={["All sources", ...sources]} onChange={(value) => { setPage(1); updateFilter("source", value); }} />
          <Choice label="Filter by owner" value={filters.owner} options={["All owners", ...owners]} onChange={(value) => { setPage(1); updateFilter("owner", value); }} />
        </div>
        <Choice label="Sort leads" value={filters.sort} options={["Newest first", "Oldest first", "Name A–Z"]} onChange={(value) => { setPage(1); updateFilter("sort", value); }} icon={<ArrowDown size={14} aria-hidden="true" />} className="sort-button" />
      </div>
      {leads.length ? (
        <>
          <div className="table-frame">
            <table className="lead-table">
              <caption className="sr-only">Lead directory</caption>
              <thead><tr><th scope="col">Lead</th><th scope="col">Status</th><th scope="col" className="col-source">Source</th><th scope="col" className="col-owner">Owner</th><th scope="col" className="col-followup">Next follow-up</th><th scope="col" className="col-created">Added</th><th scope="col"><span className="sr-only">Open</span></th></tr></thead>
              <tbody>
                {leads.slice(start, start + pageSize).map((lead) => {
                  const followup = nextFollowUp(lead);
                  const tone = avatarTones[lead.name.charCodeAt(0) % avatarTones.length];
                  return (
                    <tr key={lead.id}>
                      <td><Button className="lead-name" onClick={() => openLead(lead.id)}><Avatar name={lead.name} tone={tone} /><span><strong>{lead.name}</strong><span>{lead.company || lead.email || "Independent contact"}</span></span></Button></td>
                      <td><StatusLabel status={lead.status} /></td>
                      <td className="col-source">{lead.source}</td>
                      <td className="col-owner"><OwnerLabel owner={lead.owner} /></td>
                      <td className="col-followup">{followup ? <span className={"due-date " + (followup.date < today ? "negative" : followup.date === today ? "current-due" : "")}><CalendarDays size={14} aria-hidden="true" />{followup.date < today && <span className="sr-only">Overdue, </span>}{dueLabel(followup, today)}</span> : <span className="muted">—</span>}</td>
                      <td className="col-created">{formatDate(lead.created)}</td>
                      <td><Button className="button button-ghost button-icon row-open" aria-label={"Open details for " + lead.name} onClick={() => openLead(lead.id)}><ArrowRight size={16} aria-hidden="true" /></Button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="pagination">
            <span aria-live="polite">Showing {start + 1}–{Math.min(start + pageSize, leads.length)} of {leads.length} leads</span>
            <div className="pagination-actions">
              <Button className="button button-outline button-icon" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} aria-label="Previous page"><ChevronLeft size={16} aria-hidden="true" /></Button>
              <span>{currentPage} / {pages}</span>
              <Button className="button button-outline button-icon" disabled={currentPage >= pages} onClick={() => setPage(currentPage + 1)} aria-label="Next page"><ChevronRight size={16} aria-hidden="true" /></Button>
            </div>
          </div>
        </>
      ) : (
        <EmptyState icon={<UsersRound size={23} aria-hidden="true" />} title={filtered ? "No matching leads" : "No leads yet"}
          action={<Button className="button button-outline" onClick={() => { if (filtered) { setPage(1); reset(); } else create(); }}>{filtered ? "Clear filters" : "Create a lead"}</Button>}>
          {filtered ? "Try a different search or clear your filters." : "Capture your first enquiry to start building the pipeline."}
        </EmptyState>
      )}
    </section>
  );
}

type QueueFilter = "All open" | "Due now" | "Upcoming" | "Completed";

export function FollowUpQueue({ leads, today, filter, setFilter, openLead, update, schedule }: {
  leads: Lead[];
  today: string;
  filter: QueueFilter;
  setFilter: (filter: QueueFilter) => void;
  openLead: (id: string) => void;
  update: LeadUpdate;
  schedule: () => void;
}) {
  const items = leads.flatMap((lead) => lead.followups.map((item) => ({ lead, item }))).sort((a, b) => compareFollowUps(a.item, b.item));
  const groups = [
    { name: "Overdue", key: "overdue", notes: "Past their due date", icon: Clock3, tone: "pink", entries: items.filter(({ item }) => !item.done && item.date < today) },
    { name: "Today", key: "today", notes: formatDate(today, true), icon: CalendarClock, tone: "amber", entries: items.filter(({ item }) => !item.done && item.date === today) },
    { name: "Upcoming", key: "upcoming", notes: "Scheduled after today", icon: CalendarDays, tone: "blue", entries: items.filter(({ item }) => !item.done && item.date > today) },
    { name: "Completed", key: "completed", notes: "Follow-ups marked complete", icon: CircleCheck, tone: "green", entries: items.filter(({ item }) => item.done).reverse() },
  ] as const;
  const visible = groups.filter((group) =>
    filter === "Completed" ? group.key === "completed" :
      filter === "Upcoming" ? group.key === "upcoming" :
        filter === "Due now" ? group.key === "overdue" || group.key === "today" : group.key !== "completed");
  return (
    <><section aria-label="Follow-up summary" className="metrics queue-metrics">
      {groups.map(({ name, icon: Icon, tone, entries, notes, key }) => <Button className="metric surface" key={key}
        onClick={() => setFilter(key === "completed" ? "Completed" : key === "upcoming" ? "Upcoming" : "Due now")}>
        <span className="metric-top"><span>{name}</span><span className={"metric-icon tone-" + tone}><Icon size={17} aria-hidden="true" /></span></span>
        <strong>{entries.length}</strong><span className="metric-context">{notes}</span>
      </Button>)}
    </section>
    <section className="surface followup-queue" aria-labelledby="queue-title">
      <div className="panel-heading"><div><h2 id="queue-title">Follow-up queue</h2><p>Work through reminders by due date.</p></div>
        <Choice label="Filter follow-ups" value={filter} options={["All open", "Due now", "Upcoming", "Completed"]} onChange={setFilter} />
      </div>
      {visible.some((group) => group.entries.length > 0) ? visible.filter((group) => group.entries.length).map((group) => (
        <section key={group.key} className="queue-group">
          <div className="queue-heading"><h3>{group.name}</h3><span className={"status tone-" + group.tone}>{group.entries.length}</span></div>
          <ul>
            {group.entries.map(({ lead, item }) => (
              <li key={item.id} className="queue-row">
                <span className={"queue-date tone-" + group.tone} aria-label={formatDate(item.date, true)}><span>{formatWeekday(item.date)}</span><strong>{Number(item.date.slice(-2))}</strong></span>
                <div className="queue-item-info"><Button className="queue-subject" onClick={() => openLead(lead.id)}>{item.subject}</Button><span>{lead.name}{lead.company && " · " + lead.company}</span></div>
                <span className="queue-channel">{item.channel}{item.time && " · " + formatTime(item.time)}</span>
                <span className="queue-owner"><OwnerLabel owner={lead.owner} /></span>
                <Button className="button button-outline queue-action" onClick={() => completeFollowUp(lead, item, update, !item.done)} aria-label={(item.done ? "Reopen " : "Complete ") + item.subject + " for " + lead.name}>
                  {!item.done && <Check size={15} aria-hidden="true" />}{item.done ? "Reopen" : "Complete"}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )) : (
        <EmptyState icon={<CalendarClock size={24} aria-hidden="true" />} title={filter === "Completed" ? "No completed follow-ups" : "You’re caught up"}
          action={filter !== "Completed" && <Button className="button button-outline" onClick={schedule}>Schedule a follow-up</Button>}>
          {filter === "Completed" ? "Completed follow-ups will appear here." : "There are no follow-ups in this view."}
        </EmptyState>
      )}
    </section></>
  );
}
