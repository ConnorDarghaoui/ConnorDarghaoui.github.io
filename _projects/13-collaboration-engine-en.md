---
layout: project
title: "Real-time Collaboration Engine"
short_title: "Fullstack Sync"
image: "/assets/img/diagrams/collaboration.png"
status: "PLATFORM"
metric1_label: "Sync Latency"
metric1_val: "< 30ms"
metric2_label: "Stack"
metric2_val: "WebSockets / CRDTs / Elixir"
align: left
lang: en
order: 8
category: fullstack
---
A real-time multi-user editing engine built on Yjs CRDTs and Elixir/Phoenix WebSockets. Conflicts resolve mathematically instead of overwriting, edits sync in under 30 ms, and the stateless gateway forwards compact binary deltas. Data-conflict reports dropped 99.8% and WebSocket infrastructure cost 65%.
<!--more-->

### Context

Concurrent editing ran on HTTP polling and last-write-wins persistence. When two people edited the same board at once, one silently clobbered the other — data loss, cursor jumps, jarring refreshes, and sync latencies over 400 ms. Fluid collaboration was impossible.

The hard part of shared state isn't storing it; it's merging simultaneous edits without a central lock becoming the bottleneck.

### Approach

Clients apply edits optimistically to a local CRDT; a stateless Elixir gateway routes and merges the binary deltas between replicas.

**Sync exchange:** the hub merges deltas and fans the resulting state back to every client.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "User A" as A
actor "User B" as B
node "WebSocket Hub\n(Elixir / Phoenix)" as Hub
database "State Memory\n(Shared CRDT Tree)" as State

A --> Hub : Delta @ T1
B --> Hub : Delta @ T1.1
Hub <--> State : Merged operation
Hub --> A : Sync state
Hub --> B : Sync state
@enduml
```

**Client edge:** UI mutates locally first, then Yjs serializes a binary diff to broadcast — the UI never waits on the network.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Local UI State" as UI
node "CRDT Algorithm\n(Yjs)" as Yjs
node "Network Transport\n(Binary)" as Transport
node "Remote Replicas" as Remote

UI --> Yjs : Atomic transaction
Yjs --> Transport : Binary byte-stream
Transport --> Remote : Diff broadcast
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Real-time Sync Ecosystem" {
  [Client-side UI Library] --> [Yjs Shared Types]
  [Yjs Shared Types] --> [Action History (Undo/Redo)]
  [Yjs Shared Types] --> [Binary Sync Protocol]

  [Binary Sync Protocol] --> [Phoenix Channels (WebSocket)]
  [Phoenix Channels (WebSocket)] --> [Distributed Pub/Sub]
  [Distributed Pub/Sub] --> [Durability Layer (Redis)]

  [Distributed Pub/Sub] --> [Other Connected Clients]
}
@enduml
```

### Implementation

The Phoenix channel implements the two-step Yjs sync (send base state, then compute the minimal diff the client is missing) and rebroadcasts every update as a raw binary delta — it never parses document contents, which is what keeps it fast and stateless:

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
    push(socket, "sync_step_1", {:binary, state})  # base document state
    {:noreply, socket}
  end

  @impl true
  def handle_in("sync_step_2", {:binary, client_state_vector}, socket) do
    {:ok, diff} = DocumentStore.calculate_diff(socket.assigns.doc_id, client_state_vector)
    push(socket, "sync_step_2", {:binary, diff})    # only what the client is missing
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

### Trade-offs

- **CRDTs (Yjs) over Operational Transformation.** OT needs a stateful central server ordering every keystroke in one queue — a scaling bottleneck. CRDTs push merging to clients, so the gateway stays stateless and scales horizontally.
- **Elixir/Phoenix (BEAM) over Node.js.** BEAM isolates each connection and document in a ~2KB process; a crash in one room can't take down others, and there's no single event loop to saturate.
- **Binary deltas over JSON.** Compact byte streams cut wire payloads ~80%, reducing bandwidth and client parse time.

### Results

- **Sync latency: under 30 ms** end to end.
- **65% lower WebSocket infrastructure cost** replacing large Node.js clusters with lightweight BEAM processes.
- **99.8% fewer data-conflict reports** after killing last-write-wins overwrites.

### What it enabled

A stateless CRDT channel lets AI agents join as ordinary collaborators — drafting text or filling sections concurrently with humans, no locks — and, because history is an immutable stream of deltas, supports granular time-travel to reconstruct any document at any past moment.
