---
layout: project
title: "Multi-tenant B2B SaaS Platform"
short_title: "FULLSTACK SAAS"
image: "/assets/img/saas-multitenant.webp"
version: "v2.0.0"
status: "LIVE"
metric1_label: "Tenants"
metric1_val: "120+ Active"
metric2_label: "Backend"
metric2_val: "Node.js / PostgreSQL"
align: left
lang: en
order: 3
category: fullstack
---
A SaaS platform only scales when architecture enforces boundaries. This project delivered a fullstack multi-tenant B2B platform with strict tenant isolation, role-based access, subscription billing, and an operational admin console. It allowed enterprise clients to onboard quickly without compromising data safety, auditability, or product performance.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

In the early stages of the platform, tenant isolation was managed logically directly inside the application layer, relying on developers manually appending a `WHERE tenant_id = x` clause to every SQL query. This approach depended entirely on human memory and developer discipline. As the team and feature delivery speed scaled, operational chaos quickly emerged: a single forgotten filter in a complex reporting endpoint led to a temporary cross-tenant data leak, where one customer could view user names belonging to a competitor. In addition, database schema migrations required complex, manual scripting, and we lacked a structured role-based access control (RBAC) matrix or integrated subscription billing, creating constant friction and risking the trust of high-value enterprise accounts.

To establish a bulletproof architecture, we defined three vital technical terms in the multi-tenant domain:
*   **Multi-tenancy:** A software architecture pattern where a single physical instance of an application serves multiple distinct customers (tenants), sharing infrastructure (compute and database) while ensuring logical data separation.
*   **Row-Level Security (RLS):** A native PostgreSQL security feature that enables database administrators to define granular access control policies directly on database tables, dynamically filtering which rows are visible or modifiable by a specific database session.
*   **Tenant Context:** The metadata payload representing the currently active tenant's identity, role hierarchy, and subscription constraints. It is resolved from incoming HTTP requests and propagated transparently across the backend execution chain.

### 2. Understand: The Modern Apartment Building Analogy

To explain multi-tenant architecture in a simple, high-end way, consider the **analogy of an elegant modern apartment building**.

Instead of building a separate, standalone house from scratch for every single tenant family that moves in—which represents a single-tenant database-per-client model that is incredibly expensive, slow to provision, and highly inefficient to maintain—everyone shares a single, robust centralized infrastructure: the foundation, the steel framing, the common elevator, and the main plumbing lines (representing the shared database server and cluster). However, each family holds its own high-security door lock with a unique key (the JWT authentication token and the PostgreSQL RLS policy). Under no circumstances can a tenant use their key to open a neighbor's door, not even by accident. The physical walls of the building guarantee absolute privacy and noise isolation, while the building supervisor (the Admin Console) tracks electricity or water consumption (billing metrics) without ever violating the family's private space.

### 3. Analyze: The Technical Flow and Architecture

The platform's data flow guarantees that every HTTP request passes through a rigorous identity validation boundary before interacting with the database.

Here are the original architectural diagrams mapping these operational boundaries:

```plantuml
@startuml
!option handwritten true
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
Resolver --> DB : Scoped Queries
@enduml
```

The flow begins when a user acts in the React frontend. The request hits the API Gateway, where the Tenant Resolver middleware verifies the JWT, sets the tenant identity in the Postgres session, and Postgres RLS automatically constraints the database query.

```plantuml
@startuml
!option handwritten true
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

The control plane exposes auxiliary services for RBAC role verification and billing synchronization, consolidating administrative control in a secure, tenant-agnostic Admin Portal.

```plantuml
@startuml
!option handwritten true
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

This structural separation ensures that tenant boundaries are hardcoded into the platform's core architecture—from API endpoints down to storage persistence, backed by automated audit logging.

### 4. Apply: The Implementation and Real Code

To enforce bank-grade security without adding boilerplate to everyday backend code, we coupled an Express.js context-resolver middleware with a native PostgreSQL Row-Level Security (RLS) policy.

Below is the complete Node.js middleware configuration alongside the SQL DDL script required to configure the database:

```javascript
// tenantMiddleware.js
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

// Initialize the PostgreSQL connection pool
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

/**
 * Express middleware to resolve tenant context from a JWT
 * and bind the tenant ID to the active PostgreSQL database transaction.
 */
async function tenantContextResolver(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or malformed authorization header' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // Verify JWT payload signature using the platform's secret key
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Extract metadata from decoded token
    const tenantId = decoded.tenant_id;
    const userId = decoded.user_id;
    const userRole = decoded.role;

    if (!tenantId) {
      return res.status(403).json({ error: 'Tenant context missing in authentication token' });
    }

    // Attach resolved values to the request object for downstream route handlers
    req.tenant = {
      id: tenantId,
      userId: userId,
      role: userRole
    };

    // Acquire a database client from the pool to scope the transactional RLS context
    const client = await pool.connect();
    
    try {
      // Start database transaction
      await client.query('BEGIN');
      
      // Inject tenant ID into the transaction session variable 'app.current_tenant_id'
      // PostgreSQL Row-Level Security policies will automatically evaluate this variable.
      await client.query('SELECT set_config($1, $2, $3)', ['app.current_tenant_id', tenantId, true]);
      
      // Attach the configured database client to the request context
      req.dbClient = client;

      // Intercept Express response to automatically commit transaction and release the client
      const originalSend = res.send;
      res.send = function (...args) {
        client.query('COMMIT')
          .then(() => client.release())
          .catch((err) => {
            console.error('Failed to commit transaction:', err);
            client.release();
          });
        return originalSend.apply(res, args);
      };

      next();
    } catch (dbError) {
      await client.query('ROLLBACK');
      client.release();
      throw dbError;
    }
  } catch (error) {
    console.error('Tenant resolution failure:', error);
    return res.status(403).json({ error: 'Access denied: Invalid or expired token' });
  }
}

module.exports = { tenantContextResolver };
```

To active isolation in the persistence layer, we run the following database DDL scripts to enable RLS and build the isolation policy:

```sql
-- PostgreSQL DDL and Row-Level Security (RLS) Setup

-- 1. Create a business-critical table
CREATE TABLE tenant_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row-Level Security on the table explicitly
ALTER TABLE tenant_documents ENABLE ROW LEVEL SECURITY;

-- 2. Create the row isolation policy for SELECT, INSERT, UPDATE, and DELETE actions
-- It compares the 'tenant_id' column of every row against the 'app.current_tenant_id' session parameter.
CREATE POLICY tenant_isolation_policy ON tenant_documents
    FOR ALL
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Implementation example in an Express route controller:
--
-- app.get('/api/documents', tenantContextResolver, async (req, res) => {
--   try {
--     // The query does not require a manual tenant_id filter. RLS handles it dynamically.
--     const result = await req.dbClient.query('SELECT * FROM tenant_documents');
--     res.json(result.rows);
--   } catch (err) {
--     res.status(500).json({ error: err.message });
--   }
-- });
```

### 5. Evaluate: Critical Decisions and Quantified Impact

We evaluated multiple strategies when designing tenant boundaries:
*   **Database-per-Tenant vs. Shared Database with RLS:** A database-per-tenant architecture was rejected due to heavy maintenance overhead during schema migrations and high baseline cloud hosting fees. A shared-database model backed by Postgres RLS offered absolute logical isolation with minimal footprint.
*   **Application-Level Where Clause vs. Database RLS:** Restricting data only in application queries left a large risk of human oversight. Pushing isolation rules down to PostgreSQL RLS guaranteed that data remains completely sealed by default, protecting us from junior developer oversight.

**Quantified Business Impact:**
*   **Cross-Tenant Data Exposure Incidents:** Reduced to exactly **0%** since RLS deployment.
*   **Tenant Provisioning Velocity:** Sped up from **24 hours down to less than 5 seconds**, enabling real-time, automated trial setups.
*   **Cloud Infrastructure Cost Reduction:** Achieved a **45%** reduction in hosting fees by consolidating hundreds of tenants onto a single, high-density PostgreSQL cluster with automatic horizontal scaling.

### 6. Create: The Foundation for Innovation and Scalability

Having a rigorous, automated tenant boundary unlocked key strategic options for future product growth:
*   **Federated Business Intelligence:** Creating cross-tenant analytics pipelines using anonymized data aggregates to build performance-forecasting features for customers.
*   **Transparent Database Sharding:** The standard presence of the `tenant_id` column as a partition key means we can transition seamlessly to a sharded PostgreSQL cluster (like Citus) as scale spikes, without rewrites in application logic.
*   **Architectural Lessons Learned:**
    1. B2B enterprise security boundaries should never rely on developers writing manual SQL filters; security must be enforced by the storage layer by design.
    2. Tenant identity is a core domain concept that must be propagated cleanly at all execution levels.
    3. Proper tracking of metrics and resource usage by tenant is crucial to diagnose "noisy neighbor" scenarios and ensure API rate-limits are applied fairly.
