"use client";

import { useState, type DragEvent } from "react";
import { Choice } from "../leads/controls";
import { formatDate } from "../leads/data";
import { money, recordStatuses, recordName, type CRMRecord, type Deal } from "../crm/model";
import { Glyph } from "./chrome";
import { steps } from "./motion";

const stageColors = ["var(--c1)", "var(--c2)", "var(--c4)", "var(--c3)", "var(--muted)"];
const moveType = "application/x-neoo-deal";

export function SpectraDeals({ deals, records, open, move, create }: {
  deals: Deal[]; records: CRMRecord[]; open: (deal: Deal) => void; move: (deal: Deal, status: string) => void; create: () => void;
}) {
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("All owners");
  const [dragging, setDragging] = useState<Deal | null>(null);
  const [over, setOver] = useState("");
  const [moved, setMoved] = useState("");
  const owners = [...new Set(deals.map((deal) => deal.owner))].sort((a, b) => a.localeCompare(b));
  const filtered = deals.filter((deal) => (!query || (deal.title + " " + recordName(records, deal.clientId)).toLowerCase().includes(query.trim().toLowerCase())) && (owner === "All owners" || deal.owner === owner));
  const stages = recordStatuses.deal.map((stage, index) => ({
    stage, color: stageColors[index], deals: filtered.filter((deal) => deal.status === stage),
  }));
  const largest = Math.max(...stages.map((stage) => stage.deals.reduce((sum, deal) => sum + deal.value, 0)), 1);

  function moveCard(deal: Deal, status: string) {
    if (deal.status !== status) {
      move(deal, status);
      setMoved(status);
    }
    setDragging(null);
    setOver("");
  }

  function allowDrop(event: DragEvent, status: string) {
    if (!dragging || dragging.status === status || !event.dataTransfer.types.includes(moveType)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (over !== status) setOver(status);
  }

  function drop(event: DragEvent, status: string) {
    event.preventDefault();
    if (dragging && event.dataTransfer.getData(moveType) === dragging.id) moveCard(dragging, status);
  }

  return <>
    <div className="board-bar rv" style={steps({ "--i": 2 })}>
      <div className="owner-filter"><Choice label="Deal owner" value={owner} options={["All owners", ...owners]} onChange={setOwner} /></div>
      <label className="search-box deal-search"><Glyph name="search" size={19} /><input type="search" aria-label="Search deals" placeholder="Search deals" value={query} onChange={(event) => setQuery(event.currentTarget.value)} /></label>
    </div>
    <div className={"board" + (dragging ? " dragging" : "")} aria-label="Deals board" role="region" tabIndex={0}>
      {stages.map(({ stage, color, deals: listed }, index) => {
        const value = listed.reduce((sum, deal) => sum + deal.value, 0);
        return <section key={stage} className={"card b-col" + (over === stage ? " over" : "") + (moved === stage ? " flash" : "")}
          style={steps({ "--tc": color, "--d": (index * 75) + "ms" })} onDragOver={(event) => allowDrop(event, stage)} onDrop={(event) => drop(event, stage)}
          onAnimationEnd={(event) => { if (event.target === event.currentTarget && moved === stage) setMoved(""); }}
          onDragLeave={(event) => { if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setOver((status) => status === stage ? "" : status); }}>
          <header className="b-head"><span className="pr-dot" /><h2>{stage}</h2><small>{listed.length}</small><strong>{money(value)}</strong></header>
          <div className="b-share" aria-hidden="true"><i style={{ width: (value / largest * 100) + "%" }} /></div>
          <div className="b-list">
            {listed.map((deal, position) => <article key={deal.id} className={"deal rv" + (dragging?.id === deal.id ? " lifting" : "")} style={steps({ "--i": position })} draggable
              onDragStart={(event) => { event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData(moveType, deal.id); setMoved(""); setDragging(deal); }}
              onDragEnd={() => { setDragging(null); setOver(""); }}>
              <div className="deal-top"><span className="persona" aria-hidden="true">{deal.owner.charAt(0)}</span><span className="deal-src">{recordName(records, deal.clientId)}</span></div>
              <button type="button" className="deal-title spectra-row-link" onClick={() => open(deal)}>{deal.title}</button>
              <div className="deal-val"><strong>{money(deal.value)}</strong></div>
              <div className="deal-foot"><span>{deal.owner}</span><span>{deal.due && formatDate(deal.due)}</span></div>
              <Choice label={"Move " + deal.title} options={recordStatuses.deal.map((status) => ({ value: status, label: status === stage ? "Move to stage" : status }))} value={stage} onChange={(status) => moveCard(deal, status)} />
            </article>)}
            {!listed.length && <div className="b-empty">No deals in this stage.</div>}
          </div>
          {index === 0 && <button type="button" className="b-add" onClick={create}><Glyph name="plus" size={16} />Add deal</button>}
        </section>;
      })}
    </div>
    {dragging && dragging.status !== "Lost" && <div className="drop-dock show" aria-hidden="true">
      <div className={"dock-zone" + (over === "Lost" ? " over" : "")} onDragOver={(event) => allowDrop(event, "Lost")} onDrop={(event) => drop(event, "Lost")}><Glyph name="close" size={17} />Mark as lost</div>
    </div>}
  </>;
}
