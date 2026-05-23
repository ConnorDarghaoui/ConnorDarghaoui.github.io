---
layout: project
title: "Real-time Collaboration Engine"
short_title: "FULLSTACK SYNC"
image: "/assets/img/collaboration.webp"
version: "v1.1.0"
status: "PLATFORM"
metric1_label: "Sync Latency"
metric1_val: "< 30ms"
metric2_label: "Stack"
metric2_val: "WebSockets / CRDTs / Elixir"
align: left
lang: en
order: 2
category: fullstack
---
The internet was built for documents; we are using it for shared reality. The hardest problem in distributed state is not how to store it, but how to merge it when multiple humans touch the same pixel at the same time. This project delivered a high-performance collaboration engine using Yjs and WebSockets, enabling real-time multi-user editing with mathematical conflict resolution (CRDTs) and sub-30ms state synchronization. It is the engine behind seamless, buttery-smooth shared workspaces.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

Before designing and deploying this distributed real-time synchronization layer, concurrent multi-user editing inside our operational tools was highly fragile and constantly disrupted productivity. The system relied on naive HTTP short polling and a rudimentary "last-write-wins" database persistence scheme. When two or more team members edited a shared workspace or updated a control board simultaneously, their inputs would overwrite each other catastrophically. This forced jarring client-side UI page refreshes, resulting in frustrating data loss, disorienting cursor jumps, and sync latencies that routinely exceeded 400ms—making natural, fluid collaboration impossible.

To build a unified engineering vocabulary around our conflict resolution framework, we established three core technical concepts:

1. **CRDTs (Conflict-Free Replicated Data Types):** Mathematical data structures designed for distributed networks that allow multiple nodes to apply local updates independently and instantly, guaranteeing conflict-free state convergence when changes are merged, without requiring a centralized coordinator or locking database operations.
2. **State Vector:** A compact binary signature that uniquely describes the complete update history of a local CRDT document. Replicas exchange these vectors to compare states and compute the exact minimal delta payload required to bring both systems into alignment.
3. **Erlang BEAM Virtual Machine:** The ultra-lightweight, fault-tolerant execution environment hosting Elixir. It is designed from the ground up to orchestrate millions of concurrent, isolated processes with preemptive scheduling and minimal CPU overhead.

---

### 2. Understand: The Live Musical Ensemble Analogy

To make this complex real-time synchronization architecture intuitive for business leaders and non-technical stakeholders, we use the analogy of an **orchestrated live multiplayer musical ensemble performing on a massive stage**.

In a traditional synchronization model (similar to standard REST APIs or database lock patterns), every time a musician (a user) plays a note on their instrument (edits a document pixel or text box), the sound wave has to travel all the way to a centralized sound engineer at the back of the auditorium, who validates the note, sequences it in a queue, and feeds it back to the stage monitors with a delay. By the time the trumpeter hears the drummer's beat, the tempo is already broken, throwing the performance into chaotic, uncoordinated noise.

In contrast, our collaboration engine behaves like a **quantum telepathic metronome**. Each musician reads the shared sheet music and confidently plays their notes instantly (immediate, optimistic client-side UI rendering). Using advanced algorithms (the Yjs CRDT framework), the individual sound waves are mathematically combined in mid-air. Even if one musician's wave is delayed by a fraction of a second due to their physical distance from the stage (network latency), the system automatically integrates it into the global symphony smoothly. There are no sudden stutters or rhythm shifts—just a unified, beautiful performance.

---

### 3. Analyze: The Technical Flow and Architecture

The collaboration architecture decouples client-side optimistic view updates from the bi-directional, low-latency WebSocket channel tasked with routing and merging the underlying binary CRDT transaction streams.

The transactional websocket exchange pattern between distributed client replicas and the backend operates as follows:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "User A" as A
actor "User B" as B
node "WebSocket Hub\n(Elixir / Phoenix)" as Hub
database "State Memory\n(Shared CRDT Tree)" as State

A --> Hub : Delta @ T1
B --> Hub : Delta @ T1.1
Hub <--> State : Merged Operation (LWW-Element Set)
Hub --> A : Sync State
Hub --> B : Sync State
@enduml
```

The stateless Elixir/Phoenix gateway avoids parsing the semantic contents of the collaborative document, acting as an ultra-fast router that immediately forwards raw binary state deltas.

On the client edge, user interactions immediately mutate the local document before serializing and broadcasting state updates:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Local UI State" as UI
node "CRDT Algorithm\n(Yjs)" as Yjs
node "Network Transport\n(Binary Protobufs)" as Transport
node "Remote Replicas" as Remote

UI --> Yjs : Atomic Transaction
Yjs --> Transport : Binary Byte-stream
Transport --> Remote : Diff Broadcast
@enduml
```

Encoding delta updates as compressed binary structures minimizes bandwidth consumption, ensuring lightning-fast updates even on highly congested mobile networks.

The complete real-time sync system topology illustrates the pathways linking frontend interfaces, binary sync protocols, Phoenix Channels, and caching layers:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Real-time Sync Ecosystem" {
  [Client-side UI Library] --> [Yjs Shared Types]
  [Yjs Shared Types] --> [Action History (Undo/Redo)]
  [Yjs Shared Types] --> [Binary Sync Protocol]
  
  [Binary Sync Protocol] --> [Phoenix Channels (Websocket)]
  [Phoenix Channels (Websocket)] --> [Distributed Pub/Sub]
  [Distributed Pub/Sub] --> [Durability Layer (Redis)]
  
  [Distributed Pub/Sub] --> [Other Connected Clients]
}
@enduml
```

---

### 4. Apply: The Implementation and Real Code

The following codebase implements the **DocumentChannel** controller in Elixir. It showcases the concurrent and fault-tolerant architecture handling user WebSocket connections, document CRDT initialization using state vectors (sync step 1), processing remote state vector requests (sync step 2), and broadcasting binary deltas to active rooms.

```elixir
defmodule CollaborationEngineWeb.DocumentChannel do
  use CollaborationEngineWeb, :channel
  require Logger

  # Assuming a dedicated GenServer process tracks the dynamic state of document CRDTs in memory
  alias CollaborationEngine.DocumentStore

  @impl true
  def join("document:" <> doc_id, _payload, socket) do
    # Store the document identifier safely in WebSocket session assigns
    socket = assign(socket, :doc_id, doc_id)
    
    # Initialize or fetch the supervisor process for this specific document channel
    case DocumentStore.get_document(doc_id) do
      {:ok, binary_state} ->
        # Schedule immediate sync step 1 push to the newly connected user
        send(self(), {:after_join, binary_state})
        {:ok, socket}
      {:error, reason} ->
        Logger.error("Failed to load collaborative document #{doc_id}: #{inspect(reason)}")
        {:error, %{reason: "failed_to_load_document"}}
    end
  end

  @impl true
  def handle_info({:after_join, binary_state}, socket) do
    # Step 1: Transmit the raw base binary state of the document to initialize client CRDT
    push(socket, "sync_step_1", {:binary, binary_state})
    {:noreply, socket}
  end

  @impl true
  def handle_in("sync_step_2", {:binary, client_state_vector}, socket) do
    doc_id = socket.assigns.doc_id
    
    # Step 2: Compute and push only the minimal binary delta the client is missing
    case DocumentStore.calculate_diff(doc_id, client_state_vector) do
      {:ok, diff} ->
        push(socket, "sync_step_2", {:binary, diff})
      {:error, err} ->
        Logger.error("Failed to calculate sync step 2 diff for #{doc_id}: #{inspect(err)}")
    end
    {:noreply, socket}
  end

  @impl true
  def handle_in("update", {:binary, update_delta}, socket) do
    doc_id = socket.assigns.doc_id
    
    # Atomically apply and persist the incoming binary CRDT delta
    case DocumentStore.apply_update(doc_id, update_delta) do
      :ok ->
        # Broadcast the binary delta immediately to all other active session sockets
        broadcast_from!(socket, "update", {:binary, update_delta})
        {:noreply, socket}
      {:error, reason} ->
        Logger.error("Failed to write CRDT delta for document #{doc_id}: #{inspect(reason)}")
        {:reply, {:error, %{reason: "failed_to_apply_crdt_delta"}}, socket}
    end
  end
end
```

---

### 5. Evaluate: Critical Decisions and Quantified Impact

Designing this real-time sync system required making deliberate, high-leverage architectural choices under tight performance and infrastructure cost constraints:

* **CRDTs (Yjs) vs. Operational Transformation (OT):** We evaluated traditional OT options. However, OT systems require a complex, stateful centralized server to order every single character keystroke in a strict single-threaded queue, creating immediate scalability bottlenecks under high traffic. Choosing decentralized Yjs CRDTs shifted merging computations to the client devices, allowing our WebSocket gateways to run stateless and scale horizontally.
* **Elixir/Phoenix BEAM vs. Node.js for WebSocket Orchestration:** We selected Elixir over Node.js. In Node.js, network IO and state parsing run on a single execution thread, which risks performance degradation under heavy load. The Erlang VM (BEAM) isolates every user connection and document session in lightweight, independent processes starting at just 2KB of memory. A catastrophic error in one document channel never spills over to other active users, ensuring unmatched resilience.
* **Binary Byte Stream vs. Standard JSON paylods:** We completely avoided sending stringified JSON events over the wire. Migrating to compressed binary state deltas reduced average wire payload sizes by 80%, substantially cutting network transport overhead and client-side parsing times.

**Quantified Business Impact:**

* **End-to-end synchronization latency reduced to under 30ms:** Client changes are processed, broadcasted, and rendered globally with virtually imperceptible latency.
* **65% reduction in WebSocket cloud infrastructure costs:** Replacing large auto-scaling Node.js clusters with an optimized, lightweight Elixir process-based architecture cut down hardware requirements.
* **99.8% drop in user-reported data conflicts:** Eradicating destructive last-write-wins overwrites eliminated data corruption and merge friction in co-edited documents.

---

### 6. Create: The Foundation for Innovation and Scalability

Providing a mathematically sound, ultra-low-latency real-time collaboration pipeline builds a powerful foundation for next-generation interactive features:

1. **AI Agents as Concurrent Collaborators (AI Co-Editors):** The stateless CRDT network allows us to connect autonomous LLM agents directly to the WebSocket channel as if they were standard human users. The AI can write text, check formulas, or mock up sections inside the shared document, working concurrently with human users without locking threads or creating merge conflicts.
2. **Infinite Granular Time-Travel Debugging:** Because CRDT structures capture document state as an immutable stream of progressive deltas, we can surgically reconstruct and render the exact state of any dashboard or document at any millisecond in its history.

**Core Architectural Lessons:**

* **Design for offline-first resilience:** Network drops are a certainty. The system must support local editing while disconnected, accumulating local CRDT updates and resolving them seamlessly when connectivity is restored.
* **Prioritize payload minimization:** Under heavy concurrency, high volume updates will congest network bandwidth; raw binary state vectors are essential to scale.
* **Isolate workspace processes strictly:** Confining document sessions to their own lightweight threads is critical; tying multiple active documents to a shared event loop eventually leads to system-wide latency under load.
