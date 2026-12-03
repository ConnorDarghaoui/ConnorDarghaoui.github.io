---
layout: project
title: "Multi-tenant B2B SaaS Platform"
short_title: "Fullstack SaaS"
image: "/assets/img/diagrams/saas-multitenant.png"
status: "LIVE"
metric1_label: "Tenants"
metric1_val: "120+ Active"
metric2_label: "Backend"
metric2_val: "Node.js / PostgreSQL"
align: left
lang: en
order: 4
category: fullstack
---
A fullstack B2B SaaS platform where tenant isolation is enforced by the database, not by developer discipline. PostgreSQL Row-Level Security, JWT-resolved tenant context, RBAC, and subscription billing let 120+ tenants share one cluster with zero cross-tenant leaks — and onboarding dropped from 24 hours to under 5 seconds.
<!--more-->

### Context

Early on, isolation lived in the application layer: every query needed a hand-written `WHERE tenant_id = x`. It worked until it didn't — one forgotten filter in a reporting endpoint leaked one customer's user names to a competitor. On top of that, schema migrations were manual, and there was no structured RBAC or billing. For enterprise accounts, that's an unacceptable trust risk.

The mandate: make it impossible to see another tenant's data even if a developer forgets the filter.

### Approach

Every request carries a JWT; a resolver sets the tenant identity into the Postgres session, and RLS scopes every query automatically.

**Request path:** React → API gateway → tenant resolver → RLS-scoped query.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Tenant User" as User
node "Web App\n(React)" as Web
node "API Gateway" as API
node "Tenant Resolver\n(JWT + Org Context)" as Resolver
database "PostgreSQL\n(Row-Level Security)" as DB

User --> Web
Web --> API
API --> Resolver
Resolver --> DB : Scoped queries
@enduml
```

**Control plane:** auth/RBAC, billing, and audit sit alongside, feeding a tenant-agnostic admin console.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Auth Service" as Auth
node "RBAC Engine" as RBAC
node "Billing Service\n(Plans, Invoices)" as Billing
node "Admin Portal" as Admin

Auth --> RBAC : Evaluate permissions
RBAC --> Admin : Feature access matrix
Billing --> Admin : Usage + subscription status
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "B2B SaaS Control Plane" {
  [Client Web App] --> [API Layer]
  [API Layer] --> [Tenant Context Service]
  [API Layer] --> [RBAC + Auth]
  [API Layer] --> [Billing + Subscriptions]
  [API Layer] --> [Audit Trail Service]

  [Tenant Context Service] --> [PostgreSQL RLS]
  [RBAC + Auth] --> [Admin Console]
  [Billing + Subscriptions] --> [Finance Reports]
}
@enduml
```

### Implementation

An Express middleware verifies the JWT and binds the tenant id to the transaction via `set_config`. From there, application queries carry no tenant filter at all — the database enforces it:

```javascript
async function tenantContextResolver(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  const { tenant_id, user_id, role } = jwt.verify(token, process.env.JWT_SECRET);
  if (!tenant_id) return res.status(403).json({ error: "Missing tenant context" });

  req.tenant = { id: tenant_id, userId: user_id, role };
  const client = await pool.connect();
  await client.query("BEGIN");
  // RLS policies read this session variable to scope every row
  await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenant_id]);
  req.dbClient = client;

  const send = res.send;                 // commit + release when the response goes out
  res.send = (...a) => { client.query("COMMIT").finally(() => client.release()); return send.apply(res, a); };
  next();
}
```

The actual isolation lives in the RLS policy — the last line of defense, independent of any application code:

```sql
ALTER TABLE tenant_documents ENABLE ROW LEVEL SECURITY;

-- Every row's tenant_id must match the session variable set by the middleware,
-- for SELECT/INSERT/UPDATE/DELETE alike. No app-level filter can bypass this.
CREATE POLICY tenant_isolation ON tenant_documents
    FOR ALL
    USING      (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### Trade-offs

- **Shared database + RLS over database-per-tenant.** Database-per-tenant means heavy migration overhead and high baseline cost; shared + RLS gives logical isolation at a fraction of the footprint.
- **Database RLS over application-level filters.** Pushing the rule into Postgres means a missing `WHERE` clause — or a junior dev's mistake — can't leak data; it's sealed by default.

### Results

- **Cross-tenant data exposure: 0%** since RLS shipped.
- **Tenant provisioning: 24 hours → under 5 seconds** (logical setup, no dedicated infra).
- **45% lower hosting cost** by packing 120+ tenants onto one high-density cluster.

### What it enabled

A guaranteed `tenant_id` boundary makes the next moves safe: federated BI over anonymized cross-tenant aggregates, and transparent horizontal sharding (e.g. Citus) using `tenant_id` as the distribution key — with no application rewrite.
