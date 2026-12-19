"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@ui-sdk/react/button";
import { Input } from "@ui-sdk/react/input";
import { ShieldCheck } from "lucide-react";
import { Avatar, Choice } from "../leads/controls";
import { Badge, Drawer, Field, RecordTable, Stats } from "./ui";
import {
  accessLevels, hasOverrides, permissionModules, rolePermissions, roles, userStatuses, workspaceAdminId,
  type UserInput, type WorkspaceUser,
} from "./users-model";

export type UserSave = (input: UserInput, id?: string) => { error: string; field?: "name" | "email" } | undefined;

export function UsersPage({ users, open }: { users: WorkspaceUser[]; open: (id: string) => void }) {
  const rows = users.map((user) => ({ ...user, title: user.name }));
  const active = users.filter((user) => user.status === "Active").length;
  const custom = users.filter(hasOverrides).length;

  return <>
    <Stats label="User administration summary" items={[
      { label: "Workspace users", value: String(users.length), context: "All user profiles" },
      { label: "Active users", value: String(active), context: (users.length - active) + " inactive" },
      { label: "Custom access", value: String(custom), context: "Profiles with permission overrides" },
    ]} />
    <RecordTable title="User directory" rows={rows} open={open} search={(user) => [user.name, user.email, user.role].join(" ")}
      status={(user) => user.status} statuses={userStatuses} columns={[
        { title: "User", render: (user) => <span className="team-user"><Avatar name={user.name} tone={user.role === "Super Admin" ? "purple" : "blue"} /><span><strong>{user.name}</strong><small>{user.email}</small></span></span> },
        { title: "Role", render: (user) => user.role },
        { title: "Status", render: (user) => <Badge status={user.status} /> },
        { title: "Access", render: (user) => user.id === workspaceAdminId ? "Built-in administrator" : hasOverrides(user) ? "Custom permissions" : "Role defaults" },
      ]} />
  </>;
}

export function UserEditor({ user, save, close }: { user?: WorkspaceUser; save: UserSave; close: () => void }) {
  const [values, setValues] = useState<UserInput>(() => user ?? {
    name: "", email: "", role: "Sales Executive", status: "Active", permissions: rolePermissions("Sales Executive"),
  });
  const [error, setError] = useState<ReturnType<UserSave>>();
  const [dirty, setDirty] = useState(false);
  const [discard, setDiscard] = useState(false);
  const builtIn = user?.id === workspaceAdminId;
  const fullAccess = values.role === "Super Admin";

  function change(update: Partial<UserInput>) {
    setValues((current) => ({ ...current, ...update }));
    setError(undefined);
    setDirty(true);
  }

  function requestClose() {
    if (dirty) setDiscard(true);
    else close();
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (builtIn) return;
    const result = save(values, user?.id);
    if (result) {
      setError(result);
      if (result.field) event.currentTarget.querySelector<HTMLInputElement>("[name=" + result.field + "]")?.focus();
    }
  }

  return <Drawer title={builtIn ? "Workspace admin" : user ? "Edit user" : "Add user"}
    subtitle={builtIn ? "The built-in administrator has full workspace access." : "Set the user’s role and module permissions."} close={requestClose}>
    {discard && <div className="discard-banner user-discard" role="alert"><span>Discard unsaved changes?</span>
      <Button className="button button-outline" onClick={() => setDiscard(false)}>Keep editing</Button>
      <Button className="button button-danger" onClick={close}>Discard</Button></div>}
    <form className="crm-form" onSubmit={submit}>
      <Field label="Full name"><Input name="name" autoComplete="name" value={values.name} maxLength={120} required readOnly={builtIn} aria-invalid={error?.field === "name"} onValueChange={(name) => change({ name })} />
        {error?.field === "name" && <span className="form-error" role="alert">{error.error}</span>}</Field>
      <Field label="Email address"><Input name="email" type="email" autoComplete="email" value={values.email} maxLength={180} spellCheck={false} required readOnly={builtIn} aria-invalid={error?.field === "email"} onValueChange={(email) => change({ email })} />
        {error?.field === "email" && <span className="form-error" role="alert">{error.error}</span>}</Field>
      {builtIn ? <div className="user-super-access"><ShieldCheck size={18} aria-hidden="true" /><strong>Super Admin</strong><Badge status="Active" /></div> : <>
        <div className="crm-form-grid">
          <Choice label="Role" field options={roles} value={values.role} onChange={(role) => change({ role, permissions: rolePermissions(role) })} />
          <Choice label="Status" field options={userStatuses} value={values.status} onChange={(status) => change({ status })} />
        </div>
        <p className="user-access-help">Changing the role loads its default permissions.</p>
      </>}
      <section className="user-access" aria-labelledby="user-access-title">
        <div className="detail-heading"><h3 id="user-access-title">Module permissions</h3>
          {!fullAccess && <Button className="button button-text" onClick={() => change({ permissions: rolePermissions(values.role) })}>Reset to role defaults</Button>}
        </div>
        <p className="user-access-help">{fullAccess ? "Super Admin can manage every module." : "View allows reading records. Manage also allows changes."}</p>
        <ul className="user-access-list">{permissionModules.map(({ id, label }) => <li key={id}>
          <span>{label}</span>
          {fullAccess ? <strong className="status tone-green">Manage</strong> :
            <Choice label={label + " permission"} options={accessLevels} value={values.permissions[id]} onChange={(value) => change({ permissions: { ...values.permissions, [id]: value } })} />}
        </li>)}</ul>
      </section>
      {error && !error.field && <p className="form-error" role="alert">{error.error}</p>}
      <div className="inline-actions">
        <Button className="button button-outline" onClick={requestClose}>{builtIn ? "Close" : "Cancel"}</Button>
        {!builtIn && <Button className="button button-primary" type="submit">{user ? "Save changes" : "Add user"}</Button>}
      </div>
    </form>
  </Drawer>;
}
