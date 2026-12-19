"use client";

import { useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarClock, GripVertical, ListChecks } from "lucide-react";
import { LeadTrend } from "./analytics";
import { Avatar, Choice, OwnerLabel, StatusLabel } from "./controls";
import {
  compareFollowUps, formatDate, formatTime, number, percent, statuses, statusTone, type Lead, type Status,
} from "./data";

type OpenLead = (id: string) => void;
type OpenStatus = (status: Status) => void;

export function LeadOverview({ leads, today, openLead, openStatus, showDue }: {
  leads: Lead[];
  today: string;
  openLead: OpenLead;
  openStatus: OpenStatus;
  showDue: () => void;
}) {
  const stages = statuses.map((status) => ({ status, count: leads.filter((lead) => lead.status === status).length }));
  const reminders = leads.flatMap((lead) => lead.followups.map((item) => ({ lead, item })))
    .filter(({ item }) => !item.done).sort((a, b) => compareFollowUps(a.item, b.item));
  const due = reminders.filter(({ item }) => item.date <= today).length;
  const recent = leads.flatMap((lead) => lead.history.map((entry) => ({ lead, entry })))
    .sort((a, b) => b.entry.at.localeCompare(a.entry.at)).slice(0, 5);

  return <>
    <div className="overview-grid">
      <section className="surface overview-pipeline" aria-labelledby="snapshot-title">
        <div className="panel-heading">
          <div><h2 id="snapshot-title">Pipeline snapshot</h2><p>Current status across {number.format(leads.length)} enquiries.</p></div>
          <a className="button button-outline" href="#pipeline">Open pipeline<ArrowUpRight size={15} aria-hidden="true" /></a>
        </div>
        <div className="pipeline-band" aria-hidden="true">
          {stages.filter(({ count }) => count > 0).map(({ status, count }) => (
            <span key={status} className={"tone-" + statusTone[status]} style={{ flexGrow: count }} />
          ))}
        </div>
        <div className="pipeline-summary">
          {stages.map(({ status, count }) => (
            <button type="button" className="pipeline-summary-item" key={status} onClick={() => openStatus(status)}
              aria-label={status + ", " + count + " leads. Open filtered leads"}>
              <StatusLabel status={status} />
              <strong>{number.format(count)}</strong>
              <small>{percent.format(leads.length ? count / leads.length : 0)} of leads</small>
            </button>
          ))}
        </div>
      </section>
      <section className="surface overview-reminders" aria-labelledby="reminders-title">
        <div className="panel-heading">
          <div><h2 id="reminders-title">Next follow-ups</h2><p>{due ? due + " due today or earlier" : "You’re up to date on due reminders"}</p></div>
          <span className="reminders-icon" aria-hidden="true"><CalendarClock size={18} /></span>
        </div>
        {reminders.length ? (
          <ul className="overview-reminder-list">
            {reminders.slice(0, 3).map(({ lead, item }) => (
              <li key={item.id}>
                <button type="button" onClick={() => openLead(lead.id)}>
                  <Avatar name={lead.name} tone="purple" small />
                  <span><strong>{item.subject}</strong><small>{lead.name} · {item.channel}{item.time ? " · " + formatTime(item.time) : ""}</small></span>
                  <span className={"reminder-date " + (item.date < today ? "negative" : "")}>{item.date === today ? "Today" : formatDate(item.date)}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="empty-inline">Scheduled reminders will appear here.</p>}
        <button type="button" className="button button-text overview-queue-link" onClick={showDue}>View follow-up queue <ArrowRight size={15} aria-hidden="true" /></button>
      </section>
    </div>
    <div className="overview-grid overview-lower">
    <section className="surface overview-trend" aria-labelledby="overview-trend-title">
      <div className="panel-heading"><div><h2 id="overview-trend-title">Lead activity</h2><p>New leads and conversions over the last 30 days.</p></div><a className="button button-outline" href="#analytics">Analytics<ArrowUpRight size={15} aria-hidden="true" /></a></div>
      <LeadTrend leads={leads} today={today} days={30} />
    </section>
    <section className="surface overview-activity" aria-labelledby="activity-title">
      <div className="panel-heading"><div><h2 id="activity-title">Recent activity</h2><p>Latest changes across your lead records.</p></div><ListChecks size={19} className="activity-heading-icon" aria-hidden="true" /></div>
      <ul className="overview-activity-list">
        {recent.map(({ lead, entry }) => (
          <li key={entry.id}>
            <button type="button" onClick={() => openLead(lead.id)}>
              <Avatar name={lead.name} tone={statusTone[lead.status]} />
              <strong>{lead.name}</strong>
              <span>{entry.text}</span>
              <time dateTime={entry.at}>{formatDate(entry.at)}</time>
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {recent.length === 0 && <p className="empty-inline">Lead updates will appear here.</p>}
    </section>
    </div>
  </>;
}

const laneSize = 6;
const moveType = "application/x-neoo-lead";

export function LeadPipeline({ leads, openLead, move, openStatus }: {
  leads: Lead[]; openLead: OpenLead; move: (id: string, status: Status) => void; openStatus: OpenStatus;
}) {
  const [dragging, setDragging] = useState<Lead | null>(null);
  const [drop, setDrop] = useState<Status | null>(null);
  return <section className={"pipeline-board" + (dragging ? " is-dragging" : "")} aria-label="Lead pipeline" tabIndex={0}>
    {statuses.map((status) => {
      const lane = leads.filter((lead) => lead.status === status).sort((a, b) => b.created.localeCompare(a.created));
      return <section className={"pipeline-lane tone-" + statusTone[status]} key={status} data-drop={drop === status || undefined}
        onDragOver={(event) => {
          if (!dragging || dragging.status === status || !event.dataTransfer.types.includes(moveType)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = "move";
          setDrop(status);
        }}
        onDragLeave={(event) => {
          if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
          setDrop((current) => current === status ? null : current);
        }}
        onDrop={(event) => {
          event.preventDefault();
          const id = event.dataTransfer.getData(moveType);
          if (dragging?.id === id && dragging.status !== status) move(id, status);
          setDragging(null);
          setDrop(null);
        }}>
        <div className="pipeline-lane-heading"><h2><span className="status-dot" />{status}</h2><span>{number.format(lane.length)}</span></div>
        {lane.slice(0, laneSize).map((lead) => (
          <article className="pipeline-card" key={lead.id} data-dragging={dragging?.id === lead.id || undefined}>
            <div className="pipeline-card-head">
              <button type="button" onClick={() => openLead(lead.id)}>{lead.name}</button>
              <span className="pipeline-grip" title="Drag to change status" draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData(moveType, lead.id);
                  event.dataTransfer.effectAllowed = "move";
                  const card = event.currentTarget.closest("article");
                  if (card) event.dataTransfer.setDragImage(card, 28, 24);
                  setDragging(lead);
                }}
                onDragEnd={() => { setDragging(null); setDrop(null); }}
                aria-hidden="true"><GripVertical size={16} /></span>
            </div>
            {lead.company && <p>{lead.company}</p>}
            <div className="pipeline-card-owner"><OwnerLabel owner={lead.owner} /></div>
            <Choice label={"Move " + lead.name + (lead.company ? " at " + lead.company : "")} value={status} options={statuses.map((option) => ({ value: option, label: option === status ? "Move to stage" : option }))}
              onChange={(next) => { if (next !== status) move(lead.id, next); }} />
          </article>
        ))}
        {lane.length === 0 && <p className="pipeline-empty">No leads in this stage.</p>}
        {lane.length > laneSize && <button type="button" className="button button-text pipeline-all" onClick={() => openStatus(status)}>View all {lane.length}<ArrowRight size={14} aria-hidden="true" /></button>}
      </section>;
    })}
  </section>;
}
