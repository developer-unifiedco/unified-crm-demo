"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { ArrowUpRight, Check, CirclePlus, Printer, X } from "lucide-react";
import { Choice } from "../leads/controls";
import { formatDate, number, owners, percent, type Lead } from "../leads/data";
import {
  balance, byKind, getCampaignLeads, invoiceStatus, labels, money, paid, projectProgress, recordStatuses, roundMoney,
  total, type CRMRecord, type Invoice, type Quote,
} from "./model";
import { Badge, DateText, Field, RecordPicker, leadOptions } from "./ui";

export type DetailActions = {
  save: (record: CRMRecord, message?: string) => void;
  open: (record: CRMRecord) => void;
  openLead?: (id: string) => void;
  newQuote?: (clientId: string, dealId: string) => void;
  invoice?: (quote: Quote) => void;
};

function DocumentLines({ record, client }: { record: Quote | Invoice; client: string }) {
  return <div className="billing-document">
    <div className="bill-brand"><div><strong>Neoo Search FZE</strong><span>{labels[record.kind]}</span></div><span>{record.number}</span></div>
    <h3>{record.title}</h3>
    <dl className="record-meta"><div><dt>Bill to</dt><dd>{client}</dd></div><div><dt>Issued</dt><dd><DateText date={record.date} /></dd></div><div><dt>{record.kind === "quote" ? "Valid until" : "Payment due"}</dt><dd><DateText date={record.due} /></dd></div></dl>
    <table className="bill-table"><thead><tr><th scope="col">Item</th><th scope="col">Qty</th><th scope="col">Unit price</th><th scope="col">Total</th></tr></thead><tbody>
      {record.lines.map((line) => <tr key={line.id}><td>{line.description}</td><td>{number.format(line.quantity)}</td><td>{money(line.price)}</td><td>{money(line.quantity * line.price)}</td></tr>)}
    </tbody></table>
    <div className="bill-total"><span>Total</span><strong>{money(total(record))}</strong></div>
    {record.kind === "invoice" && <div className="bill-total"><span>Balance due</span><strong>{money(balance(record))}</strong></div>}
    {record.notes && <p className="record-notes">{record.notes}</p>}
  </div>;
}

export function RecordDetail({ record, records, leads, today, actions }: {
  record: CRMRecord; records: CRMRecord[]; leads: Lead[]; today: string; actions: DetailActions;
}) {
  const [choice, setChoice] = useState("");
  const [channel, setChannel] = useState("Meeting");
  const [assignee, setAssignee] = useState("Unassigned");
  const [error, setError] = useState("");
  const client = "clientId" in record ? records.find((item) => item.id === record.clientId) : undefined;
  const linkedLead = "leadId" in record ? leads.find((lead) => lead.id === record.leadId) : undefined;
  const state = record.kind === "invoice" ? invoiceStatus(record, today) : record.status;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const target = event.currentTarget;
    const form = new FormData(target);
    const read = (field: string) => String(form.get(field) ?? "").trim();
    const id = crypto.randomUUID();
    if (record.kind === "client") {
      if (!read("text")) return setError("Enter the communication or meeting details.");
      const entry = { id, channel, date: read("date"), text: read("text") };
      actions.save({ ...record, log: [entry, ...record.log] }, "Client communication logged");
    } else if (record.kind === "project") {
      if (!read("title")) return setError("Enter a task name.");
      const task = { id, title: read("title"), owner: assignee, due: read("due"), done: false };
      actions.save({ ...record, tasks: [...record.tasks, task], status: record.status === "Completed" ? "In progress" : record.status }, "Task added");
    } else if (record.kind === "invoice") {
      const amount = roundMoney(Number(read("amount")));
      if (!amount || amount > balance(record)) return setError("Enter an amount between AED 0.01 and the remaining balance.");
      if (read("date") > today) return setError("Choose today or an earlier payment date.");
      actions.save({ ...record, payments: [...record.payments, { id, amount, date: read("date"), reference: read("reference") }] }, "Payment recorded");
    }
    setError("");
    target.reset();
  }

  function updateTask(id: string, done: boolean) {
    if (record.kind !== "project") return;
    const tasks = record.tasks.map((task) => task.id === id ? { ...task, done } : task);
    const status = tasks.every((task) => task.done) ? "Completed" : record.status === "Completed" ? "In progress" : record.status;
    actions.save({ ...record, tasks, status }, done ? "Task completed" : "Task reopened");
  }

  return <div className="record-detail">
    <div className="record-detail-top"><Badge status={state} /><span>Added {formatDate(record.created, true)}</span></div>
    {record.kind === "invoice" || record.kind === "quote" ? <>
      <DocumentLines record={record} client={client?.title ?? "Unlinked"} />
      <div className="detail-links">
        {client && <Button className="button button-outline" onClick={() => actions.open(client)}>Open client<ArrowUpRight size={15} aria-hidden="true" /></Button>}
        <Button className="button button-outline" onClick={() => window.print()}><Printer size={15} aria-hidden="true" />Print</Button>
        {record.kind === "quote" && record.status === "Accepted" && actions.invoice && <Button className="button button-primary" onClick={() => actions.invoice?.(record)}>{byKind(records, "invoice").some((item) => item.quoteId === record.id) ? "Open invoice" : "Create invoice"}</Button>}
        {record.kind === "invoice" && record.quoteId && <Button className="button button-outline" onClick={() => { const quote = records.find((item) => item.id === record.quoteId); if (quote) actions.open(quote); }}>Open quotation</Button>}
      </div>
      {record.kind === "invoice" && <section className="detail-section">
        <div className="detail-heading"><h3>Payment history</h3><strong>{money(paid(record))} received</strong></div>
        {record.payments.map((payment) => <div className="module-detail-row" key={payment.id}><span>{payment.reference || "Payment"}<small>{formatDate(payment.date, true)}</small></span><strong>{money(payment.amount)}</strong></div>)}
        {!record.payments.length && <p className="empty-inline">No payments recorded.</p>}
        {record.status === "Issued" && balance(record) > 0 && <form className="inline-form" onSubmit={submit}>
          <div className="field-grid"><Field label="Amount (AED)"><Input name="amount" type="number" min=".01" max={balance(record)} step=".01" required /></Field><Field label="Payment date"><Input name="date" type="date" max={today} defaultValue={today} required /></Field></div>
          <Field label="Reference"><Input name="reference" maxLength={140} placeholder="e.g. Bank transfer…" /></Field>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="inline-actions"><Button className="button button-primary" type="submit">Record payment</Button></div>
        </form>}
      </section>}
    </> : <>
      <dl className="record-meta">
        {"owner" in record && <div><dt>Owner</dt><dd>{record.owner}</dd></div>}
        {client && <div><dt>Client</dt><dd>{client.title}</dd></div>}
        {record.kind === "deal" && <div><dt>Opportunity value</dt><dd>{money(record.value)}</dd></div>}
        {record.kind === "campaign" && <><div><dt>Source</dt><dd>{record.source}</dd></div><div><dt>Spend / budget</dt><dd>{money(record.spend)} / {money(record.budget)}</dd></div></>}
        {record.kind === "client" && <><div><dt>Contact</dt><dd>{record.contact || "—"}</dd></div><div><dt>Email</dt><dd>{record.email ? <a href={"mailto:" + record.email}>{record.email}</a> : "—"}</dd></div><div><dt>Phone</dt><dd>{record.phone ? <a href={"tel:" + record.phone.replace(/[^\d+]/g, "")}>{record.phone}</a> : "—"}</dd></div></>}
        {"date" in record && <div><dt>Starts</dt><dd><DateText date={record.date} /></dd></div>}
        {"due" in record && <div><dt>{record.kind === "deal" ? "Expected close" : "Deadline"}</dt><dd><DateText date={record.due} /></dd></div>}
        {"followup" in record && <div><dt>Next follow-up</dt><dd><DateText date={record.followup} today={today} /></dd></div>}
      </dl>
      {record.notes && <p className="record-notes">{record.notes}</p>}
      <div className="detail-links">
        {linkedLead && actions.openLead && <Button className="button button-outline" onClick={() => actions.openLead?.(linkedLead.id)}>Open lead<ArrowUpRight size={15} aria-hidden="true" /></Button>}
        {client && <Button className="button button-outline" onClick={() => actions.open(client)}>Open client<ArrowUpRight size={15} aria-hidden="true" /></Button>}
        {record.kind === "deal" && record.clientId && actions.newQuote && <Button className="button button-primary" onClick={() => actions.newQuote?.(record.clientId, record.id)}><CirclePlus size={15} aria-hidden="true" />New quotation</Button>}
      </div>
    </>}
    {record.kind === "deal" && <>
      <Choice label="Move opportunity to stage" field options={recordStatuses.deal} value={record.status} onChange={(status) => actions.save({ ...record, status, closed: status === "Won" || status === "Lost" ? today : "" }, "Opportunity stage updated")} />
      <Related title="Quotations" records={byKind(records, "quote").filter((item) => item.dealId === record.id)} open={actions.open} />
    </>}
    {record.kind === "campaign" && <section className="detail-section">
      <div className="detail-heading"><h3>Campaign leads</h3><span>{getCampaignLeads(record, leads).length} linked</span></div>
      <div className="inline-form">
        <RecordPicker label="Lead to link" items={leadOptions(leads.filter((lead) => !record.leadIds.includes(lead.id)))} value={choice} onChange={setChoice} />
        <div className="inline-actions"><Button className="button button-primary" disabled={!choice} onClick={() => {
          if (!choice || record.leadIds.includes(choice)) return;
          actions.save({ ...record, leadIds: [...record.leadIds, choice] }, "Lead linked to campaign");
          setChoice("");
        }}>Link lead</Button></div>
      </div>
      {getCampaignLeads(record, leads).map((lead) => <div key={lead.id} className="module-detail-row"><Button className="record-open" onClick={() => actions.openLead?.(lead.id)}>{lead.name}<small>{lead.company}</small></Button><Badge status={lead.status} />
        <Button className="button button-icon button-ghost" aria-label={"Unlink " + lead.name} onClick={() => actions.save({ ...record, leadIds: record.leadIds.filter((id) => id !== lead.id) }, "Lead unlinked from campaign")}><X size={15} aria-hidden="true" /></Button></div>)}
    </section>}
    {record.kind === "client" && <>
      <section className="detail-section">
        <div className="detail-heading"><h3>Communication and meetings</h3></div>
        {record.log.map((entry) => <div className="module-detail-row" key={entry.id}><span><strong>{entry.channel}</strong><small>{entry.text}</small></span><DateText date={entry.date} /></div>)}
        <form className="inline-form" onSubmit={submit}>
          <div className="field-grid"><Choice label="Communication type" field value={channel} options={["Meeting", "Call", "Email", "Message"]} onChange={setChannel} /><Field label="Date"><Input name="date" type="date" defaultValue={today} required /></Field></div>
          <Field label="What happened?"><Textarea name="text" rows={2} maxLength={1200} required /></Field>
          {error && <p role="alert" className="form-error">{error}</p>}
          <div className="inline-actions"><Button className="button button-primary" type="submit">Log communication</Button></div>
        </form>
      </section>
      <Related title="Project history" records={byKind(records, "project").filter((item) => item.clientId === record.id)} open={actions.open} />
      <Related title="Quotation history" records={byKind(records, "quote").filter((item) => item.clientId === record.id)} open={actions.open} />
      <Related title="Billing history" records={byKind(records, "invoice").filter((item) => item.clientId === record.id)} open={actions.open} />
    </>}
    {record.kind === "project" && <section className="detail-section">
      <div className="detail-heading"><h3>Project tasks</h3><strong>{percent.format(projectProgress(record))} complete</strong></div>
      <progress className="crm-progress" aria-label="Project completion" max={1} value={projectProgress(record)} />
      {record.tasks.map((task) => <div className="module-detail-row" key={task.id}><span><strong>{task.title}</strong><small>{task.owner}{task.due && " · " + formatDate(task.due)}</small></span>
        <Button className="button button-outline" aria-label={(task.done ? "Reopen " : "Complete ") + task.title} onClick={() => updateTask(task.id, !task.done)}>{task.done ? "Reopen" : <><Check size={14} aria-hidden="true" />Complete</>}</Button></div>)}
      <form className="inline-form" onSubmit={submit}>
        <Field label="Task name"><Input name="title" maxLength={140} required /></Field>
        <div className="field-grid"><Choice label="Task owner" field options={owners} value={assignee} onChange={setAssignee} /><Field label="Task due date"><Input type="date" name="due" /></Field></div>
        {error && <p role="alert" className="form-error">{error}</p>}
        <div className="inline-actions"><Button className="button button-primary" type="submit">Add task</Button></div>
      </form>
    </section>}
  </div>;
}

function Related({ title, records, open }: { title: string; records: CRMRecord[]; open: DetailActions["open"] }) {
  return <section className="detail-section"><div className="detail-heading"><h3>{title}</h3></div>
    {records.length ? records.map((record) => <div className="module-detail-row" key={record.id}>
      <Button className="record-open" onClick={() => open(record)}>{record.title}{"number" in record && <small>{record.number}</small>}</Button><Badge status={record.status} />
    </div>) : <p className="empty-inline">No linked records.</p>}
  </section>;
}
