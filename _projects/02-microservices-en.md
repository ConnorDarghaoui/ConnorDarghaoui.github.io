---
layout: project
title: "B2B Marketplace Portal"
short_title: "Microservices"
image: "/assets/img/diagrams/microservices.png"
status: "LIVE"
metric1_label: "Response Time"
metric1_val: "-25% Latency"
metric2_label: "Backend"
metric2_val: "Quarkus / Vue 3"
align: right
lang: en
order: 10
category: fullstack
---
A migration that broke a legacy Spring Boot monolith into independent Quarkus microservices, using the Strangler Fig pattern to move traffic over without a big-bang rewrite. Response latency dropped 25% and cloud costs 60%, driven by native compilation and asynchronous, event-driven communication.
<!--more-->

### Context

The monolith was a victim of its own success. Order processing shared CPU, memory, and a single database with the catalog and billing engines. On peak days a spike in transactions would exhaust the connection pool and starve the rest of the portal; a memory leak in batch billing could take down the whole marketplace, including basic login.

Scaling horizontally meant cloning 800 MB instances of everything, and the shared database produced table-level locks across unrelated domains. Adding servers didn't fix it — the bottleneck was the lack of boundaries.

### Approach

Decommissioning ran under the **Strangler Fig pattern**: put a Kong API gateway in front of the monolith, then peel off routes one domain at a time, redirecting each to a new Quarkus service until nothing was left behind.

**Before — shared database, coupled failure:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Legacy Spring Boot Monolith" {
  [Order Manager] <--> [Inventory]
  [Inventory] <--> [Billing]
  [Billing] <--> [User Auth]
}
database "Monolithic DB" as DB

[Order Manager] --> DB
[Inventory] --> DB
[Billing] --> DB
@enduml
```

**Transition — Kong routes traffic per domain:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

cloud "Client Applications" as Client
node "API Gateway\n(Kong)" as Gateway
node "Legacy Monolith" as Legacy
node "Quarkus Service\n(Order Domain)" as Orders
node "Quarkus Service\n(Auth Domain)" as Auth

Client -> Gateway
Gateway --> Legacy : Legacy traffic
Gateway --> Orders : Order API route
Gateway --> Auth : Auth API route
@enduml
```

**Target — decoupled, event-driven, database-per-service:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "B2B Marketplace" {
  [Frontend (Vue 3)] --> [API Gateway]

  [API Gateway] --> [Auth Microservice]
  [API Gateway] --> [Catalog Microservice]
  [API Gateway] --> [Order Microservice]

  queue "Event Bus (RabbitMQ)" as Bus

  [Order Microservice] --> Bus : "OrderCreated" event
  Bus --> [Inventory Microservice] : Consume & reserve
  Bus --> [Billing Microservice] : Consume & invoice

  database "Domain DB 1" as DB1
  database "Domain DB 2" as DB2

  [Catalog Microservice] --> DB1
  [Order Microservice] --> DB2
}
@enduml
```

State mutations flow as asynchronous events on RabbitMQ; synchronous calls are limited to immediate reads at the gateway. Each service owns its own database.

### Implementation

Consumers are built on Quarkus with SmallRye Reactive Messaging and Mutiny. The inventory consumer deserializes the RabbitMQ payload, reserves stock in a reactive transaction, and uses manual ACK/NACK so a bad message goes to the dead-letter queue instead of being lost or retried forever:

```java
@ApplicationScoped
public class OrderCreatedEventConsumer {

    private static final Logger LOG = Logger.getLogger(OrderCreatedEventConsumer.class);

    @Inject ObjectMapper objectMapper;
    @Inject InventoryService inventoryService;

    @Incoming("orders-in")
    @Acknowledgment(Acknowledgment.Strategy.MANUAL)
    @Blocking // worker thread pool, keeps the I/O event loop free
    @Transactional
    public Uni<Void> processOrderCreatedEvent(Message<String> message) {
        String payload = message.getPayload();

        return Uni.createFrom().item(payload)
            .onItem().transformToUni(rawPayload -> {
                try {
                    OrderCreatedEvent event = objectMapper.readValue(rawPayload, OrderCreatedEvent.class);
                    inventoryService.reserveStock(event.getOrderId(), event.getItems());
                    return Uni.createFrom().completionStage(message.ack());
                } catch (IOException e) {
                    LOG.errorf(e, "Bad event payload: %s", rawPayload);
                    return Uni.createFrom().completionStage(message.nack(e)); // -> dead-letter queue
                }
            })
            .onFailure().recoverWithUni(t -> {
                LOG.error("Failed processing inventory event; rejecting.", t);
                return Uni.createFrom().completionStage(message.nack(t));
            });
    }
}
```

### Trade-offs

- **Quarkus native (GraalVM) over a Spring Boot upgrade.** Native compilation pushed CI build times from 2 to 12 minutes, but cut idle RAM 90% (800 MB → 80 MB) and startup from 14 s to ~15 ms — which is what makes fast elastic scaling under traffic spikes viable.
- **Asynchronous choreography (RabbitMQ) over synchronous orchestration.** Distributed tracing got harder and required correlation IDs in event headers, but the system tolerates a service being down: if billing is offline, orders queue instead of failing.
- **Kong at the boundary over app-level routing.** Adds ~2 ms per hop, but centralizes OAuth2 and rate limiting so services don't each reimplement auth.

### Results

- **25% lower latency** on critical transactions (320 ms → 240 ms), from non-blocking processing and removing cascading HTTP calls.
- **60% lower cloud cost**, replacing heavy monolith instances with lightweight native containers.
- **Availability rose from 98.2% to 99.99%** during peak traffic, since queued events survive individual service outages.

### What it enabled

The event bus became a platform, not just plumbing: a full history of business events for auditing and behavioral analytics, a clean path to serverless (Knative) for bursty jobs like bulk invoice PDFs, and a place to attach real-time fraud-detection consumers without adding latency to checkout.
