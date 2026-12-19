"use client";

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxLabel, ComboboxList, ComboboxTrigger } from "@ui-sdk/react/combobox";
import { ArrowRight, ChevronDown, Plus, Search, X } from "lucide-react";
import { Choice } from "../leads/controls";
import { formatDate, number, offsetDate, owners, type Lead } from "../leads/data";
import { byKind, channels, labels, money, nextNumber, recordStatuses, roundMoney, tone, type CRMRecord, type Kind, type Line } from "./model";

export function Badge({ status }: { status: string }) {
  return <span className={"status tone-" + tone(status)}><i className="status-dot" />{status}</span>;
}

export type Option = { value: string; label: string };
export const leadOptions = (leads: Lead[]) => leads.map((lead) => ({ value: lead.id, label: lead.name + (lead.company ? " · " + lead.company : "") }));
export const recordOptions = (records: CRMRecord[]) => records.map((record) => ({
  value: record.id, label: "number" in record ? record.number + " · " + record.title : record.title,
}));

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}</label>;
}

export function RecordPicker({ label, items, value, onChange, optional = false }: {
  label: string; items: Option[]; value: string; onChange: (value: string) => void; optional?: boolean;
}) {
  return <Combobox items={items} emptyItems={items.slice(0, 12)} value={value || null} onValueChange={(choice) => onChange(choice ?? "")}>
    <div className="field">
      <ComboboxLabel>{label}</ComboboxLabel>
      <div className="search-box combo-trigger">
        <Search size={15} aria-hidden="true" /><ComboboxInput autoComplete="off" placeholder="Search records…" />
        {value && optional && <Button className="button button-icon button-ghost" aria-label={"Clear " + label.toLowerCase()} onClick={() => onChange("")}><X size={15} aria-hidden="true" /></Button>}
        <ComboboxTrigger className="button button-icon button-ghost" aria-label={"Show " + label.toLowerCase() + " options"}><ChevronDown size={15} aria-hidden="true" /></ComboboxTrigger>
      </div>
    </div>
    <ComboboxContent className="select-content">
      <ComboboxEmpty className="empty-inline">No matching records.</ComboboxEmpty>
      <ComboboxList>{(state) => (state.items as Option[]).map((item, index) => (
        <ComboboxItem className="select-item" key={item.value} label={item.label} value={item.value} index={index}>{item.label}</ComboboxItem>
      ))}</ComboboxList>
    </ComboboxContent>
  </Combobox>;
}

export function Drawer({ title, subtitle, close, children, footer }: {
  title: string; subtitle: string; close: () => void; children: ReactNode; footer?: ReactNode;
}) {
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }} closeOnOutsidePress={false}>
    <DialogBackdrop className="drawer-backdrop" />
    <DialogContent className="lead-drawer crm-drawer" initialFocus="content">
      <div className="drawer-header"><div><DialogTitle>{title}</DialogTitle><DialogDescription>{subtitle}</DialogDescription></div>
        <DialogClose className="button button-icon button-ghost" aria-label="Close record"><X size={19} aria-hidden="true" /></DialogClose></div>
      <div className="drawer-scroll crm-drawer-scroll">{children}</div>
      {footer && <div className="drawer-footer">{footer}</div>}
    </DialogContent>
  </Dialog>;
}

export function Stats({ label, items }: { label: string; items: { label: string; value: string; context: string }[] }) {
  return <section className="crm-stats" aria-label={label}>
    {items.map((item, index) => <article className={"surface crm-stat crm-stat-" + index} key={item.label}>
      <span>{item.label}</span><strong>{item.value}</strong><small>{item.context}</small>
    </article>)}
  </section>;
}

export function Panel({ title, caption, children, action }: { title: string; caption?: string; children: ReactNode; action?: ReactNode }) {
  return <section className="surface crm-panel">
    <div className="panel-heading"><div><h2>{title}</h2>{caption && <p>{caption}</p>}</div>{action}</div>
    {children}
  </section>;
}

export function RecordTable<T extends { id: string; title: string }>({ title, rows, columns, open, search, status, statuses = [] }: {
  title: string; rows: T[]; columns: { title: string; render: (item: T) => ReactNode }[];
  open: (id: string) => void; search: (item: T) => string; status?: (item: T) => string;
  statuses?: readonly string[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All statuses");
  const [page, setPage] = useState(1);
  const searchText = query.trim().toLocaleLowerCase();
  const filtered = rows.filter((item) => (!searchText || search(item).toLocaleLowerCase().includes(searchText)) && (filter === "All statuses" || status?.(item) === filter));
  const size = 10;
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const current = Math.min(pages, page);
  const shown = filtered.slice((current - 1) * size, current * size);
  return <Panel title={title} caption={number.format(filtered.length) + " records"}>
    <div className="record-toolbar">
      <div className="search-box"><Search size={16} aria-hidden="true" /><Input name="record-search" type="search" aria-label={"Search " + title.toLowerCase()} autoComplete="off" value={query} placeholder="Search records…" onValueChange={(text) => { setQuery(text); setPage(1); }} /></div>
      {status && <Choice label="Filter by status" options={["All statuses", ...statuses]} value={filter} onChange={(value) => { setFilter(value); setPage(1); }} />}
    </div>
    {shown.length ? <>
      <div className="record-table-frame" tabIndex={0} role="region" aria-label={title + " table"}>
        <table className="record-table">
          <thead><tr>{columns.map((column) => <th key={column.title} scope="col">{column.title}</th>)}<th scope="col"><span className="sr-only">Open</span></th></tr></thead>
          <tbody>{shown.map((record) => <tr key={record.id}>
            {columns.map((column, index) => <td key={column.title}>{index === 0 ? <Button className="record-open" onClick={() => open(record.id)}>{column.render(record)}</Button> : column.render(record)}</td>)}
            <td><Button className="button button-icon button-ghost" aria-label={"Open " + record.title} onClick={() => open(record.id)}><ArrowRight size={16} aria-hidden="true" /></Button></td>
          </tr>)}</tbody>
        </table>
      </div>
      {pages > 1 && <div className="pagination"><span aria-live="polite">Page {current} of {pages}</span><div className="pagination-actions">
        <Button className="button button-outline" disabled={current === 1} onClick={() => setPage(current - 1)}>Previous</Button>
        <Button className="button button-outline" disabled={current === pages} onClick={() => setPage(current + 1)}>Next</Button>
      </div></div>}
    </> : <div className="empty-state"><h3>{rows.length ? "No matching records" : "No records yet"}</h3><p>{rows.length ? "Change the search or status filter." : "Use the create button to add the first record."}</p></div>}
  </Panel>;
}

export function DateText({ date, today }: { date: string; today?: string }) {
  return date ? <time dateTime={date} className={today && date < today ? "negative" : undefined}>{formatDate(date)}</time> : <span className="muted">—</span>;
}

type FieldSpec = {
  key: string; label: string; type?: "text" | "textarea" | "email" | "tel" | "date" | "number" | "owner" | "source" | "lead" | "client" | "deal"; required?: boolean;
};
const fields: Record<Kind, FieldSpec[]> = {
  deal: [{ key: "clientId", label: "Client", type: "client" }, { key: "leadId", label: "Lead", type: "lead" }, { key: "owner", label: "Sales owner", type: "owner" }, { key: "value", label: "Expected value (AED)", type: "number" }, { key: "due", label: "Expected close", type: "date" }, { key: "followup", label: "Next follow-up", type: "date" }, { key: "notes", label: "Requirements and next steps", type: "textarea" }],
  campaign: [{ key: "source", label: "Lead source", type: "source" }, { key: "owner", label: "Campaign owner", type: "owner" }, { key: "date", label: "Start date", type: "date" }, { key: "due", label: "End date", type: "date" }, { key: "budget", label: "Budget (AED)", type: "number" }, { key: "spend", label: "Actual spend (AED)", type: "number" }, { key: "notes", label: "Campaign plan", type: "textarea" }],
  client: [{ key: "contact", label: "Primary contact" }, { key: "email", label: "Email", type: "email" }, { key: "phone", label: "Phone", type: "tel" }, { key: "owner", label: "Account owner", type: "owner" }, { key: "leadId", label: "Originating lead", type: "lead" }, { key: "followup", label: "Next follow-up", type: "date" }, { key: "notes", label: "Requirements and onboarding", type: "textarea" }],
  project: [{ key: "clientId", label: "Client", type: "client", required: true }, { key: "owner", label: "Project owner", type: "owner" }, { key: "date", label: "Start date", type: "date" }, { key: "due", label: "Deadline", type: "date", required: true }, { key: "notes", label: "Project brief", type: "textarea" }],
  quote: [{ key: "clientId", label: "Client", type: "client", required: true }, { key: "dealId", label: "Related deal", type: "deal" }, { key: "date", label: "Quotation date", type: "date", required: true }, { key: "due", label: "Valid until", type: "date", required: true }, { key: "notes", label: "Terms and notes", type: "textarea" }],
  invoice: [{ key: "clientId", label: "Client", type: "client", required: true }, { key: "date", label: "Invoice date", type: "date", required: true }, { key: "due", label: "Payment due", type: "date", required: true }, { key: "notes", label: "Payment instructions", type: "textarea" }],
};

export function RecordForm({ kind, records, leads, today, record, preset, save, cancel }: {
  kind: Kind; records: CRMRecord[]; leads: Lead[]; today: string; record?: CRMRecord; preset?: Record<string, string>;
  save: (record: CRMRecord) => void; cancel: () => void;
}) {
  const formId = useId();
  const itemPrefix = useId();
  const recordFields = record as unknown as Record<string, string | number> | undefined;
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = { title: record?.title ?? "", status: record?.status ?? recordStatuses[kind][0] };
    for (const item of fields[kind]) {
      initial[item.key] = String(recordFields?.[item.key] ?? (item.type === "owner" ? "Unassigned" : item.type === "source" ? channels[0] : item.key === "date" ? today : item.required && item.key === "due" ? offsetDate(today, 15) : ""));
    }
    return { ...initial, ...preset };
  });
  const [lines, setLines] = useState<Line[]>(() => {
    if (record?.kind === "invoice" || record?.kind === "quote") return record.lines;
    return [{ id: itemPrefix + "-1", description: "", quantity: 1, price: 0 }];
  });
  const [error, setError] = useState("");
  const billing = kind === "quote" || kind === "invoice";
  const locked = record?.kind === "invoice" && record.payments.length > 0;

  function set(key: string, value: string) {
    setValues((current) => ({ ...current, [key]: value }));
    setError("");
  }
  function setLine(id: string, change: Partial<Line>) {
    setLines((current) => current.map((line) => line.id === id ? { ...line, ...change } : line));
    setError("");
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const read = (key: string) => values[key]?.trim() ?? "";
    const title = read("title");
    const date = read("date");
    const due = read("due");
    const clientId = read("clientId");
    const leadId = read("leadId");
    const owner = read("owner");
    const notes = read("notes");
    const status = read("status");
    const followup = read("followup");
    const numeric = (key: string) => roundMoney(Number(read(key)) || 0);
    if (!title) return setError("Enter a name before saving.");
    if (fields[kind].some((spec) => spec.required && !read(spec.key))) return setError("Fill in all required fields.");
    if (date && due && due < date) return setError("The end or due date must be on or after the start date.");
    const validLines = lines.map((line) => ({ ...line, description: line.description.trim(), price: roundMoney(line.price) }));
    if (billing && (!validLines.length || validLines.some((line) => !line.description || !line.quantity || !line.price))) return setError("Enter a description, quantity, and unit price for every item.");
    const base = { id: record?.id ?? crypto.randomUUID(), title, notes, status, created: record?.created ?? today };
    switch (kind) {
      case "deal": save({ ...base, kind, clientId, leadId, owner, value: numeric("value"), due, followup, closed: ["Won", "Lost"].includes(status) ? record?.kind === "deal" && record.status === status ? record.closed || today : today : "" }); break;
      case "campaign": save({ ...base, kind, source: read("source"), owner, date, due, budget: numeric("budget"), spend: numeric("spend"), leadIds: record?.kind === "campaign" ? record.leadIds : [] }); break;
      case "client": save({ ...base, kind, leadId, contact: read("contact"), email: read("email"), phone: read("phone"), owner, followup, log: record?.kind === "client" ? record.log : [] }); break;
      case "project": save({ ...base, kind, clientId, owner, date, due, tasks: record?.kind === "project" ? record.tasks : [] }); break;
      case "quote": save({ ...base, kind, clientId, dealId: read("dealId"), date, due, lines: validLines, number: record?.kind === "quote" ? record.number : nextNumber(records, kind), updated: record?.kind === "quote" && record.status === status ? record.updated : today }); break;
      case "invoice": save({ ...base, kind, clientId, date, due, lines: validLines, number: record?.kind === "invoice" ? record.number : nextNumber(records, kind), quoteId: record?.kind === "invoice" ? record.quoteId : "", payments: record?.kind === "invoice" ? record.payments : [] }); break;
    }
  }

  return <>
    <form className="crm-form" id={formId} onSubmit={submit}>
      <Field label={labels[kind] + " name (required)"}><Input name="title" value={values.title} maxLength={140} required onValueChange={(value) => set("title", value)} /></Field>
      {!locked && <Choice field label="Status" options={recordStatuses[kind]} value={values.status} onChange={(value) => set("status", value)} />}
      <div className="crm-form-grid">
        {fields[kind].map((item) => {
          const { key, label, type, required } = item;
          if (type === "owner" || type === "source") return <Choice key={key} field label={label} options={type === "owner" ? owners : channels} value={values[key]} onChange={(value) => set(key, value)} />;
          if (type === "client" || type === "lead" || type === "deal") {
            const items = type === "lead" ? leadOptions(leads) : recordOptions(byKind(records, type));
            if (locked && type === "client") return <Field key={key} label={label}><Input readOnly value={items.find((option) => option.value === values[key])?.label ?? ""} /></Field>;
            return <div key={key} className="crm-wide-field"><RecordPicker label={label + (required ? " (required)" : "")} items={items} value={values[key]} onChange={(value) => set(key, value)} optional={!required} /></div>;
          }
          if (type === "textarea") return <div key={key} className="crm-wide-field"><Field label={label}><Textarea name={key} value={values[key]} rows={3} maxLength={2400} onValueChange={(value) => set(key, value)} /></Field></div>;
          return <Field key={key} label={label + (required ? " (required)" : "")}><Input name={key} type={type ?? "text"} value={values[key]}
            required={required} maxLength={180} min={type === "number" ? 0 : undefined} max={type === "number" ? 99999999 : undefined} step={type === "number" ? ".01" : undefined}
            onValueChange={(value) => set(key, value)} /></Field>;
        })}
      </div>
      {billing && <section className="crm-line-editor">
        <div className="detail-heading"><h3>Line items</h3>{!locked && <Button className="button button-text" onClick={() => setLines((current) => [...current, { id: crypto.randomUUID(), description: "", quantity: 1, price: 0 }])}><Plus size={15} aria-hidden="true" />Add item</Button>}</div>
        {lines.map((line, index) => <div className="crm-line-form" key={line.id}>
          <Field label={"Item " + (index + 1)}><Input name={"item-" + index} required maxLength={160} value={line.description} readOnly={locked} onValueChange={(description) => setLine(line.id, { description })} /></Field>
          <div className="crm-line-values">
            <Field label="Quantity"><Input type="number" name={"quantity-" + index} required min={1} max={9999} value={String(line.quantity || "")} readOnly={locked} onValueChange={(value) => setLine(line.id, { quantity: Number(value) })} /></Field>
            <Field label="Unit price (AED)"><Input type="number" name={"price-" + index} required min={0.01} max={9999999} step=".01" value={String(line.price || "")} readOnly={locked} onValueChange={(value) => setLine(line.id, { price: Number(value) })} /></Field>
            {!locked && lines.length > 1 && <Button className="button button-icon button-outline" aria-label={"Remove item " + (index + 1)} onClick={() => setLines((current) => current.filter((item) => item.id !== line.id))}><X size={16} aria-hidden="true" /></Button>}
          </div>
        </div>)}
        <p className="crm-amount">Total <strong>{money(roundMoney(lines.reduce((sum, line) => sum + roundMoney(line.price * line.quantity), 0)))}</strong></p>
      </section>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <div className="inline-actions"><Button className="button button-outline" onClick={cancel}>Cancel</Button><Button className="button button-primary" type="submit">{record ? "Save changes" : "Create " + labels[kind].toLowerCase()}</Button></div>
    </form>
  </>;
}
