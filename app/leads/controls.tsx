"use client";

import type { ReactNode } from "react";
import { Check, ChevronDown } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectItemIndicator, SelectLabel, SelectTrigger, SelectValue,
} from "@ui-sdk/react/select";
import { initials, ownerTone, statusTone, type Owner, type Status } from "./data";

export function Choice<T extends string>({
  label, value, options, onChange, icon, field = false, className = "",
}: {
  label: string;
  value: T;
  options: readonly (T | { value: T; label: string })[];
  onChange: (value: T) => void;
  icon?: ReactNode;
  field?: boolean;
  className?: string;
}) {
  const items = options.map((option) => typeof option === "string" ? { value: option, label: option } : option);
  return (
    <div className={field ? "field" : "choice-wrap"}>
      <Select items={items} value={value} onValueChange={(next) => { if (next !== null) onChange(next as T); }}>
        {field && <SelectLabel>{label}</SelectLabel>}
        <SelectTrigger aria-label={field ? undefined : label} className={"button button-outline select-trigger " + className}>
          {icon}<SelectValue /><ChevronDown size={14} aria-hidden="true" className="chevron" />
        </SelectTrigger>
        <SelectContent className="select-content">
          {items.map((option) => (
            <SelectItem className="select-item" value={option.value} key={option.value}>
              {option.label}<SelectItemIndicator><Check size={15} aria-hidden="true" /></SelectItemIndicator>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function Avatar({ name, tone = "blue", small = false }: { name: string; tone?: string; small?: boolean }) {
  return <span className={"avatar tone-" + tone + (small ? " avatar-small" : "")} aria-hidden="true">{initials(name)}</span>;
}

export function OwnerLabel({ owner }: { owner: Owner }) {
  return <span className="owner-label">
    {owner !== "Unassigned" && <Avatar name={owner} tone={ownerTone[owner]} small />}
    <span>{owner}</span>
  </span>;
}

export function StatusLabel({ status }: { status: Status }) {
  return <span className={"status tone-" + statusTone[status]}><span className="status-dot" />{status}</span>;
}
