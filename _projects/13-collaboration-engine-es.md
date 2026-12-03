---
layout: project
title: "Motor de Colaboración en Tiempo Real"
short_title: "Fullstack Sync"
image: "/assets/img/diagrams/collaboration.png"
status: "PLATAFORMA"
metric1_label: "Latencia Sync"
metric1_val: "< 30ms"
metric2_label: "Stack"
metric2_val: "WebSockets / CRDTs / Elixir"
align: left
lang: es
order: 8
category: fullstack
---
Un motor de edición multiusuario en tiempo real sobre CRDTs de Yjs y WebSockets en Elixir/Phoenix. Los conflictos se resuelven matemáticamente en vez de sobrescribirse, las ediciones sincronizan en menos de 30 ms, y el gateway stateless reenvía deltas binarios compactos. Los reportes de conflictos de datos bajaron 99.8% y el costo de infraestructura de WebSockets 65%.
<!--more-->

### Contexto

La co-edición corría sobre polling HTTP y persistencia last-write-wins. Cuando dos personas editaban el mismo tablero a la vez, una pisaba silenciosamente a la otra — pérdida de datos, saltos de cursor, recargas bruscas y latencias de sincronización de más de 400 ms. La colaboración fluida era imposible.

Lo difícil del estado compartido no es guardarlo; es fusionar ediciones simultáneas sin que un lock central se vuelva el cuello de botella.

### Enfoque

Los clientes aplican las ediciones de forma optimista a un CRDT local; un gateway stateless en Elixir enruta y fusiona los deltas binarios entre réplicas.

**Intercambio de sync:** el hub fusiona los deltas y reparte el estado resultante a cada cliente.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Usuario A" as A
actor "Usuario B" as B
node "WebSocket Hub\n(Elixir / Phoenix)" as Hub
database "Memoria de Estado\n(Árbol CRDT Compartido)" as State

A --> Hub : Delta @ T1
B --> Hub : Delta @ T1.1
Hub <--> State : Operación fusionada
Hub --> A : Estado sincronizado
Hub --> B : Estado sincronizado
@enduml
```

**Cliente:** la UI muta localmente primero, luego Yjs serializa un diff binario para difundir — la UI nunca espera a la red.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Estado Interfaz Local" as UI
node "Algoritmo CRDT\n(Yjs)" as Yjs
node "Transporte Red\n(Binario)" as Transport
node "Réplicas Remotas" as Remote

UI --> Yjs : Transacción atómica
Yjs --> Transport : Flujo de bytes binario
Transport --> Remote : Difusión de diff
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Ecosistema de Sincronización Real-time" {
  [Librería UI en Cliente] --> [Tipos Compartidos Yjs]
  [Tipos Compartidos Yjs] --> [Historial de Acciones (Undo/Redo)]
  [Tipos Compartidos Yjs] --> [Protocolo de Sincronización Binario]

  [Protocolo de Sincronización Binario] --> [Canales Phoenix (WebSocket)]
  [Canales Phoenix (WebSocket)] --> [Pub/Sub Distribuido]
  [Pub/Sub Distribuido] --> [Capa de Persistencia (Redis)]

  [Pub/Sub Distribuido] --> [Otros Clientes Conectados]
}
@enduml
```

### Implementación

El canal Phoenix implementa la sincronización en dos pasos de Yjs (enviar el estado base, luego calcular el diff mínimo que le falta al cliente) y re-difunde cada actualización como delta binario crudo — nunca parsea el contenido del documento, que es lo que lo mantiene rápido y stateless:

```elixir
defmodule CollaborationEngineWeb.DocumentChannel do
  use CollaborationEngineWeb, :channel
  alias CollaborationEngine.DocumentStore

  @impl true
  def join("document:" <> doc_id, _payload, socket) do
    socket = assign(socket, :doc_id, doc_id)
    case DocumentStore.get_document(doc_id) do
      {:ok, state} -> send(self(), {:after_join, state}); {:ok, socket}
      {:error, reason} -> {:error, %{reason: inspect(reason)}}
    end
  end

  @impl true
  def handle_info({:after_join, state}, socket) do
    push(socket, "sync_step_1", {:binary, state})  # estado base del documento
    {:noreply, socket}
  end

  @impl true
  def handle_in("sync_step_2", {:binary, client_state_vector}, socket) do
    {:ok, diff} = DocumentStore.calculate_diff(socket.assigns.doc_id, client_state_vector)
    push(socket, "sync_step_2", {:binary, diff})    # solo lo que le falta al cliente
    {:noreply, socket}
  end

  @impl true
  def handle_in("update", {:binary, delta}, socket) do
    case DocumentStore.apply_update(socket.assigns.doc_id, delta) do
      :ok -> broadcast_from!(socket, "update", {:binary, delta}); {:noreply, socket}
      {:error, r} -> {:reply, {:error, %{reason: inspect(r)}}, socket}
    end
  end
end
```

### Decisiones de diseño

- **CRDTs (Yjs) en vez de Operational Transformation.** OT necesita un servidor central con estado ordenando cada tecla en una sola cola — un cuello de botella de escalado. Los CRDTs empujan la fusión a los clientes, así que el gateway queda stateless y escala horizontalmente.
- **Elixir/Phoenix (BEAM) en vez de Node.js.** BEAM aísla cada conexión y documento en un proceso de ~2KB; una caída en una sala no tumba a las demás, y no hay un event loop único que saturar.
- **Deltas binarios en vez de JSON.** Los flujos de bytes compactos recortan los payloads de red ~80%, reduciendo ancho de banda y tiempo de parseo en el cliente.

### Resultados

- **Latencia de sync: menos de 30 ms** de extremo a extremo.
- **65% menos costo de infraestructura de WebSockets** al reemplazar clústeres grandes de Node.js por procesos ligeros de BEAM.
- **99.8% menos reportes de conflictos de datos** tras eliminar las sobrescrituras last-write-wins.

### Qué habilitó

Un canal CRDT stateless permite que agentes de IA se unan como colaboradores más — redactando texto o completando secciones en simultáneo con humanos, sin locks — y, como el historial es un flujo inmutable de deltas, soporta time-travel granular para reconstruir cualquier documento en cualquier momento del pasado.
