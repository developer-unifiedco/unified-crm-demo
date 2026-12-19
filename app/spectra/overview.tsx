"use client";

import { useState } from "react";
import { Choice } from "../leads/controls";
import { active, formatDate, number, offsetDate, type Lead } from "../leads/data";
import { byKind, balance, money, total, type CRMData, type CRMRecord } from "../crm/model";
import { Glyph, type Icon } from "./chrome";
import { AnimatedNumber, steps } from "./motion";

const count = (value: number) => number.format(Math.round(value));
const budgetMoney = (value: number) => money(Math.round(value));
const activityType = { created: "New lead", status: "Status", owner: "Assignment", note: "Note", followup: "Follow-up", edit: "Edit" } as const;
const activityIcons: Record<keyof typeof activityType, Icon> = { created: "plus", status: "trend", owner: "users", note: "note", followup: "calendar", edit: "card" };

function Delta({ amount, selected = false }: { amount: number; selected?: boolean }) {
  return <span className={"delta " + (amount < 0 ? "down" : "up") + (selected ? " glass" : "")}>
    <Glyph name={amount < 0 ? "arrowDown" : "arrowUp"} size={11} />{count(Math.abs(amount))}%
  </span>;
}

function percentChange(current: number, previous: number) {
  return previous ? Math.round((current - previous) / previous * 100) : current ? 100 : 0;
}

function StackedActivityChart({ leads, today }: { leads: Lead[]; today: string }) {
  const [activeBar, setActiveBar] = useState<number | null>(null);
  const [series, setSeries] = useState({ captured: true, converted: true });
  const bars = Array.from({ length: 8 }, (_, index) => {
    const start = offsetDate(today, -31 + index * 4);
    const end = offsetDate(start, 3);
    return {
      start, end,
      captured: leads.filter((lead) => lead.created >= start && lead.created <= end).length,
      converted: leads.filter((lead) => lead.converted && lead.converted >= start && lead.converted <= end).length,
    };
  });
  const increment = Math.max(1, Math.ceil(Math.max(...bars.map((bar) => bar.captured + bar.converted)) / 5));
  const max = increment * 5;
  function toggle(key: keyof typeof series) {
    setSeries((current) => {
      const next = { ...current, [key]: !current[key] };
      return next.captured || next.converted ? next : current;
    });
  }
  return <div className="pnl">
    <div className="pnl-head rv" style={steps({ "--i": 2 })}>
      <strong>Enquiries</strong>
      <div className="legend">
        <button type="button" className={series.captured ? undefined : "off"} aria-pressed={series.captured} onClick={() => toggle("captured")}><i className="sw profit" />Captured</button>
        <button type="button" className={series.converted ? undefined : "off"} aria-pressed={series.converted} onClick={() => toggle("converted")}><i className="sw loss" />Converted</button>
      </div>
    </div>
    <div className="pnl-plot">
      <div className="pnl-axis" aria-hidden="true">{Array.from({ length: 6 }, (_, index) => <span className="rv" style={steps({ bottom: (100 - index * 20) + "%", "--i": index + 3 })} key={index}>{(5 - index) * increment}</span>)}</div>
      <div className="pnl-cols" onPointerLeave={() => setActiveBar(null)}>
        {bars.map((bar, index) => <button type="button" className={"pnl-col" + (activeBar !== null && activeBar !== index ? " dim" : "")}
          key={bar.start} style={steps({ "--i": index })} onPointerEnter={() => setActiveBar(index)} onFocus={() => setActiveBar(index)}
          onBlur={() => setActiveBar(null)} onClick={() => setActiveBar(activeBar === index ? null : index)}
          aria-label={formatDate(bar.start) + " to " + formatDate(bar.end) + ", " + bar.captured + " captured, " + bar.converted + " converted"}>
          <span className="pnl-stack">
            <i className={"bar profit" + (!series.captured ? " gone" : "")} style={{ height: (bar.captured / max * 100) + "%" }} />
            <i className={"bar loss" + (!series.converted ? " gone" : "")} style={{ height: (bar.converted / max * 100) + "%" }} />
          </span>
          {activeBar === index && <span className="chart-tip" style={{ bottom: Math.min(96, ((series.captured ? bar.captured : 0) + (series.converted ? bar.converted : 0)) / max * 100 + 4) + "%" }} aria-hidden="true">
            <b>{formatDate(bar.start)} to {formatDate(bar.end)}</b>
            <span><i className="sw profit" />Captured<strong>{bar.captured}</strong></span>
            <span><i className="sw loss" />Converted<strong>{bar.converted}</strong></span>
          </span>}
        </button>)}
      </div>
    </div>
    <div className="pnl-months" aria-hidden="true"><span />{bars.map((bar, index) => <em key={bar.start} className={"rv" + (index === activeBar ? " hot" : "")} style={steps({ "--i": index + 5 })}>{Number(bar.start.slice(-2))}</em>)}</div>
  </div>;
}

type RecentEntry = Lead["history"][number] & { lead: Lead };
const overviewFilters = ["All activity", ...Object.values(activityType)] as const;

function RecentActivity({ leads, openLead }: { leads: Lead[]; openLead: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof overviewFilters)[number]>("All activity");
  const [selection, setSelection] = useState<string[]>([]);
  const items: RecentEntry[] = leads.flatMap((lead) => lead.history.map((entry) => ({ ...entry, lead })))
    .filter((entry) => (filter === "All activity" || activityType[entry.kind] === filter) &&
      (entry.lead.name + " " + entry.lead.company + " " + entry.text).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const selected = items.filter((item) => selection.includes(item.id));
  function toggleAll() {
    setSelection((previous) => selected.length === items.length
      ? previous.filter((key) => !items.some((item) => item.id === key))
      : [...new Set([...previous, ...items.map((item) => item.id)])]);
  }
  function exportRows() {
    const quote = (value: string) => '"' + (/^[\s]*[+\-=@]/.test(value) ? "'" : "") + value.replaceAll('"', '""') + '"';
    const csv = [["Lead", "Company", "Activity", "Date"], ...selected.map((item) => [item.lead.name, item.lead.company, item.text, item.at.slice(0, 10)])]
      .map((row) => row.map(quote).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "neoo-recent-activity.csv";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 500);
  }
  return <section className="card activity-card" style={steps({ "--d": "320ms" })}>
    <header className="act-head">
      <h2 className="card-title big rv">Recent Activities</h2>
      <div className="act-tools rv" style={steps({ "--i": 1 })}>
        <label className="search-box"><Glyph name="search" size={18} /><input type="search" name="activity-search" autoComplete="off" aria-label="Search activity" placeholder="Search" value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>
        <Choice label="Activity filter" value={filter} options={overviewFilters.map((value) => ({ value, label: value === "All activity" ? "Filter" : value }))} onChange={setFilter} icon={<Glyph name="filter" size={16} />} className="spectra-filter" />
      </div>
    </header>
    <div className="table spectra-activity-table" role="table" aria-label="Recent activity">
      <div className="tr th" role="row">
        <span role="columnheader"><button type="button" role="checkbox" aria-label="Select all visible activity" aria-checked={Boolean(items.length) && (selected.length === items.length ? true : selected.length ? "mixed" : false)} className={"check" + (selected.length === items.length && items.length ? " on" : selected.length ? " mixed" : "")} onClick={toggleAll}><Glyph name="check" size={14} /></button></span>
        <span role="columnheader">Lead</span><span role="columnheader">Activity</span><span role="columnheader">Type</span><span role="columnheader">Status</span><span role="columnheader">Date</span><span role="columnheader"><span className="sr-only">Open</span></span>
      </div>
      {items.map((item, index) => <div className="tr row" style={steps({ "--r": index })} role="row" key={item.id}>
        <span role="cell"><button type="button" role="checkbox" aria-checked={selection.includes(item.id)} aria-label={"Select " + item.lead.name + " activity"} className={"check" + (selection.includes(item.id) ? " on" : "")}
          onClick={() => setSelection((current) => current.includes(item.id) ? current.filter((key) => key !== item.id) : [...current, item.id])}><Glyph name="check" size={14} /></button></span>
        <span role="cell"><button type="button" className="spectra-row-link" onClick={() => openLead(item.lead.id)}>{item.lead.name}</button></span>
        <span role="cell" className="spectra-activity-text"><i className="tile-logo"><Glyph name={activityIcons[item.kind]} size={15} /></i>{item.text}</span>
        <span role="cell">{activityType[item.kind]}</span>
        <span role="cell"><span className={"status " + (item.lead.status === "Converted" ? "green" : item.lead.status === "Lost" ? "red" : "amber")}><i />{item.lead.status}</span></span>
        <span role="cell"><time dateTime={item.at}>{formatDate(item.at, true)}</time></span>
        <span role="cell"><button type="button" className="icon-btn" aria-label={"Open " + item.lead.name + " lead"} onClick={() => openLead(item.lead.id)}><Glyph name="dotsH" size={16} /></button></span>
      </div>)}
      {!items.length && <div className="empty" role="row"><span role="cell">No matching activity</span></div>}
    </div>
    {selected.length > 0 && <div className="bulk-bar"><strong>{selected.length} selected</strong><button type="button" className="btn" onClick={exportRows}><Glyph name="download" size={16} />Export</button><button type="button" className="btn" aria-label="Clear selection" onClick={() => setSelection([])}><Glyph name="close" size={16} /></button></div>}
  </section>;
}

export function SpectraOverview({ leads, crm, today, initial, openLead, openRecord, newLead, newInvoice }: {
  leads: Lead[]; crm: CRMData; today: string; initial: boolean; openLead: (id: string) => void;
  openRecord: (record: CRMRecord) => void; newLead: () => void; newInvoice: () => void;
}) {
  const [range, setRange] = useState<"All time" | "Last 30 days">("All time");
  const [highlight, setHighlight] = useState(0);
  const [stage, setStage] = useState<number | null>(null);
  const invoices = byKind(crm.records, "invoice").filter((invoice) => invoice.status === "Issued");
  const start = offsetDate(today, -29);
  const previousStart = offsetDate(today, -59);
  const rangeInvoices = range === "All time" ? invoices : invoices.filter((invoice) => invoice.date >= start);
  const invoiced = rangeInvoices.reduce((sum, item) => sum + total(item), 0);
  const currentInvoices = invoices.filter((item) => item.date >= start).reduce((sum, item) => sum + total(item), 0);
  const previousInvoices = invoices.filter((item) => item.date >= previousStart && item.date < start).reduce((sum, item) => sum + total(item), 0);
  const clients = byKind(crm.records, "client");
  const open = leads.filter(active);
  const converted = leads.filter((lead) => lead.status === "Converted");
  const leadsNow = leads.filter((lead) => lead.created >= start).length;
  const leadsBefore = leads.filter((lead) => lead.created >= previousStart && lead.created < start).length;
  const conversionsNow = converted.filter((lead) => lead.converted && lead.converted >= start).length;
  const conversionsBefore = converted.filter((lead) => lead.converted && lead.converted >= previousStart && lead.converted < start).length;
  const paidNow = invoices.flatMap((invoice) => invoice.payments).filter((payment) => payment.date >= start).reduce((sum, item) => sum + item.amount, 0);
  const paidBefore = invoices.flatMap((invoice) => invoice.payments).filter((payment) => payment.date >= previousStart && payment.date < start).reduce((sum, item) => sum + item.amount, 0);
  const tiles: { name: string; icon: Icon; value: number; format?: (value: number) => string; change: number; period: string }[] = [
    { name: "Total Leads", icon: "wallet", value: leads.length, change: percentChange(leadsNow, leadsBefore), period: "Last 30 days" },
    { name: "Active Leads", icon: "users", value: open.length, change: percentChange(open.filter((lead) => lead.created >= start).length, open.filter((lead) => lead.created >= previousStart && lead.created < start).length), period: "Last 30 days" },
    { name: "Conversions", icon: "chart", value: converted.length, change: percentChange(conversionsNow, conversionsBefore), period: "Last 30 days" },
    { name: "Payments", icon: "coins", value: paidNow, format: budgetMoney, change: percentChange(paidNow, paidBefore), period: "Last 30 days" },
  ];
  const stages = ["New", "Contacted", "Qualified", "Converted"].map((status) => ({ status, count: leads.filter((lead) => lead.status === status).length }));
  const tracked = stages.reduce((sum, item) => sum + item.count, 0);
  const base = initial ? 520 : 0;

  return <div className="ov-grid">
    <section className="card balance-card" style={steps({ "--d": "0ms" })}>
      <div className="bal-head rv" style={steps({ "--i": 0 })}><span className="card-label">Total Invoiced</span>
        <Choice label="Invoice period" value={range} options={["All time", "Last 30 days"]} onChange={setRange} className="cur-btn" />
      </div>
      <div className="bal-amount rv" style={steps({ "--i": 1 })}><AnimatedNumber value={invoiced} format={money} delay={base + 300} /></div>
      <div className="bal-delta rv" style={steps({ "--i": 2 })}><Delta amount={percentChange(currentInvoices, previousInvoices)} /><span>vs. previous 30 days</span></div>
      <div className="bal-actions rv" style={steps({ "--i": 3 })}>
        <button className="btn solid xl" type="button" onClick={newLead}><Glyph name="plus" size={20} />New lead</button>
        <button className="btn soft xl" type="button" onClick={newInvoice}><Glyph name="receipt" size={20} />New invoice</button>
      </div>
      <div className="wallets rv" style={steps({ "--i": 4 })}>
        <div className="wallets-head"><b>Accounts</b><i /><span>Total {clients.length} clients</span></div>
        <div className="wallet-track">{clients.slice(0, 8).map((client, index) => {
          const due = invoices.filter((invoice) => invoice.clientId === client.id).reduce((sum, invoice) => sum + balance(invoice), 0);
          return <button className={"wallet spectra-wallet" + (client.status === "Inactive" ? " inactive" : "")} type="button" onClick={() => openRecord(client)} key={client.id}
            aria-label={"Open " + client.title} style={steps({ "--w": index })}>
            <span className="spectra-wallet-head"><i className="spectra-wallet-icon"><Glyph name="user" size={14} /></i>{client.title}</span>
            <strong><AnimatedNumber value={due} format={budgetMoney} delay={base + 300 + index * 70} /></strong><small>Balance due</small><em>{client.status}</em>
          </button>;
        })}</div>
      </div>
    </section>
    <section className="card stats-card" aria-label="Lead and payment summary" style={steps({ "--d": "90ms" })}>
      {tiles.map((item, index) => <button type="button" className={"stat t" + (index + 1) + (highlight === index ? " hot" : "")} key={item.name}
        aria-pressed={highlight === index} style={steps({ "--s": index })} onClick={() => setHighlight(index)}>
        <span className="stat-glow" aria-hidden="true" />
        <span className="stat-head"><span>{item.name}</span><i className="stat-ic"><Glyph name={item.icon} size={17} /></i></span>
        <strong className="stat-val"><AnimatedNumber value={item.value} format={item.format} delay={base + 150 + index * 90} /></strong>
        <span className="stat-foot"><Delta amount={item.change} selected={highlight === index} /><span>{item.period}</span></span>
      </button>)}
    </section>
    <section className="card income-card" style={steps({ "--d": "180ms" })}>
      <h2 className="card-title big rv" style={steps({ "--i": 0 })}>Lead Activity</h2>
      <p className="card-sub rv" style={steps({ "--i": 1 })}>Enquiries and conversions over the last month</p>
      <div className="pnl-panel"><StackedActivityChart leads={leads} today={today} /></div>
    </section>
    <div className="ov-left">
      <section className="card limit-card" style={steps({ "--d": "260ms" })}>
        <h2 className="card-title rv" style={steps({ "--i": 0 })}>Lead Pipeline</h2>
        <a className="limit-bar rv" href="#pipeline" aria-label="Open lead pipeline" style={steps({ "--i": 1 })} onPointerLeave={() => setStage(null)}>
          <span className="limit-fill" style={{ width: (leads.length ? tracked / leads.length * 100 : 0) + "%" }}>
            <span className="limit-segs">{stages.map((item, index) => item.count > 0 && <i key={item.status} className={"limit-seg" + (stage !== null && stage !== index ? " dim" : "")} style={{ flexGrow: item.count, background: "var(--c" + (index + 1) + ")" }} onPointerEnter={() => setStage(index)} />)}</span>
            <em className="limit-tip">{stage === null ? tracked + " tracked leads" : stages[stage].status + " · " + stages[stage].count}</em>
          </span>
        </a>
        <div className="limit-foot rv" style={steps({ "--i": 2 })}><span><b><AnimatedNumber value={tracked} delay={base + 200} /></b> open or converted</span><b>{count(leads.length)} total</b></div>
        <div className="limit-legend rv" style={steps({ "--i": 3 })}>{stages.map((item, index) => <span key={item.status} className={stage === index ? "on" : undefined}
          onPointerEnter={() => setStage(index)} onPointerLeave={() => setStage(null)}><i style={{ background: "var(--c" + (index + 1) + ")" }} />{item.status}</span>)}</div>
      </section>
      <section className="card cards-card" style={steps({ "--d": "340ms" })}>
        <div className="cards-head rv"><span className="ring-ic"><Glyph name="card" /></span><h2 className="card-title">Pending invoices</h2><a href="#invoices" className="add-new"><Glyph name="arrowRight" size={17} />View all</a></div>
        <div className="spectra-invoice-stack">{invoices.filter((item) => balance(item) > 0).slice(0, 2).map((invoice, index) => <button type="button" key={invoice.id}
          className={"spectra-invoice-card shade-" + index} onClick={() => openRecord(invoice)} style={steps({ "--i": index })}><span>{invoice.number}</span><strong>{money(balance(invoice))}</strong><small>Due {formatDate(invoice.due)}</small></button>)}</div>
      </section>
    </div>
    <RecentActivity leads={leads} openLead={openLead} />
  </div>;
}
