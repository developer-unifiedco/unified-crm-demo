"use client";

import { useState } from "react";
import { ArrowRight, GripVertical } from "lucide-react";
import { Choice, OwnerLabel } from "./controls";
import {
  number, statuses, statusTone, type Lead, type Status,
} from "./data";

type OpenLead = (id: string) => void;
type OpenStatus = (status: Status) => void;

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
