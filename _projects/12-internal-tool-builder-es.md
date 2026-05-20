---
layout: project
title: "Constructor Dinámico de Herramientas Internas"
short_title: "FULLSTACK LOW-CODE"
image: "/assets/img/tool-builder.png"
version: "v1.0.0"
status: "PLATAFORMA"
metric1_label: "Velocidad Dev"
metric1_val: "+300%"
metric2_label: "Stack"
metric2_val: "React / Node.js / JSONB"
align: right
lang: es
order: 1
category: fullstack
---
El tiempo de ingeniería es el recurso más caro de una empresa. Durante años, lo desperdiciamos construyendo interfaces CRUD casi idénticas para operaciones internas. Este proyecto rompió ese ciclo: un constructor de herramientas internas con estado completo que permite a los equipos no técnicos ensamblar sus propios tableros operativos y consolas de gestión utilizando una interfaz de arrastrar y soltar (drag-and-drop) y una capa de abstracción de consultas unificada. Movió la ingeniería de "construir herramientas" a "construir la plataforma que construye herramientas".
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

Antes del desarrollo de esta plataforma, la creación de interfaces administrativas y herramientas operativas internas era una fuente constante de frustración y un enorme desperdicio de recursos. Cada vez que el equipo de operaciones requería un nuevo formulario de edición de datos, una tabla de visualización con filtros o un botón para ejecutar un script del backend, el flujo de desarrollo implicaba crear un repositorio de frontend separado, configurar rutas, programar llamadas de API repetitivas y pasar por el ciclo completo de CI/CD. Esto no solo generaba cuellos de botella severos en ingeniería, retrasando semanas el soporte a necesidades del negocio, sino que también daba lugar a un ecosistema caótico de herramientas internas fragmentadas, sin control de seguridad unificado y propensas a fallos por falta de mantenimiento.

Para unificar la visión técnica de esta arquitectura, definimos tres conceptos esenciales:

1. **JSONB (JSON Binario):** Un tipo de datos nativo de PostgreSQL optimizado para almacenar datos JSON estructurados en un formato binario descompuesto, lo que permite realizar consultas indexadas rápidas y eficientes sobre esquemas altamente dinámicos y volátiles sin la sobrecarga del análisis de texto en tiempo de ejecución.
2. **Dynamic UI Component Registry:** Un diccionario estructurado en React que vincula claves de identificación textual de esquemas JSON con componentes visuales reutilizables altamente parametrizados, inyectándoles estados, funciones y validaciones en tiempo de ejecución de manera controlada.
3. **AST Expression Evaluation (Evaluación de Expresiones AST):** El análisis de expresiones lógicas complejas del lado del cliente convirtiéndolas en un Árbol de Sintaxis Abstracta (Abstract Syntax Tree) para evaluarlas en un entorno de ejecución controlado (sandbox), permitiendo comportamientos condicionales sin recurrir a la función insegura `eval()`.

---

### 2. Comprender: La Analogía de los Ladrillos de Lego Modulares

Para explicar este paradigma a los directores de operaciones y stakeholders no técnicos, utilizamos la analogía de un **juego premium de ladrillos de Lego modulares**.

Tradicionalmente, cada vez que el equipo de operaciones deseaba construir una pequeña "casa operativa" (un panel de control nuevo), la ingeniería tenía que diseñar planos únicos, esculpir y moldear nuevas piezas de plástico personalizadas en la fábrica (escribir código React, API y SQL a medida). Este proceso era extremadamente lento y costoso.

En su lugar, nuestra plataforma proporciona una gran base de construcción estandarizada y un catálogo diverso de ladrillos Lego listos para usar (botones con estilos corporativos, campos de texto con validación integrada, tablas dinámicas y selectores de bases de datos). Los gerentes de operaciones no necesitan saber de química ni cómo fundir el plástico en la fábrica de Legos; simplemente seleccionan las piezas prefabricadas y las encajan dinámicamente en el tablero de construcción (interfaz drag-and-drop). El motor del backend lee este diseño estructurado (el esquema JSONB) e instantáneamente ensambla una casa perfectamente habitable, estable y segura en tiempo de ejecución.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

La arquitectura de la plataforma está dividida en un entorno de diseño interactivo para el ensamblado visual de las interfaces y un motor de renderizado seguro que procesa y ejecuta las interacciones en tiempo real.

El flujo de construcción de planos por parte de los creadores de herramientas opera mediante este flujo de datos:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Ops Manager" as User
node "Blueprint Builder\n(React + DnD)" as Builder
node "V8 Expression Parser" as Parser
database "PostgreSQL\n(Definiciones JSONB)" as DB

User --> Builder : Arrastrar componentes
Builder --> DB : Guardar esquema JSON
DB --> Parser : Evaluar lógica
@enduml
```

El plano visual de la interfaz se convierte en un esquema JSON estructurado guardado de manera transaccional en PostgreSQL, actuando como la fuente única de verdad para el renderizado.

Cuando un operador interactúa con la interfaz de usuario generada dinámicamente, el flujo técnico garantiza que todas las transacciones de datos se validen y ejecuten de manera segura en el backend:

```plantuml
@startuml
!option handwritten true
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

La abstracción de consultas evita inyecciones de código malicioso mediante la parametrización automática y la verificación en tiempo real de los permisos de control de acceso basados en roles (RBAC) del usuario logueado.

La topología integral del ecosistema demuestra cómo interactúan los subsistemas de renderizado, ejecución lógica y consulta:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Plataforma de Herramental Interno" {
  [Librería de Componentes UI] --> [Generador de Esquemas JSON]
  [Generador de Esquemas JSON] --> [Motor de Renderizado]
  [Motor de Renderizado] --> [Sandbox de Expresiones V8]
  
  [V8 Expression Sandbox] --> [Capa de Consulta Abstracta]
  [Capa de Consulta Abstracta] --> [Sumideros Relacionales / NoSQL]
  
  [Motor de Renderizado] --> [Interfaces Operativas]
}
@enduml
```

---

### 4. Aplicar: La Implementación y el Código Real

El siguiente código implementa el núcleo de nuestro **Dynamic UI Renderer** en React, encargado de procesar esquemas JSON dinámicos. Demuestra cómo se mapean los componentes declarados en el JSONB, la inyección del estado dinámico del formulario, la carga reactiva de datos desde fuentes externas de la API y el manejo seguro de los eventos de acción.

```jsx
import React, { useState, useEffect } from 'react';

// Registro de componentes visuales estándar de la plataforma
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

// Componente Principal de Renderizado Dinámico
export default function DynamicSchemaRenderer({ schema, onAction }) {
  const [formData, setFormData] = useState({});
  const [tableData, setTableData] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Si el esquema especifica una carga dinámica de datos, resolverla en el montaje
    if (schema.dataSource && schema.dataSource.url) {
      setLoading(true);
      fetch(schema.dataSource.url)
        .then((res) => res.json())
        .then((data) => {
          setTableData(data);
          setLoading(false);
        })
        .catch((err) => {
          console.error("Error al cargar datos dinámicos del esquema:", err);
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
          Componente no registrado en el registro: <strong>{node.type}</strong>
        </div>
      );
    }

    // Inyectar propiedades reactivas según el tipo de componente
    const props = { ...node.props };
    if (node.type === 'textInput') {
      props.value = formData[node.id];
      props.onChange = (val) => handleInputChange(node.id, val);
    } else if (node.type === 'button' && node.action) {
      props.onClick = () => handleExecuteAction(node.action);
    } else if (node.type === 'table') {
      props.data = node.props.staticData || tableData;
    }

    // Procesar recursivamente los hijos si existen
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
          <h2 className="text-2xl font-black text-gray-800 tracking-tight">{schema.title || 'Tablero Operativo'}</h2>
          <p className="text-xs text-gray-400 mt-1">ID Esquema: {schema.id} • Versión {schema.version}</p>
        </div>
        {loading && (
          <span className="px-3 py-1 bg-blue-50 text-blue-600 rounded-full text-xs font-bold animate-pulse">
            Sincronizando base de datos...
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

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

La adopción de este paradigma low-code interno implicó superar diversos desafíos técnicos, eligiendo soluciones óptimas frente a opciones competitivas:

* **PostgreSQL JSONB vs. MongoDB NoSQL Documental:** Evalúamos migrar a un motor documental como MongoDB para el almacenamiento de los layouts y blueprints. Sin embargo, optamos por PostgreSQL con columnas indexadas JSONB. Esto nos permitió mantener la integridad referencial sólida y transacciones ACID en el core del sistema (ej. asociar herramientas con identidades de usuarios reales mediante llaves foráneas estrictas), sin sacrificar la versatilidad de leer y modificar fragmentos JSON de forma directa en la base de datos.
* **Componentes visuales estrictamente acotados vs. Inyección de código crudo (Iframe/Custom JS):** Rechazamos dar la capacidad a los operadores de inyectar código HTML o JS de forma directa en las herramientas debido al altísimo riesgo de vulnerabilidades XSS y la imposibilidad de mantener una coherencia estética. Limitar el catálogo a componentes React previamente validados aseguró la perfecta adopción de los estándares de accesibilidad y diseño empresariales.
* **Intérprete AST seguro vs. eval() nativo del motor de Node.js:** Para la automatización de flujos y validaciones condicionales, desarrollamos un evaluador sintáctico en sandbox extremadamente restrictivo que bloquea el acceso al objeto global de ejecución de JavaScript, previniendo fugas de información o bucles infinitos en el servidor.

**Impacto de Negocio Cuantificable:**

* **Incremento del 300% en la velocidad de desarrollo interno:** La creación y despliegue de herramientas CRUD administrativas pasó de un promedio de 2 semanas de desarrollo e infraestructura a menos de 4 horas de configuración visual auto-asistida.
* **Reducción del 75% en solicitudes operativas dirigidas a ingeniería:** Operaciones y soporte técnico ahora crean sus propios tableros de control sin depender de recursos dedicados del equipo central de desarrollo de producto.
* **100% de trazabilidad y gobernabilidad de datos:** La centralización del motor de consultas y la capa de permisos integrada redujo las fugas accidentales de datos de clientes a cero, cumpliendo con auditorías regulatorias estrictas de manera nativa.

---

### 6. Crear: La Fundación para la Innovación y Escalabilidad

Al desacoplar el desarrollo de la vista web convirtiéndola en datos estructurados inmutables (JSON schemas), sentamos un precedente tecnológico que desbloquea capacidades avanzadas de Inteligencia Artificial Generativa:

1. **Generación autónoma de interfaces mediante Inteligencia Artificial (Natural Language to UI):** Un agente de IA integrado (LLM) puede recibir un prompt en lenguaje natural ("Necesito una consola de gestión para revisar reembolsos rechazados con filtros de fecha y un botón para contactar al cliente") y generar dinámicamente un esquema JSONB impecable que es renderizado de forma inmediata.
2. **Pipelines de visualización auto-adaptativos:** El sistema tiene el potencial de ajustar su distribución visual basándose en el historial de uso diario del operador, reordenando formularios y menús de forma inteligente para minimizar la fatiga de interacción y potenciar la productividad operativa de la empresa.

**Lecciones de arquitectura para el futuro:**

* **Nunca confíes en el estado del cliente:** El renderizador visualiza datos dinámicos, pero la lógica de escritura y validación de esquemas debe ejecutarse y blindarse rigurosamente en el backend.
* **La estandarización vence a la personalización absoluta:** La consistencia estética y operativa que se logra limitando el vocabulario de componentes es infinitamente más valiosa para el escalado empresarial que permitir layouts totalmente personalizados de forma libre.
* **Mantén un plan de migración de esquemas transparente:** A medida que los componentes base evolucionan, es fundamental contar con scripts automáticos que actualicen los esquemas JSONB antiguos almacenados en la base de datos para prevenir inconsistencias de renderizado.
