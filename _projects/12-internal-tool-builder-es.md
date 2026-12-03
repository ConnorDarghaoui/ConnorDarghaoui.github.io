---
layout: project
title: "Constructor Dinámico de Herramientas Internas"
short_title: "Fullstack Low-Code"
image: "/assets/img/diagrams/tool-builder.png"
status: "PLATAFORMA"
metric1_label: "Velocidad Dev"
metric1_val: "+300%"
metric2_label: "Stack"
metric2_val: "React / Node.js / JSONB"
align: right
lang: es
order: 2
category: fullstack
---
Una plataforma low-code que permite al personal no técnico ensamblar sus propios dashboards y consolas de administración por drag-and-drop. Las interfaces se guardan como esquemas JSONB y las renderiza un motor React; todo el acceso a datos pasa por una única capa de consultas parametrizada y con RBAC. Las herramientas nuevas pasaron de dos semanas de desarrollo a menos de cuatro horas — 300% más rápido — y redujeron los tickets internos de ingeniería 75%.
<!--more-->

### Contexto

Cada pedido interno — un editor de perfiles, una tabla con filtros, un botón para correr un job admin — significaba un nuevo repo frontend, APIs cableadas a mano, validación redundante y un ciclo completo de CI/CD. Eso generaba backlog para ingeniería y un desparramo de herramientas de un solo uso sin mantenimiento. Como el control de acceso se reimplementaba ad hoc cada vez, auditar quién podía tocar qué era casi imposible.

La idea: dejar de construir herramientas, y construir la plataforma que las construye.

### Enfoque

Un editor visual en tiempo de diseño compila una UI en un esquema JSONB; un runtime en sandbox renderiza ese esquema y enruta cada query por una capa de abstracción con chequeo de permisos.

**Tiempo de diseño:** los gerentes de operaciones arrastran componentes; el layout se guarda como JSONB.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Ops Manager" as User
node "Blueprint Builder\n(React + DnD)" as Builder
node "Expression Parser" as Parser
database "PostgreSQL\n(Definiciones JSONB)" as DB

User --> Builder : Arrastrar componentes
Builder --> DB : Guardar esquema JSON
DB --> Parser : Evaluar lógica
@enduml
```

**Runtime:** los formularios renderizados nunca tocan la base de datos directamente — un motor de consultas parametriza las entradas y un proxy de permisos valida el scope RBAC del usuario primero.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Formulario Dinámico" as Form
node "Motor de Consultas\n(Parametrizadas)" as Engine
node "Proxy de Permisos" as Proxy
database "Operational DB" as OpsDB

Form --> Engine : Solicitar datos
Engine --> Proxy : Validar alcance usuario
Proxy --> OpsDB : Ejecutar SQL seguro
OpsDB --> Form : Retornar dataset
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Plataforma de Herramental Interno" {
  [Librería de Componentes UI] --> [Generador de Esquemas JSON]
  [Generador de Esquemas JSON] --> [Motor de Renderizado]
  [Motor de Renderizado] --> [Sandbox de Expresiones]

  [Sandbox de Expresiones] --> [Capa de Consulta Abstracta]
  [Capa de Consulta Abstracta] --> [Sumideros Relacionales / NoSQL]

  [Motor de Renderizado] --> [Interfaces Operativas]
}
@enduml
```

### Implementación

El renderizador recorre el árbol de layout JSONB y mapea el `type` de cada nodo a un componente de un registro cerrado — los tipos desconocidos muestran un error en vez de ejecutar código arbitrario, y las entradas/acciones se conectan a un estado de formulario controlado:

```jsx
const COMPONENT_REGISTRY = { container, textInput, button, table };  // curados, con estilo

export default function DynamicSchemaRenderer({ schema, onAction }) {
  const [formData, setFormData] = useState({});
  const [rows, setRows] = useState([]);

  useEffect(() => {
    if (schema.dataSource?.url) {
      fetch(schema.dataSource.url).then(r => r.json()).then(setRows).catch(console.error);
    }
  }, [schema.dataSource]);

  const render = (node) => {
    const Component = COMPONENT_REGISTRY[node.type];
    if (!Component) return <Unsupported key={node.id} type={node.type} />; // sin eval, sin inyección

    const props = { ...node.props };
    if (node.type === "textInput") {
      props.value = formData[node.id];
      props.onChange = (v) => setFormData(p => ({ ...p, [node.id]: v }));
    } else if (node.type === "button" && node.action) {
      props.onClick = () => onAction({ type: node.action.type, payload: formData });
    } else if (node.type === "table") {
      props.data = node.props.staticData ?? rows;
    }

    return <Component key={node.id} {...props}>
      {node.children?.map(render)}
    </Component>;
  };

  return <div>{schema.layout.map(render)}</div>;
}
```

### Decisiones de diseño

- **PostgreSQL JSONB en vez de MongoDB.** Conserva transacciones ACID y llaves foráneas (ligando esquemas a usuarios y logs de auditoría) mientras sigue guardando JSON flexible.
- **Registro de componentes cerrado en vez de inyección cruda de HTML/JS.** Sin código provisto por el usuario no hay XSS, y el estilo es consistente y accesible por defecto.
- **Sandbox AST en vez de `eval()` nativo.** La lógica condicional corre en un intérprete que bloquea el acceso global, así que las expresiones del usuario no alcanzan el host.

### Resultados

- **Construcción de herramienta nueva: 2 semanas → menos de 4 horas** (+300% velocidad).
- **75% menos tickets internos de ingeniería** al volverse los equipos de operaciones constructores autosuficientes.
- **100% de cobertura de auditoría** — cada lectura/escritura fluye por una sola capa de abstracción.

### Qué habilitó

Guardar las UIs como esquemas consultables es la base para la generación de herramientas por lenguaje natural: un LLM convierte "dame una consola para reembolsos rechazados con paginación y aprobación masiva" en un esquema JSONB que se renderiza al instante — y para layouts guiados por uso que se reordenan según cómo trabaja realmente cada equipo.
