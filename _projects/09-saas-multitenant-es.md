---
layout: project
title: "Plataforma SaaS B2B Multi-tenant"
short_title: "Fullstack SaaS"
image: "/assets/img/diagrams/saas-multitenant.png"
status: "LIVE"
metric1_label: "Tenants"
metric1_val: "120+ Activos"
metric2_label: "Backend"
metric2_val: "Node.js / PostgreSQL"
align: left
lang: es
order: 4
category: fullstack
---
Una plataforma SaaS B2B fullstack donde el aislamiento entre tenants lo impone la base de datos, no la disciplina del desarrollador. Row-Level Security de PostgreSQL, contexto de tenant resuelto por JWT, RBAC y billing por suscripción permiten que 120+ tenants compartan un solo clúster con cero fugas cruzadas — y el onboarding bajó de 24 horas a menos de 5 segundos.
<!--more-->

### Contexto

Al inicio, el aislamiento vivía en la capa de aplicación: cada query necesitaba un `WHERE tenant_id = x` escrito a mano. Funcionó hasta que no: un filtro olvidado en un endpoint de reportes filtró los nombres de usuario de un cliente a un competidor. Encima, las migraciones de esquema eran manuales y no había RBAC estructurado ni billing. Para cuentas enterprise, eso es un riesgo de confianza inaceptable.

El mandato: hacer imposible ver los datos de otro tenant incluso si un desarrollador olvida el filtro.

### Enfoque

Cada petición lleva un JWT; un resolver inyecta la identidad del tenant en la sesión de Postgres, y RLS acota cada query automáticamente.

**Camino de la petición:** React → API gateway → resolver de tenant → query acotada por RLS.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Usuario Tenant" as User
node "Web App\n(React)" as Web
node "API Gateway" as API
node "Tenant Resolver\n(JWT + Contexto Org)" as Resolver
database "PostgreSQL\n(Row-Level Security)" as DB

User --> Web
Web --> API
API --> Resolver
Resolver --> DB : Consultas con scope
@enduml
```

**Plano de control:** auth/RBAC, billing y auditoría acompañan, alimentando una consola admin agnóstica al tenant.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Auth Service" as Auth
node "Motor RBAC" as RBAC
node "Billing Service\n(Planes, Facturas)" as Billing
node "Portal Admin" as Admin

Auth --> RBAC : Evalúa permisos
RBAC --> Admin : Matriz de acceso
Billing --> Admin : Uso + estado de suscripción
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Plano de Control SaaS B2B" {
  [Cliente Web] --> [Capa API]
  [Capa API] --> [Servicio de Contexto Tenant]
  [Capa API] --> [RBAC + Auth]
  [Capa API] --> [Billing + Suscripciones]
  [Capa API] --> [Servicio de Auditoría]

  [Servicio de Contexto Tenant] --> [PostgreSQL RLS]
  [RBAC + Auth] --> [Consola Admin]
  [Billing + Suscripciones] --> [Reportes Financieros]
}
@enduml
```

### Implementación

Un middleware de Express verifica el JWT y ata el tenant id a la transacción vía `set_config`. A partir de ahí, las queries de la aplicación no llevan ningún filtro de tenant — lo impone la base de datos:

```javascript
async function tenantContextResolver(req, res, next) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  const { tenant_id, user_id, role } = jwt.verify(token, process.env.JWT_SECRET);
  if (!tenant_id) return res.status(403).json({ error: "Contexto de tenant faltante" });

  req.tenant = { id: tenant_id, userId: user_id, role };
  const client = await pool.connect();
  await client.query("BEGIN");
  // Las políticas RLS leen esta variable de sesión para acotar cada fila
  await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenant_id]);
  req.dbClient = client;

  const send = res.send;                 // commit + release cuando sale la respuesta
  res.send = (...a) => { client.query("COMMIT").finally(() => client.release()); return send.apply(res, a); };
  next();
}
```

El aislamiento real vive en la política RLS — la última línea de defensa, independiente de cualquier código de aplicación:

```sql
ALTER TABLE tenant_documents ENABLE ROW LEVEL SECURITY;

-- El tenant_id de cada fila debe coincidir con la variable de sesión que puso el middleware,
-- para SELECT/INSERT/UPDATE/DELETE por igual. Ningún filtro a nivel de app puede saltarse esto.
CREATE POLICY tenant_isolation ON tenant_documents
    FOR ALL
    USING      (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);
```

### Decisiones de diseño

- **Base de datos compartida + RLS en vez de base por tenant.** Base por tenant implica migraciones pesadas y costo base alto; compartida + RLS da aislamiento lógico con una fracción de la huella.
- **RLS en la base de datos en vez de filtros a nivel de aplicación.** Empujar la regla a Postgres significa que un `WHERE` faltante — o el error de un dev junior — no puede filtrar datos; está sellado por defecto.

### Resultados

- **Exposición de datos cross-tenant: 0%** desde que se implementó RLS.
- **Aprovisionamiento de tenant: 24 horas → menos de 5 segundos** (setup lógico, sin infra dedicada).
- **45% menos costo de hosting** al empacar 120+ tenants en un solo clúster de alta densidad.

### Qué habilitó

Un límite garantizado de `tenant_id` hace seguros los siguientes pasos: BI federado sobre agregados anonimizados entre tenants, y sharding horizontal transparente (ej. Citus) usando `tenant_id` como clave de distribución — sin reescribir la aplicación.
