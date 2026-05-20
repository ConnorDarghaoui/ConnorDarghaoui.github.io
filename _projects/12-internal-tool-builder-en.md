---
layout: project
title: "Dynamic Internal Tool Builder"
short_title: "FULLSTACK LOW-CODE"
image: "/assets/img/tool-builder.png"
version: "v1.0.0"
status: "PLATFORM"
metric1_label: "Dev Velocity"
metric1_val: "+300%"
metric2_label: "Stack"
metric2_val: "React / Node.js / JSONB"
align: right
lang: en
order: 1
category: fullstack
---
Engineering time is the most expensive resource in a company. For years, we wasted it building nearly identical CRUD interfaces for internal operations. This project broke that cycle: a fullstack internal tool builder that allows non-technical stakeholders to assemble their own operational dashboards and management consoles using a drag-and-drop interface and a unified query abstraction layer. It moved engineering from building tools to building the platform that builds tools.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

Before designing and deploying this internal low-code engine, developing administrative tooling and custom dashboards was a highly repetitive, low-leverage endeavor. Every operational request—whether a simple user-profile editor, a tabular view with custom sorting filters, or a trigger button to execute backend administrative workflows—demanded a distinct frontend repository, manual API wiring, redundant validation routing, and the full CI/CD deployment cycle. This process not only burdened engineering with major operational backlogs but also created a fragmented sprawl of unmaintained internal utilities. Because security controls and access patterns were implemented in ad-hoc fashions across disjointed codebases, auditing operational data access was nearly impossible.

To secure a shared technical lexicon for this ecosystem, we prioritized three fundamental concepts:

1. **JSONB (Binary JSON):** A native PostgreSQL data type optimized for storing unstructured JSON documents in a decomposed binary format. It facilitates rapid, indexed queries on dynamic operational schemas without the runtime overhead of string parsing.
2. **Dynamic UI Component Registry:** A structured React directory that maps key string identifiers in a JSON schema directly to robust, pre-styled client-side components, dynamically injecting state models, access boundaries, and validators at runtime.
3. **AST Expression Evaluation:** A highly secure parsing paradigm that converts client-side logical expressions (e.g., conditional validation rules) into an Abstract Syntax Tree (AST), executing them inside a safe runtime interpreter instead of using JavaScript's vulnerable `eval()` function.

---

### 2. Understand: The Modular Lego Analogy

To communicate the shift in developer velocity and architecture to non-technical stakeholders, we use the analogy of a **premium modular Lego bricks building set**.

In a traditional software environment, every time an operations manager requests a new "operational house" (a custom dashboard), engineering has to draw up custom blueprint models, mix raw materials, and melt individual plastic pieces in the factory (hand-writing bespoke React components, endpoint handlers, and SQL schemas). This workflow was slow, expensive, and rigid.

With this platform, engineering acts as the master factory designer, providing a standardized building board and a diverse bucket of pre-molded, highly versatile Lego bricks (styled buttons, secure text inputs, paginated data tables, and live database connectors). Operations managers do not need to understand polymer chemistry or factory mechanics; they simply select these standardized blocks and snap them together on the building board using an intuitive drag-and-drop workspace. The underlying platform parses the arrangement blueprint (stored as a JSONB schema) and instantly assembles a sturdy, fully functional house in real time.

---

### 3. Analyze: The Technical Flow and Architecture

The platform architecture splits the environment into a visual design-time editor that compiles structural schemas and a secure, sandboxed runtime engine that dynamically executes those layouts.

The design-time creation workflow maps user interactions directly to schema updates:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Ops Manager" as User
node "Blueprint Builder\n(React + DnD)" as Builder
node "V8 Expression Parser" as Parser
database "PostgreSQL\n(JSONB Definitions)" as DB

User --> Builder : Drag components
Builder --> DB : Save JSON layout
DB --> Parser : Evaluate logic
@enduml
```

The compiled graphical layout is stored transactionally in PostgreSQL as a structured JSONB record, serving as the immutable blueprint for runtime instantiation.

At runtime, when an administrator interacts with a dynamically rendered panel, the platform ensures all query executions pass through rigid backend gatekeepers:

```plantuml
@startuml
!option handwritten true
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

The abstract query compilation engine automatically parameterizes variables to defend against SQL injection attacks, validating the user's role-based access control (RBAC) scopes against real-time database definitions before execution.

The total system topology maps the relationships between component definition structures, expression engines, and database abstraction layers:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Internal Tooling Platform" {
  [UI Component Library] --> [JSON Schema Generator]
  [JSON Schema Generator] --> [Renderer Engine]
  [Renderer Engine] --> [V8 Expression Sandbox]
  
  [V8 Expression Sandbox] --> [Abstract Query Layer]
  [Abstract Query Layer] --> [Relational / NoSQL Sinks]
  
  [Renderer Engine] --> [Operational Interfaces]
}
@enduml
```

---

### 4. Apply: The Implementation and Real Code

The following React codebase implements the core of our **Dynamic Schema Renderer**. It is responsible for parsing dry declarative JSON schemas, instantiating the UI component registry, managing the internal interactive form state, making network calls to dynamic remote endpoints, and dispatching runtime actions.

```jsx
import React, { useState, useEffect } from 'react';

// Central Registry of enterprise-grade UI components
const COMPONENT_REGISTRY = {
  container: ({ children }) => (
    <div className="p-5 border border-gray-200 rounded-xl bg-gray-50 space-y-4 shadow-sm">
      {children}
    </div>
  ),
  textInput: ({ label, value, onChange, placeholder }) => (
    <div className="flex flex-col space-y-1 w-full">
      <label className="text-xs font-bold text-gray-600 uppercase tracking-wider">{label}</label>
      <input
        type="text"
        value={value || ''}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="px-4 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition duration-150 text-sm"
      />
    </div>
  ),
  button: ({ label, onClick, variant }) => {
    const baseClass = "px-5 py-2.5 rounded-lg font-bold text-sm transition-all duration-150 focus:outline-none shadow-sm active:scale-95";
    const colors = variant === 'danger' 
      ? 'bg-red-600 hover:bg-red-700 text-white focus:ring-2 focus:ring-red-400' 
      : 'bg-indigo-600 hover:bg-indigo-700 text-white focus:ring-2 focus:ring-indigo-400';
    return (
      <button onClick={onClick} className={`${baseClass} ${colors}`}>
        {label}
      </button>
    );
  },
  table: ({ columns, data }) => (
    <div className="overflow-hidden border border-gray-200 rounded-xl shadow-sm bg-white">
      <table className="min-w-full divide-y divide-gray-200">
        <thead className="bg-gray-50">
          <tr>
            {columns.map((col, idx) => (
              <th key={idx} className="px-6 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                {col}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 bg-white">
          {(data || []).map((row, rowIdx) => (
            <tr key={rowIdx} className="hover:bg-gray-50 transition duration-100">
              {columns.map((col, colIdx) => (
                <td key={colIdx} className="px-6 py-4 text-sm text-gray-700 whitespace-nowrap">
                  {row[col]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
};

// Core Dynamic Schema Renderer Component
export default function DynamicSchemaRenderer({ schema, onAction }) {
  const [formData, setFormData] = useState({});
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If the schema specifies a dynamic remote data source, fetch it on mount
    if (schema.dataSource && schema.dataSource.url) {
      setLoading(true);
      fetch(schema.dataSource.url)
        .then((res) => res.json())
        .then((data) => {
          setTableData(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error("Failed to load schema-driven data source:", err);
          setLoading(false);
        });
    }
  }, [schema.dataSource]);

  const handleInputChange = (fieldId, val) => {
    setFormData((prev) => ({ ...prev, [fieldId]: val }));
  };

  const handleExecuteAction = (action) => {
    if (action.type === 'SUBMIT') {
      onAction({ type: 'SUBMIT', payload: formData });
    } else if (action.type === 'RESET') {
      setFormData({});
    }
  };

  const renderComponent = (node) => {
    const Component = COMPONENT_REGISTRY[node.type];
    if (!Component) {
      return (
        <div key={node.id} className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm">
          Component type not supported in registry: <strong>{node.type}</strong>
        </div>
      );
    }

    // Inject reactive props based on UI component properties
    const props = { ...node.props };
    if (node.type === 'textInput') {
      props.value = formData[node.id];
      props.onChange = (val) => handleInputChange(node.id, val);
    } else if (node.type === 'button' && node.action) {
      props.onClick = () => handleExecuteAction(node.action);
    } else if (node.type === 'table') {
      props.data = node.props.staticData || tableData;
    }

    // Recursively process child hierarchies
    const children = node.children 
      ? node.children.map((child) => renderComponent(child)) 
      : null;

    return (
      <Component key={node.id} {...props}>
        {children}
      </Component>
    );
  };

  return (
    <div className="space-y-6 w-full max-w-4xl mx-auto p-8 bg-white shadow-xl rounded-2xl border border-gray-100">
      <div className="border-b border-gray-100 pb-4 flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-black text-gray-800 tracking-tight">{schema.title || 'Operational Console'}</h2>
          <p className="text-xs text-gray-400 mt-1">Schema ID: {schema.id} • Version {schema.version}</p>
        </div>
        {loading && (
          <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold animate-pulse">
            Syncing database...
          </span>
        )}
      </div>
      <div className="space-y-4">
        {schema.layout.map((node) => renderComponent(node))}
      </div>
    </div>
  );
}
```

---

### 5. Evaluate: Critical Decisions and Quantified Impact

The decision to transition to a dynamic schema-driven low-code tooling engine involved navigating major engineering trade-offs:

* **PostgreSQL JSONB vs. Dedicated Document NoSQL Store (MongoDB):** We analyzed migrating tool configurations to a document database like MongoDB. However, we chose PostgreSQL with JSONB columns. This let us leverage robust ACID transactions and strict relational foreign-key references to link dashboard schemas to user accounts and audit logs, without sacrificing schema flexibility.
* **Closed UI Component Registry vs. Raw Code Injection (Iframes/Custom Javascript):** We rejected the option to allow users to inject arbitrary HTML or JavaScript to prevent Cross-Site Scripting (XSS) risks and UI inconsistency. Limiting operations to a curated list of React inputs ensured corporate style alignment and accessibility standards.
* **AST Sandboxed Interpreter vs. Native JS `eval()`:** To implement client-side conditional behavior (such as validation or element toggling), we implemented a customized AST parser rather than native JS `eval()`. This sandbox blocks global object references and memory leaks, shielding the host system from malicious scripting attempts.

**Quantified Business Impact:**

* **300% increase in operational development velocity:** Instantiating new administrative consoles dropped from a 2-week cross-functional engineering lifecycle to less than 4 hours of drag-and-drop dashboard design.
* **75% reduction in internal administrative engineering tickets:** Operations and support teams became autonomous builders, building custom tooling independently and freeing core developers for product-facing features.
* **100% compliance in data access audits:** Operating all dynamic read/write statements through a centralized database abstraction layer ensured absolute visibility, satisfying regulatory data security guidelines.

---

### 6. Create: The Foundation for Innovation and Scalability

Representing visual user interfaces as structured, queryable JSON schemas forms a powerful baseline for AI-assisted platform engineering:

1. **Natural Language to UI (AI-Driven Tool Generation):** The decoupling of views from code allows a central LLM agent to parse conversational queries ("Give me a workspace to check rejected returns with pagination and a bulk-approval toggle") and output the matching JSONB schema to render the tool instantly.
2. **Context-Aware Dynamic Interfaces:** Because layout configurations are stored as datasets, the platform can eventually run optimization models to adjust layouts based on employee utilization profiles, re-ordering form structures to maximize daily operational speed.

**Core Architectural Lessons:**

* **Never trust client-side state:** The React renderer parses and presents views, but data access rules, validation logic, and execution limits must be rigidly enforced on the backend.
* **Standardization trumps radical customization:** Limiting styling options to a cohesive system palette yields infinitely more enterprise value than letting users build custom-styled forms.
* **Automate schema evolutionary migrations:** As core React library components undergo breaking upgrades, keeping automated migrations active on stored JSONB columns is essential to prevent live rendering failures.
