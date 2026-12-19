"use client";

import { useId, useState } from "react";
import {
  ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, CircleCheck, Clock3, TrendingUp, UsersRound,
} from "lucide-react";
import { Choice } from "./controls";
import { active, formatDate, number, offsetDate, percent, sources, statuses, statusTone, type Lead, type Source } from "./data";

const periods = [
  { value: "30", label: "Last 30 days" },
  { value: "90", label: "Last 90 days" },
] as const;
type Period = (typeof periods)[number]["value"];
const sourceColors = ["#5067ec", "#818ff4", "#a1aef7", "#6357c9", "#779cd8", "#93a9d0", "#afb9ce"];

export function Metrics({ leads, today, navigate }: {
  leads: Lead[];
  today: string;
  navigate: (view: "active" | "followups" | "analytics" | "all") => void;
}) {
  const converted = leads.filter((lead) => lead.status === "Converted").length;
  const current = leads.filter((lead) => lead.created >= offsetDate(today, -29)).length;
  const previous = leads.filter((lead) => lead.created >= offsetDate(today, -59) && lead.created < offsetDate(today, -29)).length;
  const increase = current - previous;
  const open = leads.filter(active).length;
  const due = leads.flatMap((lead) => lead.followups).filter((item) => !item.done && item.date <= today);
  const overdue = due.filter((item) => item.date < today).length;
  const cards = [
    { label: "Total leads", value: number.format(leads.length), icon: UsersRound, tone: "blue", target: "all",
      context: <><span className={increase >= 0 ? "positive" : "negative"}>{increase >= 0 ? <ArrowUpRight /> : <ArrowDownRight />}{increase > 0 ? "+" : ""}{number.format(increase)}</span> vs. previous 30 days</> },
    { label: "Active leads", value: number.format(open), icon: TrendingUp, tone: "purple", target: "active",
      context: <>{number.format(leads.filter((lead) => lead.status === "New").length)} new leads to contact</> },
    { label: "Conversion rate", value: percent.format(leads.length ? converted / leads.length : 0), icon: CircleCheck, tone: "green", target: "analytics",
      context: <>{number.format(converted)} leads converted</> },
    { label: "Follow-ups due", value: number.format(due.length), icon: Clock3, tone: "amber", target: "followups",
      context: <><span className={overdue ? "negative" : ""}>{number.format(overdue)} overdue</span><span className="middle-dot">·</span>{number.format(due.length - overdue)} today</> },
  ] as const;
  return (
    <section className="metrics" aria-label="Lead summary">
      {cards.map(({ label, value, icon: Icon, tone, context, target }) => (
        <button type="button" className="metric surface" key={label} onClick={() => navigate(target)}>
          <span className="metric-top"><span>{label}</span><span className={"metric-icon tone-" + tone}><Icon size={17} aria-hidden="true" /></span></span>
          <strong>{value}</strong>
          <span className="metric-context">{context}</span>
        </button>
      ))}
    </section>
  );
}

function smoothLine(points: [number, number][]) {
  return points.reduce((path, [x, y], index) => {
    if (index === 0) return "M " + x + " " + y;
    const [lastX, lastY] = points[index - 1];
    const midpoint = (lastX + x) / 2;
    return path + " C " + midpoint + " " + lastY + ", " + midpoint + " " + y + ", " + x + " " + y;
  }, "");
}

export function LeadTrend({ leads, today, days }: { leads: Lead[]; today: string; days: number }) {
  const gradient = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const values = Array.from({ length: 6 }, (_, index) => {
    const start = offsetDate(today, -days + 1 + index * days / 6);
    const end = offsetDate(start, days / 6 - 1);
    return {
      start, end,
      leads: leads.filter((lead) => lead.created >= start && lead.created <= end).length,
      converted: leads.filter((lead) => lead.converted && lead.converted >= start && lead.converted <= end).length,
    };
  });
  const step = Math.max(1, Math.ceil(Math.max(...values.map((value) => Math.max(value.leads, value.converted))) / 4));
  const maximum = step * 4;
  const xs = values.map((_, index) => 37 + 106 * index);
  const y = (count: number) => 148 - count / maximum * 136;
  const leadPoints: [number, number][] = values.map((value, index) => [xs[index], y(value.leads)]);
  const convertedPoints: [number, number][] = values.map((value, index) => [xs[index], y(value.converted)]);
  const leadLine = smoothLine(leadPoints);
  const choice = selected === null ? undefined : values[selected];
  return (
    <div className="trend">
      <div className="trend-legend">
        <span><i className="chart-key" />New leads</span>
        <span><i className="chart-key teal" />Conversions</span>
      </div>
      <div className="trend-plot" onPointerLeave={() => setSelected(null)}>
        <svg viewBox="0 0 588 155" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="var(--accent)" stopOpacity=".22" /><stop offset="100%" stopColor="var(--accent)" stopOpacity=".02" /></linearGradient></defs>
          {[4, 3, 2, 1, 0].map((level) => (
            <g key={level}>
              <text x="27" y={y(level * step) + 4} textAnchor="end">{level * step}</text>
              <path d={"M 36 " + y(level * step) + " H 582"} className="gridline" />
            </g>
          ))}
          <path fill={"url(#" + gradient + ")"} d={leadLine + " L 567 148 H 37 Z"} />
          <path className="trend-line lead-line" d={leadLine} />
          <path className="trend-line conversion-line" d={smoothLine(convertedPoints)} />
          {selected !== null && (
            <g>
              <path className="point-guide" d={"M " + xs[selected] + " 12 V 148"} />
              <circle cx={xs[selected]} cy={leadPoints[selected][1]} r="4" className="lead-point" />
              <circle cx={xs[selected]} cy={convertedPoints[selected][1]} r="4" className="conversion-point" />
            </g>
          )}
        </svg>
        <div className="trend-targets">
          {values.map((value, index) => (
            <button key={value.start} className="trend-target" type="button"
              aria-label={formatDate(value.start) + " to " + formatDate(value.end) + ", " + value.leads + " new leads, " + value.converted + " conversions"}
              onPointerEnter={() => setSelected(index)} onFocus={() => setSelected(index)} onBlur={() => setSelected(null)}
              onClick={() => setSelected(index)} />
          ))}
        </div>
        {choice && (
          <div className="chart-tooltip" style={{ insetInlineStart: Math.max(14, Math.min(84, (selected ?? 0) * 18 + 8)) + "%" }}>
            <strong>{formatDate(choice.start)} to {formatDate(choice.end)}</strong>
            <span>{choice.leads} new leads · {choice.converted} conversions</span>
          </div>
        )}
      </div>
      <div className="trend-dates" aria-hidden="true">{values.map((value) => <span key={value.start}>{formatDate(value.start)}</span>)}</div>
    </div>
  );
}

export function AnalyticsPanels({ leads, today, onSource, detailed = false }: {
  leads: Lead[];
  today: string;
  onSource: (source: Source) => void;
  detailed?: boolean;
}) {
  const [period, setPeriod] = useState<Period>("30");
  const days = Number(period);
  const range = leads.filter((lead) => lead.created >= offsetDate(today, 1 - days) && lead.created <= today);
  const breakdown = sources.map((source, index) => ({
    source, color: sourceColors[index], count: range.filter((lead) => lead.source === source).length,
  })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
  const visible = detailed ? breakdown : breakdown.slice(0, 4);
  const scale = Math.max(1, ...breakdown.map((item) => item.count));
  return (
    <>
      <div className="analytics-grid">
        <section className="surface analytics-panel" aria-labelledby="trend-title">
          <div className="panel-heading">
            <div><h2 id="trend-title">Lead activity</h2><p>New leads and conversions over time.</p></div>
            <Choice label="Analytics period" options={periods} value={period} onChange={setPeriod} icon={<CalendarDays size={15} aria-hidden="true" />} />
          </div>
          <LeadTrend key={period} leads={leads} today={today} days={days} />
        </section>
        <section className="surface analytics-panel" aria-labelledby="source-title">
          <div className="panel-heading"><div><h2 id="source-title">Lead sources</h2><p>Where your enquiries come from.</p></div></div>
          <div className="source-list">
            {visible.length ? visible.map(({ source, count, color }) => (
              <button className="source-row" type="button" key={source} onClick={() => onSource(source)} aria-label={"Show " + source + " leads, " + count + " in this period"}>
                <span className="source-row-label"><span>{source}</span><strong>{number.format(count)}</strong></span>
                <span className="source-track"><span style={{ width: count / scale * 100 + "%", background: color }} /></span>
              </button>
            )) : <p className="empty-inline">No enquiries in this period.</p>}
          </div>
          <div className="source-footer"><span>{number.format(range.length)} leads in this period</span><span>{days} days</span></div>
        </section>
      </div>
      {detailed && (
        <div className="analytics-grid analytics-detail">
          <section className="surface analytics-panel">
            <div className="panel-heading"><div><h2>Status breakdown</h2><p>Current status of leads captured in this period.</p></div></div>
            <div className="breakdown">
              {statuses.map((status) => {
                const count = range.filter((lead) => lead.status === status).length;
                return <div key={status} className="breakdown-row"><span className={"status tone-" + statusTone[status]}><i className="status-dot" />{status}</span><strong>{number.format(count)}</strong><span>{percent.format(range.length ? count / range.length : 0)}</span></div>;
              })}
            </div>
          </section>
          <section className="surface analytics-panel">
            <div className="panel-heading"><div><h2>Conversion by source</h2><p>Share of leads captured in this period that converted.</p></div></div>
            <div className="breakdown">
              {breakdown.map(({ source, count }) => {
                const converted = range.filter((lead) => lead.source === source && lead.status === "Converted").length;
                return <button className="breakdown-row" type="button" key={source} onClick={() => onSource(source)}><span>{source}<ArrowRight size={13} aria-hidden="true" /></span><strong>{converted} / {count}</strong><span>{percent.format(converted / count)}</span></button>;
              })}
              {breakdown.length === 0 && <p className="empty-inline">No leads in this period.</p>}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
