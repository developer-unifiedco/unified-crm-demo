export const statuses = ["New", "Contacted", "Qualified", "Converted", "Lost"] as const;
export const sources = ["Website", "Referral", "Instagram", "Google Ads", "LinkedIn", "Event", "Other"] as const;
export const owners = ["Riya Mehta", "Arjun Kapoor", "Sana Patel", "Nikhil Rao", "Unassigned"] as const;
export const channels = ["Call", "Email", "Meeting"] as const;

export type Status = (typeof statuses)[number];
export type Source = (typeof sources)[number];
export type Owner = (typeof owners)[number];
export type Channel = (typeof channels)[number];
export type EventKind = "created" | "status" | "owner" | "note" | "followup" | "edit";
export type Activity = { id: string; kind: EventKind; text: string; at: string };
export type FollowUp = { id: string; date: string; time: string; channel: Channel; subject: string; done: boolean };
export type LeadFields = {
  name: string;
  company: string;
  email: string;
  phone: string;
  source: Source;
  status: Status;
  owner: Owner;
  requirement: string;
};
export type Lead = LeadFields & {
  id: string;
  created: string;
  converted: string | null;
  followups: FollowUp[];
  history: Activity[];
};

const sampleContacts = [
  ["Aarav Sharma", "Aarav Films", "Brand film and launch campaign"],
  ["Meera Iyer", "Nova Brands", "Social content for a product launch"],
  ["Kabir Malhotra", "Lumen Studio", "Post-production for a short film"],
  ["Ananya Singh", "Orbit Media", "Monthly campaign creative"],
  ["Dev Verma", "Framehouse", "Production support for a brand shoot"],
  ["Neha Joshi", "Mono Collective", "Short-form content for Instagram"],
  ["Rohan Das", "Northstar Creative", "Production for a documentary series"],
  ["Isha Shah", "Outline Studio", "Photography for a campaign launch"],
  ["Vir Prasad", "Daybreak Media", "Editing for a recruitment film"],
  ["Tara Menon", "March Creative", "Creative direction for a new campaign"],
  ["Vikram Sethi", "Canvas House", "Location scouting and crew support"],
  ["Diya Rao", "Goodlight Works", "Video production for a founder story"],
  ["Maya Bose", "Fieldwork Films", "Production crew for an interview series"],
  ["Ishaan Reddy", "Pollen Works", "Motion graphics for a brand refresh"],
  ["Avni Nair", "Studio Current", "Social content and campaign reporting"],
  ["Aditya Jain", "Studio Katha", "Content production for an event"],
];

export const statusTone: Record<Status, string> = {
  New: "blue", Contacted: "purple", Qualified: "amber", Converted: "green", Lost: "slate",
};
export const ownerTone: Record<Owner, string> = {
  "Riya Mehta": "purple", "Arjun Kapoor": "blue", "Sana Patel": "amber", "Nikhil Rao": "green", Unassigned: "slate",
};

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const fullDateFormat = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const weekdayFormat = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" });
const timeFormat = new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "UTC" });
export const number = new Intl.NumberFormat("en-IN");
export const percent = new Intl.NumberFormat("en-IN", { style: "percent", maximumFractionDigits: 1 });

export function dateKey(date = new Date()) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function offsetDate(date: string, days: number) {
  const value = new Date(date + "T12:00:00Z");
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

export function formatDate(date: string, full = false) {
  return (full ? fullDateFormat : dateFormat).format(new Date(date.slice(0, 10) + "T12:00:00Z"));
}

export function formatTime(time: string) {
  return timeFormat.format(new Date("2000-01-01T" + time + ":00Z"));
}

export function formatWeekday(date: string) {
  return weekdayFormat.format(new Date(date + "T12:00:00Z"));
}

export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}

export function active(lead: Lead) {
  return lead.status !== "Converted" && lead.status !== "Lost";
}

export function nextFollowUp(lead: Lead) {
  return lead.followups.filter((item) => !item.done).sort(compareFollowUps)[0];
}

export function compareFollowUps(a: FollowUp, b: FollowUp) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
}

export function activity(kind: EventKind, text: string, at = new Date().toISOString()): Activity {
  return { id: crypto.randomUUID(), kind, text, at };
}

const buckets = [8, 13, 10, 18, 14, 23, 26, 11, 8, 10, 7];
const weightedSources = ["Website", "Referral", "Instagram", "Website", "Google Ads", "Referral", "LinkedIn", "Website", "Instagram", "Event", "Google Ads", "Other", "Website", "Referral"] as const;
const seedStatuses = ["Qualified", "Contacted", "New", "Converted", "New", "Lost", "Contacted", "Qualified", "New", "Converted", "Contacted", "Qualified", "Converted"] as const;

export function makeSeed(today: string): Lead[] {
  return buckets.flatMap((count, bucket) =>
    Array.from({ length: count }, (_, position) => {
      const index = buckets.slice(0, bucket).reduce((a, b) => a + b, 0) + position;
      const contact = sampleContacts[index % sampleContacts.length];
      const [first, last] = contact[0].split(" ");
      const company = index < 16 ? contact[1] : contact[1] + [" Co.", " Group", " India", " Labs", " Agency", " Pictures", " Digital", " Studios", " House"][Math.floor(index / 16) - 1];
      const name = index < 16 ? contact[0] : first + " " + sampleContacts[(index + Math.floor(index / 16) + 2) % 16][0].split(" ")[1];
      const id = "demo-" + index;
      const start = [3, 7, 11, 15, 19, 23, 28, 36, 51, 67, 85][bucket];
      const age = index < 8 ? Math.floor(index / 2) : start + position % (bucket < 6 ? 4 : bucket === 6 ? 2 : 5);
      const created = offsetDate(today, -age);
      const status = seedStatuses[index % seedStatuses.length];
      const owner = owners[(index + Math.floor(index / 8)) % (index % 9 === 8 ? 5 : 4)];
      const source = weightedSources[index % weightedSources.length];
      const converted = status === "Converted" ? offsetDate(created, Math.min(age, 2 + index % 7)) : null;
      const history: Activity[] = [{ id: id + "-created", kind: "created", text: "Lead captured through " + source + ".", at: created + "T09:00:00Z" }];
      const followups: FollowUp[] = [];
      if (index % 3 !== 2 && owner !== "Unassigned") {
        history.unshift({ id: id + "-owner", kind: "owner", text: "Assigned to " + owner + ".", at: created + "T10:00:00Z" });
      }
      if (status !== "New") {
        history.unshift({ id: id + "-status", kind: "status", text: "Status changed to " + status + ".", at: (converted ?? offsetDate(created, Math.min(age, 1))) + "T11:00:00Z" });
      }
      if ((index < 6 || index < 37 && index % 3 === 0) && status !== "Lost" && status !== "Converted") {
        const date = offsetDate(today, index < 5 ? [-1, 0, 1, 2, 0][index] : 1 + index % 7);
        followups.push({ id: id + "-next", date, time: index % 2 ? "14:30" : "10:00", channel: channels[index % 3], subject: ["Confirm campaign requirements", "Share reel and credentials", "Discuss scope and budget"][index % 3], done: false });
        history.unshift({ id: id + "-scheduled", kind: "followup", text: "Scheduled a follow-up for " + formatDate(date) + ".", at: today + "T07:00:00Z" });
      }
      if (index < 28 && index % 4 === 0) {
        const date = offsetDate(today, -Math.min(age, 2 + index % 5));
        const subject = "Initial discovery call";
        followups.push({ id: id + "-intro", date, time: "11:30", channel: "Call", subject, done: true });
        history.push({ id: id + "-intro-completed", kind: "followup", text: "Completed “" + subject + "”.", at: date + "T12:00:00Z" });
      }
      if (index < 4) {
        history.unshift({ id: id + "-note", kind: "note", text: "Initial brief received for " + contact[2].toLowerCase() + ".", at: today + "T08:00:00Z" });
      }
      const phone = index % 4 === 0 ? "+1 202-555-" + String(100 + index % 100).padStart(4, "0") : "";
      history.sort((a, b) => b.at.localeCompare(a.at));
      return { id, name, company, email: first.toLowerCase() + "." + (index < 16 ? last.toLowerCase() : index) + "@example.com", phone, source, owner, status, requirement: contact[2], created, converted, followups, history };
    }),
  );
}

export function changeLead(lead: Lead, fields: Partial<LeadFields>, today: string): Lead {
  const events: Activity[] = [];
  if (fields.status && fields.status !== lead.status) {
    events.push(activity("status", fields.status === "Converted" ? "Lead marked as converted." : "Status changed to " + fields.status + "."));
  }
  if (fields.owner && fields.owner !== lead.owner) {
    events.push(activity("owner", fields.owner === "Unassigned" ? "Lead unassigned." : "Assigned to " + fields.owner + "."));
  }
  const detailKeys = ["name", "company", "email", "phone", "source", "requirement"] as const;
  if (detailKeys.some((key) => fields[key] !== undefined && fields[key] !== lead[key])) {
    events.push(activity("edit", "Lead details updated."));
  }
  const status = fields.status ?? lead.status;
  return {
    ...lead, ...fields,
    converted: status === "Converted" ? lead.converted ?? today : null,
    history: [...events, ...lead.history],
  };
}
