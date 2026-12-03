---
layout: project
title: "Dynamic Internal Tool Builder"
short_title: "Fullstack Low-Code"
image: "/assets/img/diagrams/tool-builder.png"
status: "PLATFORM"
metric1_label: "Dev Velocity"
metric1_val: "+300%"
metric2_label: "Stack"
metric2_val: "React / Node.js / JSONB"
align: right
lang: en
order: 2
category: fullstack
---
A low-code platform that lets non-technical staff assemble their own internal dashboards and admin consoles by drag-and-drop. UIs are stored as JSONB schemas and rendered by a React engine; all data access goes through one parameterized, RBAC-checked query layer. New tools went from a two-week build to under four hours — 300% faster — and cut internal engineering tickets 75%.
<!--more-->

### Context

Every internal request — a profile editor, a filtered table, a button to run an admin job — meant a new frontend repo, hand-wired APIs, redundant validation, and a full CI/CD cycle. That produced a backlog for engineering and a sprawl of unmaintained one-off tools. Because access control was reimplemented ad hoc each time, auditing who could touch what was nearly impossible.

The idea: stop building tools, and build the platform that builds them.

### Approach

A visual design-time editor compiles a UI into a JSONB schema; a sandboxed runtime renders that schema and routes every query through a permission-checked abstraction layer.

**Design time:** ops managers drag components; the layout is saved as JSONB.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Ops Manager" as User
node "Blueprint Builder\n(React + DnD)" as Builder
node "Expression Parser" as Parser
database "PostgreSQL\n(JSONB Definitions)" as DB

User --> Builder : Drag components
Builder --> DB : Save JSON layout
DB --> Parser : Evaluate logic
@enduml
```

**Runtime:** rendered forms never hit the database directly — a query engine parameterizes inputs and a permission proxy checks the user's RBAC scope first.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Dynamic Form" as Form
node "Query Engine\n(Parameterized)" as Engine
node "Permission Proxy" as Proxy
database "Operational DB" as OpsDB

Form --> Engine : Request data
Engine --> Proxy : Validate user scope
Proxy --> OpsDB : Execute safe SQL
OpsDB --> Form : Return dataset
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Internal Tooling Platform" {
  [UI Component Library] --> [JSON Schema Generator]
  [JSON Schema Generator] --> [Renderer Engine]
  [Renderer Engine] --> [Expression Sandbox]

  [Expression Sandbox] --> [Abstract Query Layer]
  [Abstract Query Layer] --> [Relational / NoSQL Sinks]

  [Renderer Engine] --> [Operational Interfaces]
}
@enduml
```

### Implementation

The renderer walks the JSONB layout tree and maps each node's `type` to a component from a closed registry — unknown types render an error instead of executing arbitrary code, and inputs/actions are wired to controlled form state:

```jsx
const COMPONENT_REGISTRY = { container, textInput, button, table };  // curated, pre-styled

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
    if (!Component) return <Unsupported key={node.id} type={node.type} />; // no eval, no injection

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

### Trade-offs

- **PostgreSQL JSONB over MongoDB.** Keeps ACID transactions and foreign keys (linking schemas to users and audit logs) while still storing flexible JSON.
- **Closed component registry over raw HTML/JS injection.** No user-supplied code means no XSS and consistent, accessible styling by default.
- **AST sandbox over native `eval()`.** Conditional logic runs in an interpreter that blocks global access, so user expressions can't reach the host.

### Results

- **New tool build: 2 weeks → under 4 hours** (+300% velocity).
- **75% fewer internal engineering tickets** as ops teams became self-sufficient builders.
- **100% audit coverage** — every read/write flows through one abstraction layer.

### What it enabled

Storing UIs as queryable schemas is the groundwork for natural-language tool generation: an LLM turns "give me a console for rejected returns with pagination and bulk approve" into a JSONB schema that renders instantly — and for usage-driven layouts that reorder themselves around how each team actually works.
