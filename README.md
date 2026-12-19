# Neoo Search FZE CRM

This Next.js demo includes the eight CRM modules with sample records.

```bash
npm install
npm run dev
```

Open [localhost:3000](http://localhost:3000).

The workspace uses the Dashboard v64 shell and appearance controls. Use the side rail to switch themes and palettes, or press Ctrl+K or Cmd+K to search pages and records.

- **Leads** captures enquiries, tracks conversion and activity, and schedules follow-ups.
- **Sales** tracks opportunities, follow-ups, monthly targets, and wins. Closing a linked opportunity as won converts the lead and creates a client record when needed.
- **Marketing** tracks campaign plans, budget, spend, linked leads, and conversions.
- **Clients** keeps contacts, onboarding, communication logs, and related project and billing history.
- **Projects** tracks assigned tasks, deadlines, and completion.
- **Billing** manages quotations, line items, invoices, and payments in AED. Open an accepted quotation to draft or reopen its invoice.
- **Reports** summarises lead conversion, sales, marketing, client acquisition, project status, revenue, and payments.
- **Notifications** gathers assignment updates, scheduled follow-ups, project deadlines, and payment reminders in the app.

The **Users** section of the super admin workspace manages user profiles, role defaults, and per-module permissions. User profiles and permissions are saved for the demo. Staff sign-in and account-based access enforcement are deferred.

Records persist in local storage for the same browser profile and address. Clearing site data restores the sample workspace. Reminders and payments are tracked locally. The app requires no database, account setup, or external service.
