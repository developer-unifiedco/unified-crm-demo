"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { ArrowRight, Bell, CalendarClock, CheckCheck } from "lucide-react";
import { Choice } from "../leads/controls";
import { AnalyticsPanels } from "../leads/analytics";
import { active, formatDate, number, offsetDate, owners, percent, sources, type Lead, type Source } from "../leads/data";
import {
  balance, byKind, getCampaignLeads, invoiceStatus, money, paid, projectProgress, recordName, recordStatuses,
  total, type CRMData, type CRMRecord, type Deal, type Section,
} from "./model";
import { Badge, DateText, Field, Panel, RecordTable, Stats } from "./ui";

const sum = <T,>(list: T[], value: (item: T) => number) => list.reduce((amount, item) => amount + value(item), 0);

export function BusinessOverview({ data }: { data: CRMData }) {
  const records = data.records;
  const deals = byKind(records, "deal");
  const projects = byKind(records, "project");
  const issued = byKind(records, "invoice").filter((item) => item.status === "Issued");
  const items = [
    { href: "#sales", label: "Open sales pipeline", value: money(sum(deals.filter((item) => !["Won", "Lost"].includes(item.status)), (item) => item.value)) },
    { href: "#projects", label: "Projects in progress", value: number.format(projects.filter((item) => item.status === "In progress").length) },
    { href: "#invoices", label: "Outstanding invoices", value: money(sum(issued, balance)) },
  ];
  return <section className="business-overview" aria-label="Business summary">
    {items.map((item) => <a href={item.href} className="surface business-overview-item" key={item.href}>
      <span>{item.label}</span><strong>{item.value}</strong><ArrowRight size={16} aria-hidden="true" />
    </a>)}
  </section>;
}

export function ModulePage({ section, data, leads, today, open, saveTargets }: {
  section: Section; data: CRMData; leads: Lead[]; today: string; open: (record: CRMRecord) => void;
  saveTargets: (targets: CRMData["targets"]) => void;
}) {
  const records = data.records;
  const openId = (id: string) => { const record = records.find((item) => item.id === id); if (record) open(record); };
  const name = (id: string) => recordName(records, id);
  if (section === "sales") {
    const deals = byKind(records, "deal");
    const month = today.slice(0, 7);
    const won = deals.filter((deal) => deal.status === "Won" && deal.closed.startsWith(month));
    const openDeals = deals.filter((deal) => !["Won", "Lost"].includes(deal.status));
    return <>
      <Stats label="Sales summary" items={[
        { label: "Open pipeline", value: money(sum(openDeals, (deal) => deal.value)), context: openDeals.length + " open opportunities" },
        { label: "Won this month", value: money(sum(won, (deal) => deal.value)), context: won.length + " closed deals" },
        { label: "Follow-ups due", value: number.format(openDeals.filter((deal) => deal.followup && deal.followup <= today).length), context: "Today or earlier" },
      ]} />
      <div className="crm-grid">
        <Panel title="Pipeline stages" caption="Opportunity value grouped by current stage.">
          <div className="crm-breakdown">{recordStatuses.deal.map((status) => {
            const matching = deals.filter((deal) => deal.status === status);
            return <div className="breakdown-row" key={status}><Badge status={status} /><span>{matching.length}</span><strong>{money(sum(matching, (deal) => deal.value))}</strong></div>;
          })}</div>
        </Panel>
        <TeamTargets targets={data.targets} won={won} save={saveTargets} />
      </div>
      <RecordTable title="Opportunities" rows={deals} open={openId} search={(item) => [item.title, item.owner, name(item.clientId)].join(" ")} status={(item) => item.status} statuses={recordStatuses.deal} columns={[
        { title: "Opportunity", render: (item) => <>{item.title}<small>{name(item.clientId)}</small></> }, { title: "Stage", render: (item) => <Badge status={item.status} /> },
        { title: "Owner", render: (item) => item.owner }, { title: "Value", render: (item) => money(item.value) }, { title: "Follow-up", render: (item) => <DateText date={item.followup} today={today} /> }, { title: "Expected close", render: (item) => <DateText date={item.due} /> },
      ]} />
    </>;
  }
  if (section === "marketing") {
    const campaigns = byKind(records, "campaign");
    const attributed = new Set(campaigns.flatMap((campaign) => campaign.leadIds));
    const linked = leads.filter((lead) => attributed.has(lead.id));
    return <>
      <Stats label="Marketing summary" items={[
        { label: "Active campaigns", value: number.format(campaigns.filter((item) => item.status === "Running").length), context: campaigns.length + " campaigns in total" },
        { label: "Total spend", value: money(sum(campaigns, (item) => item.spend)), context: "Budget " + money(sum(campaigns, (item) => item.budget)) },
        { label: "Campaign leads", value: number.format(linked.length), context: linked.filter((lead) => lead.status === "Converted").length + " converted" },
      ]} />
      <RecordTable title="Campaigns" rows={campaigns} open={openId} search={(item) => [item.title, item.source, item.owner].join(" ")} status={(item) => item.status} statuses={recordStatuses.campaign} columns={[
        { title: "Campaign", render: (item) => <>{item.title}<small>{item.source} · {item.owner}</small></> },
        { title: "Status", render: (item) => <Badge status={item.status} /> }, { title: "Spend / budget", render: (item) => money(item.spend) + " / " + money(item.budget) },
        { title: "Leads", render: (item) => getCampaignLeads(item, leads).length },
        { title: "Conversion", render: (item) => { const linked = getCampaignLeads(item, leads); return linked.length ? percent.format(linked.filter((lead) => lead.status === "Converted").length / linked.length) : "—"; } },
        { title: "Ends", render: (item) => <DateText date={item.due} /> },
      ]} />
      <Panel title="Lead source performance" caption="Lead volume and conversions across all capture sources.">
        <div className="crm-source-grid">{sources.map((source) => {
          const captured = leads.filter((lead) => lead.source === source);
          return <div key={source}><strong>{source}</strong><span>{captured.length} captured</span><span>{captured.filter((lead) => lead.status === "Converted").length} converted</span></div>;
        })}</div>
      </Panel>
    </>;
  }
  if (section === "clients") {
    const clients = byKind(records, "client");
    return <>
      <Stats label="Client summary" items={[
        { label: "Client accounts", value: number.format(clients.length), context: "All contact records" },
        { label: "Active clients", value: number.format(clients.filter((item) => item.status === "Active").length), context: clients.filter((item) => item.status === "Onboarding").length + " onboarding" },
        { label: "Client follow-ups due", value: number.format(clients.filter((item) => item.followup && item.followup <= today).length), context: "Today or earlier" },
      ]} />
      <RecordTable title="Clients" rows={clients} open={openId} search={(item) => [item.title, item.contact, item.email, item.owner].join(" ")} status={(item) => item.status} statuses={recordStatuses.client} columns={[
        { title: "Client", render: (item) => <>{item.title}<small>{item.contact}</small></> }, { title: "Status", render: (item) => <Badge status={item.status} /> },
        { title: "Owner", render: (item) => item.owner }, { title: "Projects", render: (item) => byKind(records, "project").filter((project) => project.clientId === item.id).length }, { title: "Next follow-up", render: (item) => <DateText date={item.followup} today={today} /> },
      ]} />
    </>;
  }
  if (section === "projects") {
    const projects = byKind(records, "project");
    const tasks = projects.flatMap((item) => item.tasks);
    return <>
      <Stats label="Project summary" items={[
        { label: "Projects in progress", value: number.format(projects.filter((item) => item.status === "In progress").length), context: projects.length + " total projects" },
        { label: "Open tasks", value: number.format(tasks.filter((task) => !task.done).length), context: tasks.filter((task) => !task.done && task.due && task.due < today).length + " overdue" },
        { label: "Completed projects", value: number.format(projects.filter((item) => item.status === "Completed").length), context: "Marked complete" },
      ]} />
      <RecordTable title="Projects" rows={projects} open={openId} search={(item) => [item.title, name(item.clientId), item.owner].join(" ")} status={(item) => item.status} statuses={recordStatuses.project} columns={[
        { title: "Project", render: (item) => <>{item.title}<small>{name(item.clientId)}</small></> }, { title: "Status", render: (item) => <Badge status={item.status} /> },
        { title: "Owner", render: (item) => item.owner }, { title: "Deadline", render: (item) => <DateText date={item.due} today={item.status !== "Completed" ? today : undefined} /> },
        { title: "Progress", render: (item) => <div className="crm-table-progress"><progress className="crm-progress" aria-label={item.title + " completion"} max={1} value={projectProgress(item)} />{percent.format(projectProgress(item))}</div> },
      ]} />
    </>;
  }
  if (section === "quotations") {
    const quotes = byKind(records, "quote");
    return <>
      <Stats label="Quotation summary" items={[
        { label: "Quote value", value: money(sum(quotes, total)), context: quotes.length + " quotations" },
        { label: "Awaiting reply", value: number.format(quotes.filter((item) => item.status === "Sent").length), context: "Sent to clients" },
        { label: "Accepted value", value: money(sum(quotes.filter((item) => item.status === "Accepted"), total)), context: "Ready for invoicing" },
      ]} />
      <RecordTable title="Quotations" rows={quotes} open={openId} search={(item) => [item.number, item.title, name(item.clientId)].join(" ")} status={(item) => item.status} statuses={recordStatuses.quote} columns={[
        { title: "Quotation", render: (item) => <>{item.number}<small>{item.title}</small></> }, { title: "Client", render: (item) => name(item.clientId) },
        { title: "Status", render: (item) => <Badge status={item.status} /> }, { title: "Total", render: (item) => money(total(item)) }, { title: "Valid until", render: (item) => <DateText date={item.due} /> },
      ]} />
    </>;
  }
  const invoices = byKind(records, "invoice");
  const issued = invoices.filter((item) => item.status === "Issued");
  return <>
    <Stats label="Invoice summary" items={[
      { label: "Invoiced", value: money(sum(issued, total)), context: issued.length + " issued invoices" },
      { label: "Payments received", value: money(sum(issued, paid)), context: "Recorded client payments" },
      { label: "Outstanding", value: money(sum(issued, balance)), context: issued.filter((item) => invoiceStatus(item, today) === "Overdue").length + " overdue invoices" },
    ]} />
    <RecordTable title="Invoices" rows={invoices} open={openId} search={(item) => [item.number, item.title, name(item.clientId)].join(" ")} status={(item) => invoiceStatus(item, today)} statuses={["Draft", "Issued", "Part paid", "Overdue", "Paid"]} columns={[
      { title: "Invoice", render: (item) => <>{item.number}<small>{item.title}</small></> }, { title: "Client", render: (item) => name(item.clientId) },
      { title: "Status", render: (item) => <Badge status={invoiceStatus(item, today)} /> }, { title: "Total", render: (item) => money(total(item)) },
      { title: "Balance", render: (item) => money(balance(item)) }, { title: "Due", render: (item) => <DateText date={item.due} today={invoiceStatus(item, today) === "Overdue" ? today : undefined} /> },
    ]} />
  </>;
}

function TeamTargets({ targets, won, save }: { targets: CRMData["targets"]; won: Deal[]; save: (targets: CRMData["targets"]) => void }) {
  const [editing, setEditing] = useState(false);
  const team = owners.filter((name) => name !== "Unassigned");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    save(Object.fromEntries(team.map((name) => [name, Number(data.get(name))])));
    setEditing(false);
  }
  return <Panel title="Monthly targets" caption="Closed-won value against each owner’s target." action={<Button className="button button-outline" onClick={() => setEditing(!editing)}>{editing ? "Cancel" : "Edit targets"}</Button>}>
    {editing ? <form className="crm-targets" onSubmit={submit}>
      <div className="crm-form-grid">{team.map((name) => <Field key={name} label={name + " (AED)"}><Input name={name} type="number" min={0} max={99999999} step=".01" defaultValue={String(targets[name] || 0)} required /></Field>)}</div>
      <div className="inline-actions"><Button className="button button-primary" type="submit">Save targets</Button></div>
    </form> : <div className="crm-targets">{team.map((name) => {
      const amount = sum(won.filter((deal) => deal.owner === name), (deal) => deal.value);
      const target = targets[name] || 0;
      return <div key={name}><div className="crm-target-label"><span>{name}</span><span>{money(amount)} / {money(target)}</span></div><progress className="crm-progress" aria-label={name + " target progress"} max={target || 1} value={Math.min(amount, target)} /></div>;
    })}</div>}
  </Panel>;
}

export function Reports({ data, leads, today, onSource }: {
  data: CRMData; leads: Lead[]; today: string; onSource: (source: Source) => void;
}) {
  const [period, setPeriod] = useState("Last 30 days");
  const since = period === "All time" ? "0000-01-01" : offsetDate(today, period === "Last 30 days" ? -29 : -89);
  const inPeriod = (date: string) => date >= since && date <= today;
  const captured = leads.filter((lead) => inPeriod(lead.created));
  const won = byKind(data.records, "deal").filter((deal) => deal.status === "Won" && inPeriod(deal.closed));
  const campaigns = byKind(data.records, "campaign").filter((item) => item.created <= today && (!item.due || item.due >= since));
  const clients = byKind(data.records, "client").filter((item) => inPeriod(item.created));
  const projects = byKind(data.records, "project").filter((item) => inPeriod(item.created));
  const issued = byKind(data.records, "invoice").filter((item) => item.status === "Issued");
  const invoiceVolume = sum(issued.filter((item) => inPeriod(item.date)), total);
  const collected = sum(issued.flatMap((item) => item.payments).filter((item) => inPeriod(item.date)), (item) => item.amount);
  const reportGroups = [
    { title: "Sales performance", caption: "Deals closed and pipeline balance.", items: [
      ["Won deals", number.format(won.length)], ["Won deal value", money(sum(won, (item) => item.value))],
      ["Open opportunities", number.format(byKind(data.records, "deal").filter((item) => !["Won", "Lost"].includes(item.status)).length)],
    ] },
    { title: "Marketing and acquisition", caption: "Campaigns in the period and clients acquired.", items: [
      ["Campaigns", number.format(campaigns.length)], ["Campaign spend to date", money(sum(campaigns, (item) => item.spend))], ["New clients", number.format(clients.length)],
    ] },
    { title: "Project status", caption: "Projects created during the selected period.", items: recordStatuses.project.map((status) => [status, number.format(projects.filter((item) => item.status === status).length)]) },
    { title: "Revenue and payments", caption: "Issued invoices and recorded payments.", items: [
      ["Invoiced in period", money(invoiceVolume)], ["Payments in period", money(collected)], ["Outstanding across all periods", money(sum(issued, balance))],
    ] },
  ];
  return <>
    <div className="report-controls"><Choice options={["Last 30 days", "Last 90 days", "All time"]} value={period} onChange={setPeriod} label="Report period" /></div>
    <Stats label="Reporting summary" items={[
      { label: "Leads captured", value: number.format(captured.length), context: captured.filter(active).length + " still active" },
      { label: "Lead conversion", value: percent.format(captured.length ? captured.filter((item) => item.status === "Converted").length / captured.length : 0), context: "For leads captured during this period" },
      { label: "Payments received", value: money(collected), context: period },
    ]} />
    <div className="crm-grid">{reportGroups.map((group) => <Panel key={group.title} title={group.title} caption={group.caption}>
      <div className="simple-breakdown">{group.items.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    </Panel>)}</div>
    <AnalyticsPanels leads={leads} today={today} onSource={onSource} detailed />
  </>;
}

export type Notice = { id: string; category: string; title: string; detail: string; date: string; leadId?: string; recordId?: string };
export function getNotices(data: CRMData, leads: Lead[], today: string): Notice[] {
  const extended = offsetDate(today, 7);
  const notices: Notice[] = [];
  for (const lead of leads) {
    for (const item of lead.followups) {
      if (!item.done && item.date <= extended) notices.push({ id: "lead-reminder:" + item.id + ":" + item.date, category: "Follow-up", title: item.subject, detail: lead.name + " · " + item.channel, date: item.date, leadId: lead.id });
    }
    for (const entry of lead.history) {
      if ((entry.kind === "owner" || entry.kind === "status") && entry.at.slice(0, 10) >= offsetDate(today, -7)) notices.push({
        id: "lead-activity:" + entry.id, category: entry.kind === "owner" ? "Assignment" : "Lead status",
        title: lead.name, detail: entry.text, date: entry.at.slice(0, 10), leadId: lead.id,
      });
    }
  }
  for (const item of data.records) {
    let reminder: { date: string; category: string; detail: string } | undefined;
    if (item.kind === "deal" && !["Won", "Lost"].includes(item.status)) reminder = { date: item.followup, category: "Sales follow-up", detail: "Follow up on this opportunity." };
    if (item.kind === "client" && item.status !== "Inactive") reminder = { date: item.followup, category: "Client follow-up", detail: "A client check-in is scheduled." };
    if (item.kind === "project" && item.status !== "Completed") {
      reminder = { date: item.due, category: "Project deadline", detail: "The delivery deadline is approaching." };
      for (const task of item.tasks) {
        if (!task.done && task.due && task.due <= extended) notices.push({ id: "task:" + task.id + ":" + task.due, category: "Task deadline", title: task.title, detail: item.title + " · " + task.owner, date: task.due, recordId: item.id });
      }
    }
    if (item.kind === "invoice" && item.status === "Issued" && balance(item)) reminder = { date: item.due, category: "Payment reminder", detail: item.number + " · " + money(balance(item)) + " outstanding" };
    if (item.kind === "quote" && item.status !== "Draft" && item.updated >= offsetDate(today, -14)) reminder = { date: item.updated, category: "Quotation status", detail: item.number + " · " + item.status };
    if (reminder && reminder.date && reminder.date <= extended) notices.push({ id: item.id + ":" + reminder.category + ":" + reminder.date + (item.kind === "quote" ? ":" + item.status : ""), title: item.title, recordId: item.id, ...reminder });
  }
  return notices.sort((a, b) => {
    const aScheduled = /follow-up|reminder|deadline/i.test(a.category);
    const bScheduled = /follow-up|reminder|deadline/i.test(b.category);
    if (aScheduled !== bScheduled) return aScheduled ? -1 : 1;
    return aScheduled ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date);
  });
}

export function Notifications({ notices, read, open, mark }: {
  notices: Notice[]; read: string[]; open: (notice: Notice) => void; mark: (ids: string[]) => void;
}) {
  const [filter, setFilter] = useState("Unread");
  const [limit, setLimit] = useState(15);
  const seen = new Set(read);
  const unread = notices.filter((notice) => !seen.has(notice.id));
  const visible = filter === "Unread" ? unread : notices;
  return <Panel title="Notification inbox" caption="Generated from activity, follow-ups, deadlines, and outstanding bills."
    action={<Button className="button button-outline" disabled={!unread.length} onClick={() => mark(unread.map((notice) => notice.id))}><CheckCheck size={15} aria-hidden="true" />Mark all read</Button>}>
    <div className="record-toolbar"><Choice label="Show notifications" value={filter} options={["Unread", "All notifications"]} onChange={(value) => { setFilter(value); setLimit(15); }} /></div>
    <ul className="notification-list">
      {visible.slice(0, limit).map((item) => <li key={item.id}>
        <Button className="notification-row" onClick={() => { mark([item.id]); open(item); }}>
          <span className="notification-icon">{seen.has(item.id) ? <CheckCheck size={16} aria-hidden="true" /> : <Bell size={16} aria-hidden="true" />}</span>
          <span className="notification-copy"><strong>{item.title}</strong><span>{item.detail}</span></span>
          <span className="notification-category">{item.category}</span><time dateTime={item.date}>{formatDate(item.date)}</time><ArrowRight size={15} aria-hidden="true" />
        </Button>
      </li>)}
    </ul>
    {!visible.length && <div className="empty-state"><CalendarClock size={22} aria-hidden="true" /><h3>You’re caught up</h3><p>New reminders and updates will appear here.</p></div>}
    {visible.length > limit && <Button className="button button-outline notification-more" onClick={() => setLimit(limit + 15)}>Show more</Button>}
  </Panel>;
}
