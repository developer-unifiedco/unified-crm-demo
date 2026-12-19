import { makeSeed, offsetDate, owners, sources, type Lead } from "../leads/data";
import { seedUsers, type WorkspaceUser } from "./users-model";

export const recordStatuses = {
  deal: ["Discovery", "Proposal", "Negotiation", "Won", "Lost"],
  campaign: ["Planned", "Running", "Completed", "Paused"],
  client: ["Onboarding", "Active", "Inactive"],
  project: ["Planned", "In progress", "On hold", "Completed"],
  quote: ["Draft", "Sent", "Accepted", "Declined"],
  invoice: ["Draft", "Issued"],
} as const;

export type Kind = keyof typeof recordStatuses;
export type Section = "sales" | "marketing" | "clients" | "projects" | "quotations" | "invoices";
export const sections = {
  sales: "deal", marketing: "campaign", clients: "client", projects: "project", quotations: "quote", invoices: "invoice",
} as const satisfies Record<Section, Kind>;

type Base<K extends Kind> = { id: string; kind: K; title: string; status: string; created: string; notes: string };
export type Line = { id: string; description: string; quantity: number; price: number };
export type Payment = { id: string; date: string; amount: number; reference: string };
export type ContactLog = { id: string; date: string; channel: string; text: string };
export type Task = { id: string; title: string; owner: string; due: string; done: boolean };
export type Deal = Base<"deal"> & { leadId: string; clientId: string; owner: string; value: number; due: string; followup: string; closed: string };
export type Campaign = Base<"campaign"> & { source: string; owner: string; date: string; due: string; budget: number; spend: number; leadIds: string[] };
export type Client = Base<"client"> & { leadId: string; contact: string; email: string; phone: string; owner: string; followup: string; log: ContactLog[] };
export type Project = Base<"project"> & { clientId: string; owner: string; date: string; due: string; tasks: Task[] };
export type Quote = Base<"quote"> & { clientId: string; dealId: string; due: string; date: string; lines: Line[]; number: string; updated: string };
export type Invoice = Base<"invoice"> & { clientId: string; quoteId: string; due: string; date: string; lines: Line[]; number: string; payments: Payment[] };
export type CRMRecord = Deal | Campaign | Client | Project | Quote | Invoice;
export type CRMData = { records: CRMRecord[]; targets: Record<string, number>; read: string[]; users: WorkspaceUser[] };

export const labels: Record<Kind, string> = {
  deal: "Deal", campaign: "Campaign", client: "Client", project: "Project", quote: "Quotation", invoice: "Invoice",
};
const currency = new Intl.NumberFormat("en-AE", { style: "currency", currency: "AED", maximumFractionDigits: 2 });
export const money = (value: number) => currency.format(value);
export const roundMoney = (value: number) => Math.round(value * 100) / 100;
export const total = (record: Quote | Invoice) => roundMoney(record.lines.reduce((sum, line) => sum + roundMoney(line.price * line.quantity), 0));
export const paid = (record: Invoice) => roundMoney(record.payments.reduce((sum, payment) => sum + payment.amount, 0));
export const balance = (record: Invoice) => Math.max(0, roundMoney(total(record) - paid(record)));
export const projectProgress = (project: Project) => project.tasks.length ? project.tasks.filter((task) => task.done).length / project.tasks.length : project.status === "Completed" ? 1 : 0;
export function invoiceStatus(invoice: Invoice, today: string) {
  if (invoice.status === "Draft") return "Draft";
  if (!balance(invoice)) return "Paid";
  if (invoice.due && invoice.due < today) return "Overdue";
  return paid(invoice) ? "Part paid" : "Issued";
}
export const byKind = <K extends Kind>(records: CRMRecord[], kind: K) => records.filter((record): record is Extract<CRMRecord, { kind: K }> => record.kind === kind);
export const recordName = (records: CRMRecord[], id: string) => records.find((record) => record.id === id)?.title ?? "Unlinked";
export const getCampaignLeads = (campaign: Campaign, leads: Lead[]) => leads.filter((lead) => campaign.leadIds.includes(lead.id));
export function tone(status: string) {
  if (["Won", "Paid", "Accepted", "Completed", "Active", "Running"].includes(status)) return "green";
  if (["Lost", "Declined", "Overdue"].includes(status)) return "pink";
  if (["On hold", "Part paid", "Negotiation", "Paused", "Onboarding"].includes(status)) return "amber";
  if (["Draft", "Inactive", "Planned"].includes(status)) return "slate";
  return "purple";
}

export function seedCRM(today: string): CRMData {
  const seed = makeSeed(today);
  const at = (offset: number) => offsetDate(today, offset);
  const clients: Client[] = seed.slice(0, 8).map((lead, i) => ({
    kind: "client", id: "client-" + i, title: lead.company, created: at(-65 + i * 5), notes: lead.requirement, leadId: lead.id,
    contact: lead.name, email: lead.email, phone: lead.phone, owner: lead.owner, status: i < 2 ? "Onboarding" : "Active",
    followup: i < 3 ? at(i - 1) : "",
    log: [{ id: "meeting-" + i, date: at(-9 + i), channel: i % 2 ? "Email" : "Meeting", text: i % 2 ? "Shared the production brief and next steps." : "Reviewed the scope and confirmed the client contact." }],
  }));
  const deals: Deal[] = seed.slice(0, 12).map((lead, i) => {
    const status = recordStatuses.deal[i % 5];
    return {
      kind: "deal", id: "deal-" + i, title: lead.requirement, status, created: at(-44 + i * 3), notes: "Confirm deliverables and production schedule.",
      clientId: clients[i]?.id ?? "", leadId: lead.id, owner: lead.owner, value: 8500 + i * 4750,
      due: at(i - 2), followup: i < 5 && status !== "Won" && status !== "Lost" ? at(i - 1) : "",
      closed: status === "Won" || status === "Lost" ? at(-6 + i % 4) : "",
    };
  });
  const campaignNames = ["Studio showreel launch", "Brand film search campaign", "Agency referral programme", "Production open house", "LinkedIn case studies", "Website enquiry campaign"];
  const campaigns: Campaign[] = campaignNames.map((title, i) => {
    const source = ["Instagram", "Google Ads", "Referral", "Event", "LinkedIn", "Website"][i];
    return {
      kind: "campaign", id: "campaign-" + i, title, created: at(-35 + i * 3), date: at(-30 + i * 6), due: at(15 + i * 3),
      status: i < 3 ? "Running" : i === 3 ? "Completed" : "Planned", source, owner: owners[i % 4],
      budget: 4000 + i * 1800, spend: i < 4 ? 2500 + i * 900 : 0,
      leadIds: i < 4 ? seed.filter((lead) => lead.source === source).slice(0, 12).map((lead) => lead.id) : [],
      notes: "Track qualified enquiries and update actual spend weekly.",
    };
  });
  const projects: Project[] = clients.slice(0, 6).map((client, i) => ({
    kind: "project", id: "project-" + i, title: client.title + " production", created: at(-19 + i), clientId: client.id, owner: owners[i % 4],
    date: at(-15 + i), due: at(i * 4 - 1), status: i === 4 ? "On hold" : i === 5 ? "Completed" : "In progress",
    notes: "Confirm the final delivery schedule with the client.",
    tasks: ["Approve creative brief", "Schedule production", "Deliver final assets"].map((title, j) => ({
      id: "task-" + i + "-" + j, title, owner: owners[(i + j) % 4], due: at(i * 4 + j - 4), done: i === 5 || j < (i % 2 + 1),
    })),
  }));
  const quotes: Quote[] = clients.map((client, i) => ({
    kind: "quote", id: "quote-" + i, number: "QT-" + String(1001 + i), title: client.title + " production proposal", created: at(-20 + i), updated: at(-10 + i),
    date: at(-14 + i), due: at(6 + i), status: i < 4 ? "Accepted" : i < 7 ? "Sent" : "Draft", clientId: client.id, dealId: "deal-" + i,
    lines: [
      { id: "quote-" + i + "-0", description: "Production day", quantity: 1 + i % 3, price: 7500 },
      { id: "quote-" + i + "-1", description: "Post-production and delivery", quantity: 1, price: 2400 + 300 * i },
    ], notes: "Includes one revision round. Additional scope subject to approval.",
  }));
  const invoices: Invoice[] = quotes.slice(0, 4).map((quote, i) => ({
    kind: "invoice", id: "invoice-" + i, quoteId: quote.id, number: "INV-" + String(1001 + i), title: quote.title,
    created: at(-12 + i), date: at(-11 + i), due: at(i * 4 - 5), status: "Issued", clientId: quote.clientId, lines: quote.lines,
    payments: i < 2 ? [{ id: "payment-" + i, date: at(-4 + i), amount: i ? 6000 : total(quote), reference: "Bank transfer" }] : [],
    notes: "Please include the invoice number in the transfer reference.",
  }));
  return { records: [...deals, ...campaigns, ...clients, ...projects, ...quotes, ...invoices], targets: Object.fromEntries(owners.slice(0, 4).map((name, i) => [name, 45000 + i * 5000])), read: [], users: seedUsers() };
}

export function upsert(data: CRMData, record: CRMRecord): CRMData {
  return { ...data, records: data.records.some((item) => item.id === record.id)
    ? data.records.map((item) => item.id === record.id ? record : item)
    : [record, ...data.records] };
}

export function nextNumber(records: CRMRecord[], kind: "quote" | "invoice") {
  const prefix = kind === "quote" ? "QT-" : "INV-";
  const max = Math.max(1000, ...byKind(records, kind).map((record) => Number(record.number.split("-").at(-1)) || 0));
  return prefix + (max + 1);
}

export function invoiceFromQuote(data: CRMData, quote: Quote, today: string): Invoice | undefined {
  if (quote.status !== "Accepted") return;
  const existing = byKind(data.records, "invoice").find((item) => item.quoteId === quote.id);
  if (existing) return existing;
  return {
    kind: "invoice", id: crypto.randomUUID(), number: nextNumber(data.records, "invoice"), title: quote.title, created: today,
    date: today, due: offsetDate(today, 15), status: "Draft", clientId: quote.clientId, quoteId: quote.id,
    lines: quote.lines.map((line) => ({ ...line })), notes: "", payments: [],
  };
}

export function clientFromLead(data: CRMData, lead: Lead, today: string): Client {
  const existing = byKind(data.records, "client").find((item) => item.leadId === lead.id || Boolean(lead.email) && item.email.toLowerCase() === lead.email.toLowerCase());
  return existing ?? {
    kind: "client", id: crypto.randomUUID(), title: lead.company || lead.name, created: today, status: "Onboarding",
    leadId: lead.id, contact: lead.name, email: lead.email, phone: lead.phone, owner: lead.owner,
    followup: "", notes: lead.requirement, log: [],
  };
}

export const channels = [...sources];
