export const roles = [
  "Super Admin", "Business Owner", "Sales Manager", "Sales Executive",
  "Marketing Manager", "Marketing Executive", "Project Manager",
] as const;

export const permissionModules = [
  { id: "leads", label: "Leads and follow-ups" },
  { id: "sales", label: "Sales" },
  { id: "marketing", label: "Marketing" },
  { id: "clients", label: "Clients" },
  { id: "projects", label: "Projects" },
  { id: "quotations", label: "Quotations" },
  { id: "invoices", label: "Invoices" },
  { id: "reports", label: "Reports and analytics" },
  { id: "notifications", label: "Notifications" },
  { id: "users", label: "User administration" },
] as const;
export const accessLevels = ["No access", "View", "Manage"] as const;
export const userStatuses = ["Active", "Inactive"] as const;

export type UserRole = (typeof roles)[number];
export type AccessLevel = (typeof accessLevels)[number];
export type PermissionModule = (typeof permissionModules)[number]["id"];
export type UserStatus = (typeof userStatuses)[number];
export type Permissions = Record<PermissionModule, AccessLevel>;
export type UserInput = { name: string; email: string; role: UserRole; status: UserStatus; permissions: Permissions };
export type WorkspaceUser = UserInput & { id: string };
export const workspaceAdminId = "workspace-admin";

const grants: Record<Exclude<UserRole, "Super Admin">, Partial<Permissions>> = {
  "Business Owner": { leads: "Manage", sales: "Manage", marketing: "Manage", clients: "Manage", projects: "Manage", quotations: "Manage", invoices: "Manage", reports: "View", notifications: "Manage" },
  "Sales Manager": { leads: "Manage", sales: "Manage", clients: "Manage", quotations: "Manage", invoices: "View", reports: "View", notifications: "View" },
  "Sales Executive": { leads: "Manage", sales: "Manage", clients: "View", quotations: "Manage", notifications: "View" },
  "Marketing Manager": { leads: "Manage", marketing: "Manage", reports: "View", notifications: "View" },
  "Marketing Executive": { leads: "View", marketing: "Manage", notifications: "View" },
  "Project Manager": { projects: "Manage", clients: "View", notifications: "View" },
};

export function rolePermissions(role: UserRole): Permissions {
  return Object.fromEntries(permissionModules.map(({ id }) => [id, role === "Super Admin" ? "Manage" : grants[role][id] ?? "No access"])) as Permissions;
}

export function hasOverrides(user: WorkspaceUser) {
  const defaults = rolePermissions(user.role);
  return permissionModules.some(({ id }) => user.permissions[id] !== defaults[id]);
}

export function seedUsers(): WorkspaceUser[] {
  const users: { id: string; name: string; email: string; role: UserRole }[] = [
    { id: workspaceAdminId, name: "Workspace Admin", email: "admin@example.com", role: "Super Admin" },
    { id: "demo-riya", name: "Riya Mehta", email: "riya.mehta@example.com", role: "Sales Manager" },
    { id: "demo-arjun", name: "Arjun Kapoor", email: "arjun.kapoor@example.com", role: "Sales Executive" },
    { id: "demo-sana", name: "Sana Patel", email: "sana.patel@example.com", role: "Marketing Manager" },
    { id: "demo-nikhil", name: "Nikhil Rao", email: "nikhil.rao@example.com", role: "Project Manager" },
  ];
  return users.map((user) => ({ ...user, status: "Active", permissions: rolePermissions(user.role) }));
}

export function saveWorkspaceUser(users: WorkspaceUser[], input: UserInput, id: string):
  { users: WorkspaceUser[] } | { error: string; field?: "name" | "email" } {
  if (id === workspaceAdminId) return { error: "The built-in workspace admin cannot be changed." };

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name) return { error: "Enter the user’s full name.", field: "name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address.", field: "email" };
  if (users.some((user) => user.id !== id && user.email.toLowerCase() === email)) {
    return { error: "A user with this email already exists.", field: "email" };
  }

  const user: WorkspaceUser = {
    ...input, id, name, email,
    permissions: input.role === "Super Admin" ? rolePermissions(input.role) : { ...input.permissions },
  };
  return { users: users.some((item) => item.id === id) ? users.map((item) => item.id === id ? user : item) : [user, ...users] };
}
