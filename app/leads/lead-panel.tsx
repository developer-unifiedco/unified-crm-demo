"use client";

import { useEffect, useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import {
  ArrowLeft, ArrowUpRight, CalendarClock, Check, CircleCheck, FilePenLine, History, Mail, MessageSquare, Phone,
  Plus, UserRound, UserRoundPlus, X,
} from "lucide-react";
import { Avatar, Choice, StatusLabel } from "./controls";
import {
  activity, channels, compareFollowUps, formatDate, formatTime, offsetDate, owners, sources, statuses,
  type Channel, type FollowUp, type Lead, type LeadFields,
} from "./data";

export type LeadUpdate = (id: string, change: (lead: Lead) => Lead, message: string) => void;
export type PanelState = { mode: "new" } | { mode: "detail" | "edit"; id: string };

const defaults: LeadFields = { name: "", company: "", email: "", phone: "", source: "Website", status: "New", owner: "Unassigned", requirement: "" };

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

function LeadForm({ lead, close, save, dirty }: {
  lead?: Lead;
  close: () => void;
  save: (fields: LeadFields) => void;
  dirty: () => void;
}) {
  const [source, setSource] = useState(lead?.source ?? defaults.source);
  const [owner, setOwner] = useState(lead?.owner ?? defaults.owner);
  const [status, setStatus] = useState(lead?.status ?? defaults.status);
  const [error, setError] = useState("");
  const id = useId();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) ?? "").trim();
    const name = read("name");
    if (!name) {
      setError("Enter the contact’s name.");
      event.currentTarget.querySelector<HTMLInputElement>("[name=name]")?.focus();
      return;
    }
    save({ name, company: read("company"), email: read("email"), phone: read("phone"), requirement: read("requirement"), source, owner, status });
  }

  return (
    <form className="panel-form" onSubmit={submit} onChange={dirty}>
      <div className="drawer-scroll">
        <div className="form-section">
          <h3>Contact information</h3>
          <Field label="Full name (required)">
            <Input name="name" defaultValue={lead?.name} autoComplete="name" placeholder="e.g. Meera Iyer…" required maxLength={100}
              aria-invalid={Boolean(error)} aria-describedby={error ? id : undefined} onInput={() => setError("")} />
            {error && <span className="form-error" id={id} role="alert">{error}</span>}
          </Field>
          <Field label="Company"><Input name="company" defaultValue={lead?.company} autoComplete="organization" placeholder="e.g. Nova Brands…" maxLength={100} /></Field>
          <div className="field-grid">
            <Field label="Email"><Input name="email" type="email" defaultValue={lead?.email} autoComplete="email" spellCheck={false} placeholder="name@example.com…" maxLength={150} /></Field>
            <Field label="Phone"><Input name="phone" type="tel" defaultValue={lead?.phone} autoComplete="tel" placeholder="e.g. +91…" maxLength={35} /></Field>
          </div>
        </div>
        <div className="form-section">
          <h3>Lead information</h3>
          <div className="field-grid">
            <Choice label="Lead source" field options={sources} value={source} onChange={(value) => { setSource(value); dirty(); }} />
            <Choice label="Assigned to" field options={owners} value={owner} onChange={(value) => { setOwner(value); dirty(); }} />
          </div>
          <Choice label="Lead status" field options={statuses} value={status} onChange={(value) => { setStatus(value); dirty(); }} />
          <Field label="Requirements"><Textarea name="requirement" defaultValue={lead?.requirement} rows={3} maxLength={1800} placeholder="What is the lead looking for?" /></Field>
        </div>
      </div>
      <div className="drawer-footer">
        <Button className="button button-outline" onClick={close}>Cancel</Button>
        <Button className="button button-primary" type="submit">{lead ? "Save changes" : "Create lead"}</Button>
      </div>
    </form>
  );
}

export function FollowUpForm({ today, item, save, close, dirty }: {
  today: string; item?: FollowUp; save: (followup: FollowUp) => void; close: () => void; dirty: () => void;
}) {
  const [channel, setChannel] = useState<Channel>(item?.channel ?? "Call");
  const [error, setError] = useState(false);
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const subject = String(form.get("subject") ?? "").trim();
    if (!subject) {
      setError(true);
      event.currentTarget.querySelector<HTMLInputElement>("[name=subject]")?.focus();
      return;
    }
    save({ id: item?.id ?? crypto.randomUUID(), done: item?.done ?? false, channel, subject, date: String(form.get("date")), time: String(form.get("time") ?? "") });
  }
  return (
    <form className="inline-form" onSubmit={submit} onChange={dirty}>
      <Field label="Follow-up subject">
        <Input name="subject" required maxLength={140} defaultValue={item?.subject} placeholder="e.g. Confirm the production brief…" aria-invalid={error} onInput={() => setError(false)} />
        {error && <span className="form-error" role="alert">Enter a follow-up subject.</span>}
      </Field>
      <div className="field-grid">
        <Field label="Due date"><Input name="date" type="date" required defaultValue={item?.date ?? offsetDate(today, 1)} /></Field>
        <Field label="Time (optional)"><Input name="time" type="time" defaultValue={item?.time} /></Field>
      </div>
      <Choice label="Channel" field options={channels} value={channel} onChange={(value) => { setChannel(value); dirty(); }} />
      <div className="inline-actions"><Button className="button button-outline" onClick={close}>Cancel</Button><Button className="button button-primary" type="submit">{item ? "Save follow-up" : "Schedule follow-up"}</Button></div>
    </form>
  );
}

const activityIcons = { created: UserRoundPlus, status: CircleCheck, owner: UserRound, note: MessageSquare, followup: CalendarClock, edit: FilePenLine };

function LeadDetail({ lead, today, update, edit, changeStatus, changeOwner, setDirty, client }: {
  lead: Lead;
  today: string;
  update: LeadUpdate;
  edit: () => void;
  changeStatus: (status: Lead["status"]) => void;
  changeOwner: (owner: Lead["owner"]) => void;
  setDirty: (value: boolean) => void;
  client?: () => void;
}) {
  const [editingFollowup, setEditingFollowup] = useState<"new" | FollowUp | null>(null);
  const [note, setNote] = useState("");
  const [noteError, setNoteError] = useState(false);
  const pending = lead.followups.filter((followup) => !followup.done).sort(compareFollowUps);
  const completed = lead.followups.filter((followup) => followup.done).sort((a, b) => compareFollowUps(b, a));
  const followups = [...pending, ...completed];

  function addNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) {
      setNoteError(true);
      return;
    }
    const entry = activity("note", note.trim());
    update(lead.id, (value) => ({ ...value, history: [entry, ...value.history] }), "Note added");
    setNote("");
    setNoteError(false);
    setDirty(false);
  }

  function saveFollowUp(item: FollowUp) {
    const existed = editingFollowup !== "new";
    const entry = activity("followup", (existed ? "Rescheduled “" : "Scheduled “") + item.subject + "” for " + formatDate(item.date) + ".");
    update(lead.id, (value) => ({
      ...value,
      followups: existed ? value.followups.map((followup) => followup.id === item.id ? item : followup) : [...value.followups, item],
      history: [entry, ...value.history],
    }), existed ? "Follow-up updated" : "Follow-up scheduled");
    setEditingFollowup(null);
    setDirty(Boolean(note.trim()));
  }

  return (
    <>
      <div className="drawer-scroll detail-scroll">
        <div className="lead-identity">
          <Avatar name={lead.name} tone="blue" />
          <div><strong>{lead.name}</strong><span>{lead.company || "Independent contact"}</span></div>
          <StatusLabel status={lead.status} />
        </div>
        <div className="detail-contact">
          {lead.email && <a href={"mailto:" + lead.email}><Mail size={15} aria-hidden="true" />{lead.email}</a>}
          {lead.phone && <a href={"tel:" + lead.phone.replace(/[^\d+]/g, "")}><Phone size={15} aria-hidden="true" />{lead.phone}</a>}
        </div>
        <div className="form-section detail-section">
          <div className="field-grid">
            <Choice label="Lead status" field options={statuses} value={lead.status} onChange={changeStatus} />
            <Choice label="Assigned to" field options={owners} value={lead.owner} onChange={changeOwner} />
          </div>
          <dl className="detail-meta">
            <div><dt>Source</dt><dd>{lead.source}</dd></div>
            <div><dt>Captured</dt><dd>{formatDate(lead.created, true)}</dd></div>
            {lead.converted && <div><dt>Converted</dt><dd>{formatDate(lead.converted, true)}</dd></div>}
          </dl>
          {lead.requirement && <div className="requirement"><h3>Requirements</h3><p>{lead.requirement}</p></div>}
        </div>
        <section className="detail-section">
          <div className="detail-heading"><h3><CalendarClock size={17} aria-hidden="true" />Follow-ups</h3>
            {!editingFollowup && <Button className="button button-text" onClick={() => setEditingFollowup("new")}><Plus size={15} aria-hidden="true" />Schedule</Button>}
          </div>
          {editingFollowup && <FollowUpForm key={editingFollowup === "new" ? "new" : editingFollowup.id} today={today} item={editingFollowup === "new" ? undefined : editingFollowup}
            dirty={() => setDirty(true)} save={saveFollowUp} close={() => { setEditingFollowup(null); setDirty(Boolean(note.trim())); }} />}
          {followups.length === 0 && !editingFollowup && <p className="empty-inline">No follow-ups scheduled.</p>}
          {followups.map((item) => (
            <div className="detail-followup" key={item.id}>
              <div><strong>{item.subject}</strong><p className={!item.done && item.date < today ? "negative" : ""}>
                {item.channel} · {formatDate(item.date)}{item.time && " · " + formatTime(item.time)}{item.done && " · Completed"}
              </p></div>
              {!item.done && <div className="inline-actions">
                <Button className="button button-icon button-outline" aria-label={"Reschedule " + item.subject} onClick={() => setEditingFollowup(item)}><FilePenLine size={15} aria-hidden="true" /></Button>
                <Button className="button button-icon button-outline" aria-label={"Complete " + item.subject} onClick={() => completeFollowUp(lead, item, update)}><Check size={16} aria-hidden="true" /></Button>
              </div>}
            </div>
          ))}
        </section>
        <section className="detail-section activity-section">
          <div className="detail-heading"><h3><History size={17} aria-hidden="true" />Activity history</h3></div>
          <form onSubmit={addNote} className="note-form">
            <Textarea aria-label="Activity note" name="note" value={note} rows={2} maxLength={1200} placeholder="Add a note about this lead…" aria-invalid={noteError} required
              onValueChange={(value) => { setNote(value); setNoteError(false); setDirty(Boolean(value.trim()) || Boolean(editingFollowup)); }} />
            {noteError && <p className="form-error" role="alert">Enter a note before saving.</p>}
            <Button className="button button-outline" type="submit">Add note</Button>
          </form>
          <ol className="timeline">
            {lead.history.map((entry) => {
              const Icon = activityIcons[entry.kind];
              return <li key={entry.id}><span className={"timeline-icon tone-" + (entry.kind === "status" ? "green" : "blue")}><Icon size={14} aria-hidden="true" /></span>
                <div><p>{entry.text}</p><time dateTime={entry.at}>{formatDate(entry.at, true)}</time></div></li>;
            })}
          </ol>
        </section>
      </div>
      <div className="drawer-footer">
        <Button className="button button-outline" onClick={edit}><FilePenLine size={15} aria-hidden="true" />Edit lead</Button>
        {lead.status !== "Converted" && <Button className="button button-primary" onClick={() => changeStatus("Converted")}>Mark converted<ArrowUpRight size={16} aria-hidden="true" /></Button>}
        {client && <Button className="button button-primary" onClick={client}>Open client record<ArrowUpRight size={16} aria-hidden="true" /></Button>}
      </div>
    </>
  );
}

export function completeFollowUp(lead: Lead, item: FollowUp, update: LeadUpdate, done = true) {
  const entry = activity("followup", (done ? "Completed “" : "Reopened “") + item.subject + "”.");
  update(lead.id, (value) => ({
    ...value, followups: value.followups.map((followup) => followup.id === item.id ? { ...followup, done } : followup), history: [entry, ...value.history],
  }), done ? "Follow-up completed" : "Follow-up reopened");
}

export function LeadPanel({ panel, lead, today, close, edit, back, save, update, changeStatus, changeOwner, client }: {
  panel: PanelState;
  lead?: Lead;
  today: string;
  close: () => void;
  edit: () => void;
  back: () => void;
  save: (fields: LeadFields) => void;
  update: LeadUpdate;
  changeStatus: (status: Lead["status"]) => void;
  changeOwner: (owner: Lead["owner"]) => void;
  client?: () => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [confirm, setConfirm] = useState<(() => void) | null>(null);
  const isNew = panel.mode === "new";
  const isDetail = panel.mode === "detail";
  const title = isNew ? "New lead" : isDetail ? "Lead details" : "Edit lead";

  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function leave(action: () => void) {
    if (dirty) setConfirm(() => action);
    else action();
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open) leave(close); }} closeOnOutsidePress={false}>
      <DialogBackdrop className="drawer-backdrop" />
      <DialogContent className="lead-drawer" initialFocus="content">
        <div className="drawer-header">
          {panel.mode === "edit" && <Button className="button button-icon button-outline" onClick={() => leave(back)} aria-label="Back to lead details"><ArrowLeft size={18} aria-hidden="true" /></Button>}
          <div><DialogTitle>{title}</DialogTitle><DialogDescription>{isNew ? "Capture an enquiry and assign an owner." : isDetail ? "Manage the contact, follow-ups and activity." : lead?.name}</DialogDescription></div>
          <DialogClose className="button button-icon button-ghost" aria-label="Close lead panel"><X size={20} aria-hidden="true" /></DialogClose>
        </div>
        {confirm && <div className="discard-banner" role="alert"><span>Discard unsaved changes?</span><Button className="button button-outline" onClick={() => setConfirm(null)}>Keep editing</Button><Button className="button button-danger" onClick={confirm}>Discard</Button></div>}
        {isDetail && lead ? <LeadDetail lead={lead} today={today} update={update} edit={() => leave(edit)} changeStatus={changeStatus} changeOwner={changeOwner} setDirty={setDirty} client={client ? () => leave(client) : undefined} />
          : <LeadForm lead={lead} save={save} close={() => leave(isNew ? close : back)} dirty={() => setDirty(true)} />}
      </DialogContent>
    </Dialog>
  );
}
