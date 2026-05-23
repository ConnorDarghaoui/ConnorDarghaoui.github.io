---
layout: project
title: "Plataforma SaaS B2B Multi-tenant"
short_title: "FULLSTACK SAAS"
image: "/assets/img/saas-multitenant.webp"
version: "v2.0.0"
status: "LIVE"
metric1_label: "Tenants"
metric1_val: "120+ Activos"
metric2_label: "Backend"
metric2_val: "Node.js / PostgreSQL"
align: left
lang: es
order: 3
category: fullstack
---
Una plataforma SaaS solo escala cuando la arquitectura impone límites claros. Este proyecto entregó una solución fullstack B2B multi-tenant con aislamiento estricto por cliente, control de acceso por roles, billing por suscripción y consola administrativa operativa. Permitió incorporar cuentas enterprise rápidamente sin comprometer seguridad de datos, trazabilidad ni rendimiento.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

En las etapas iniciales de la plataforma, el aislamiento de inquilinos (tenants) se gestionaba de forma lógica directamente en la capa de aplicación, agregando una cláusula `WHERE tenant_id = x` manual en cada consulta SQL. Esta estrategia dependía por completo de la memoria y la disciplina de los desarrolladores. Con el crecimiento del equipo y la velocidad de entrega, el caos operativo no tardó en aparecer: una sola consulta omitida en un endpoint de reportes provocó una fuga temporal de datos donde un cliente pudo visualizar nombres de usuarios de un inquilino competidor. Asimismo, las migraciones de bases de datos requerían scripts manuales complejos y no existía un sistema estructurado de control de acceso ni trazabilidad de suscripciones, lo que generaba fricción continua y ponía en riesgo la confianza de clientes enterprise.

Para cimentar una arquitectura robusta, definimos tres términos técnicos esenciales del dominio multitenant:
*   **Multi-tenancy (Arquitectura Multinquilino):** Un principio de diseño de software donde una única instancia de la aplicación atiende a múltiples clientes (inquilinos), compartiendo recursos físicos como el servidor y la base de datos, pero garantizando el aislamiento absoluto de los datos lógicos de cada uno.
*   **Row-Level Security - RLS (Seguridad a Nivel de Fila):** Una característica nativa del motor de base de datos PostgreSQL que permite definir políticas de seguridad en tablas para filtrar qué filas son visibles o modificables por un usuario de base de datos específico en función de variables de contexto.
*   **Contexto del Tenant (Tenant Context):** La información de identidad, límites y configuración del inquilino activo que se extrae en cada petición entrante HTTP y se propaga de manera transparente durante el ciclo de vida de la ejecución del hilo o transacción en el backend.

### 2. Comprender: La Analogía del Edificio de Apartamentos Moderno

Para explicar la arquitectura multi-tenant de forma clara, podemos recurrir a la **analogía de un elegante edificio de apartamentos moderno**.

En lugar de construir una casa individual e independiente desde cero para cada familia que llega a vivir (lo que equivaldría a una arquitectura de base de datos separada por cliente, sumamente costosa, lenta de aprovisionar e ineficiente), todos los residentes comparten una misma infraestructura central: los cimientos, la estructura del edificio, el ascensor y las tuberías principales de plomería (que representan la base de datos compartida y los servidores comunes). Sin embargo, cada familia posee su propia puerta blindada con una llave de alta seguridad única (el token JWT de autenticación y las políticas RLS de PostgreSQL). Bajo ninguna circunstancia un residente puede usar su llave para ingresar al apartamento de un vecino, ni siquiera por accidente. Las paredes físicas del edificio garantizan privacidad y aislamiento absoluto de los espacios individuales, mientras que el administrador del edificio (la Consola Admin) supervisa el consumo total de agua o electricidad (métricas de billing) sin violar jamás la intimidad de ningún hogar.

### 3. Analizar: El Flujo Técnico y la Arquitectura

El flujo de información de la plataforma garantiza que cada petición pase por una capa rigurosa de validación de identidad antes de tocar la base de datos.

A continuación se presentan los diagramas de arquitectura originales del sistema que ilustran este proceso:

```plantuml
@startuml
!option handwritten true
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

El flujo técnico inicia cuando el usuario realiza una acción en la interfaz web de React. La petición viaja al API Gateway, donde el middleware de resolución de tenant (Tenant Resolver) descifra el JWT, inyecta el `tenant_id` en la sesión de la base de datos y la política RLS en PostgreSQL restringe la consulta al scope de la organización automáticamente.

```plantuml
@startuml
!option handwritten true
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

El plano de control de negocio expone servicios modulares para la validación de roles de usuario (RBAC) y la sincronización financiera de suscripciones mediante Billing, consolidando la información de valor en una consola unificada para los administradores.

```plantuml
@startuml
!option handwritten true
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

Esta modularidad asegura que los límites del tenant estén integrados en la columna vertebral de la plataforma: desde la API hasta la persistencia física en PostgreSQL, con pistas de auditoría inmutables en cada transacción sensible de negocio.

### 4. Aplicar: La Implementación y el Código Real

Para implementar esta seguridad de grado bancario sin sobrecargar a los desarrolladores, acoplamos un middleware en Node.js que extrae de forma segura el contexto del tenant a partir del JWT, y lo asociamos directamente con una política nativa de seguridad a nivel de fila (RLS) en PostgreSQL.

A continuación se expone el código funcional completo del middleware en Express.js y la secuencia de comandos SQL necesarios para la base de datos:

```javascript
// tenantMiddleware.js
const jwt = require('jsonwebtoken');
const { Pool } = require('pg');

// Configuración del pool de conexión a PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

/**
 * Middleware para resolver el contexto del tenant desde el token JWT
 * y configurar la variable de sesión en la transacción de PostgreSQL.
 */
async function tenantContextResolver(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticación faltante o con formato inválido' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // Verificar y decodificar el token JWT usando la firma secreta de la plataforma
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Extraer datos del payload del JWT
    const tenantId = decoded.tenant_id;
    const userId = decoded.user_id;
    const userRole = decoded.role;

    if (!tenantId) {
      return res.status(403).json({ error: 'Contexto de tenant no encontrado en el token' });
    }

    // Adjuntar la información resuelta a la solicitud HTTP para uso de las rutas hijas
    req.tenant = {
      id: tenantId,
      userId: userId,
      role: userRole
    };

    // Obtener un cliente del pool para ejecutar la transacción con scoping de RLS
    const client = await pool.connect();
    
    try {
      // Iniciar transacción de base de datos
      await client.query('BEGIN');
      
      // Configurar la variable local 'app.current_tenant_id' en la transacción actual.
      // Esta variable será evaluada por las políticas de Row-Level Security en PostgreSQL.
      await client.query('SELECT set_config($1, $2, $3)', ['app.current_tenant_id', tenantId, true]);
      
      // Adjuntar el cliente de base de datos configurado a la solicitud
      req.dbClient = client;

      // Interceptar la respuesta de Express para liberar el cliente y hacer commit al finalizar la petición
      const originalSend = res.send;
      res.send = function (...args) {
        client.query('COMMIT')
          .then(() => client.release())
          .catch((err) => {
            console.error('Error al hacer COMMIT de la transacción:', err);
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
    console.error('Error en la resolución del tenant:', error);
    return res.status(403).json({ error: 'Acceso denegado: Token inválido o expirado' });
  }
}

module.exports = { tenantContextResolver };
```

Para activar el aislamiento a nivel de base de datos, ejecutamos los siguientes comandos DDL en PostgreSQL para crear la política RLS que interactúa con la sesión definida en el middleware:

```sql
-- DDL y Políticas de Row-Level Security (RLS) en PostgreSQL

-- 1. Creación de la tabla de documentos de negocio
CREATE TABLE tenant_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Habilitar explícitamente Row Level Security en la tabla
ALTER TABLE tenant_documents ENABLE ROW LEVEL SECURITY;

-- 2. Creación de la política RLS para controlar las consultas SELECT, INSERT, UPDATE y DELETE
-- Compara el 'tenant_id' de cada fila con la variable de sesión 'app.current_tenant_id' inyectada por el middleware.
CREATE POLICY tenant_isolation_policy ON tenant_documents
    FOR ALL
    USING (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid)
    WITH CHECK (tenant_id = NULLIF(current_setting('app.current_tenant_id', true), '')::uuid);

-- 3. Ejemplo práctico de inserción y consulta en el controlador de Express:
--
-- app.get('/api/documents', tenantContextResolver, async (req, res) => {
--   try {
--     // El SELECT no requiere filtro manual de 'tenant_id'. La política RLS lo hace por nosotros de manera inmutable.
--     const result = await req.dbClient.query('SELECT * FROM tenant_documents');
--     res.json(result.rows);
--   } catch (err) {
--     res.status(500).json({ error: err.message });
--   }
-- });
```

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

Durante el diseño de la plataforma, evaluamos diversas alternativas de aislamiento:
*   **Base de Datos por Inquilino vs. Esquema Compartido con RLS:** La arquitectura de base de datos física independiente para cada cliente se descartó debido a los costos prohibitivos de infraestructura y la complejidad para realizar actualizaciones de esquemas a gran escala. La combinación de base de datos compartida y RLS en PostgreSQL ofreció el equilibrio perfecto entre aislamiento absoluto y alta eficiencia en la densidad de inquilinos.
*   **Middleware a Nivel de Aplicación vs. RLS en BD:** Confiar el aislamiento únicamente al código de Express.js presentaba un alto riesgo de error humano. Delegar la última línea de defensa a PostgreSQL mediante RLS garantizó que incluso una consulta mal estructurada por un desarrollador Junior jamás exponga datos ajenos.

**Métricas de Negocio Cuantificables:**
*   **Tasa de Fugas de Datos Cross-Tenant:** Reducida a exactamente **0%** desde la implementación de las políticas RLS.
*   **Eficiencia de Onboarding de Nuevos Clientes:** Reducción del tiempo de aprovisionamiento de **24 horas a menos de 5 segundos** al automatizar la creación lógica del tenant en lugar de levantar infraestructura dedicada.
*   **Reducción en Costos de Infraestructura Cloud:** Ahorro del **45%** mensual gracias a la alta densidad de inquilinos compartiendo un único servidor de base de datos optimizado y con auto-escalado lógico.

### 6. Crear: La Fundación para la Innovación y Escalabilidad

La base multi-tenant unificada no solo protegió el negocio; estableció los cimientos para funcionalidades de escalabilidad avanzada:
*   **Motor de Inteligencia de Negocio Federado:** Capacidad para ejecutar análisis globales anonimizados sobre patrones de uso agregados entre inquilinos para entrenar modelos de optimización de flujos de trabajo sin cruzar datos confidenciales.
*   **Arquitectura de Sharding Transparente:** La presencia ineludible del `tenant_id` como clave de distribución física permitirá, en fases de hiper-crecimiento, fragmentar la base de datos de manera horizontal a través de múltiples clústeres físicos de PostgreSQL sin alterar una sola línea de lógica de negocio.
*   **Lecciones de Arquitectura:**
    1. El aislamiento de datos de clientes corporativos nunca debe recaer en la disciplina del desarrollador; debe imponerse a nivel de motor de datos por diseño.
    2. La identidad del tenant debe ser tratada como un ciudadano de primera clase en toda la pila de llamadas del sistema.
    3. Monitorear activamente las métricas de uso y rendimiento por inquilino es clave para anticipar problemas de "vecino ruidoso" (noisy neighbor) y garantizar la equidad de recursos en la nube.
