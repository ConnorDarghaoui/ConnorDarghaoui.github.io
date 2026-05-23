---
layout: project
title: "B2B Marketplace Portal"
short_title: "MICROSERVICES"
image: "/assets/img/microservices.webp"
version: "v4.0.2"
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
A monolith is a single point of pride, until it becomes a single point of failure. This migration dismantled a legacy Spring Boot system piece by piece, replacing its rigid seams with Quarkus microservices that could breathe, scale, and fail independently of each other. The result was a 25% reduction in response latency, not as an accident of optimization, but as the natural consequence of building something architecturally honest from the ground up.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

The legacy system was a victim of its own success. What began as a cohesive, easy-to-manage Spring Boot application had transformed over the years into an indecipherable tangle of intertwined domains. Order processing shared CPU cycles and memory space with the product catalog and the billing engine. On peak days, an unforeseen spike in transactions would monopolize database connection pools, strangling the rest of the portal. If the billing module experienced a memory leak due to heavy batch reporting, the entire B2B marketplace would crash, preventing even basic user logins.

Scaling the monolith horizontally required spinning up complete instances consuming 800 MB of RAM each, replicating redundant code and wasting infrastructure resources. The absence of clear boundaries between data domains led to table-level locks on the shared relational database. We were facing a systemic bottleneck that couldn't be resolved by simply adding more servers, but rather by redefining software autonomy.

To understand this transition, it is essential to assimilate three key technical concepts:
1. **Microservices Architecture:** A software design pattern where a complex application is composed of small, highly specialized, autonomous services that communicate with each other through lightweight, well-defined protocols.
2. **API Gateway (Kong):** A reverse proxy that acts as the single entry point for all client requests. It dynamically routes network traffic, manages authentication, handles rate limiting, and ensures the backend remains hidden and secure.
3. **Asynchronous Reactive Messaging (RabbitMQ):** A message broker that enables non-blocking communication between services. Instead of calling each other directly in a synchronous manner, microservices publish and consume events via queues, ensuring eventual processing of tasks even if some services are temporarily offline.

---

### 2. Understand: The Specialized Courier System Analogy

To explain this transformation to someone outside the tech world, imagine the internal operations of a large international trading corporation.

*   **Monolithic Chaos:** Imagine that the entire corporation relies on a single general office runner. This runner has to brew coffee, greet visitors, file invoices, pack boxes in the warehouse, and drive packages to the shipping port. If this runner slips in the hallway and gets injured (a memory leak or blocked thread in the monolith), the entire company halts instantly. No one can buy, no one can invoice, and no one can answer calls because the single operational engine is out of service.
*   **The Microservices Solution:** Instead, we decide to decentralize. We create autonomous, specialized departments. The Order Department has its own dedicated runner, the Inventory Department has another, and the Billing Department has its own qualified staff.
    *   **The API Gateway (Kong)** acts as the front desk receptionist: greeting visitors, verifying their identity, and directing them to the exact department runner they need.
    *   **The Event Bus (RabbitMQ)** functions as a magnetic task board in the central hallway. When the Order runner gets a contract, they don't run over to interrupt the Inventory runner. They simply write a sticky note on the board: *"Order #482 Created"*. The Inventory runner, at their own pace and without blocking the first runner, reads the board, pulls the note, and reserves the physical stock in the warehouse. If the Billing runner is out for lunch, the notes stack up neatly on the board; once they return, they process the backlog without losing a single invoice or delaying new orders.

---

### 3. Analyze: The Technical Flow and Architecture

The decommissioning of the monolith was executed under a strict **Strangler Fig Pattern**. We placed the Kong API Gateway in front of the legacy monolith and began intercepting specific API routes, gradually redirecting traffic to the new Quarkus services.

Below is the system's evolution illustrated through three diagrams showing the technical flow and network topology:

#### Original Flow: Critical Coupling and Shared Database
The initial system suffered from severe coupling at the logical and persistence layers, where a failure in any single domain crashed the shared monolithic database and runtime:

```plantuml
@startuml
!option handwritten true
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

#### Transition Phase: Applying the Strangler Fig Pattern with Kong API Gateway
We introduced Kong as the perimeter shield. This allowed us to reroute specific routes (such as order management and authentication) to lightweight Quarkus containers, while residual traffic was still handled by the legacy monolith:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

cloud "Client Applications" as Client
node "API Gateway\n(Kong)" as Gateway
node "Legacy Monolith" as Legacy
node "Quarkus Service\n(Order Domain)" as Orders
node "Quarkus Service\n(Auth Domain)" as Auth

Client -> Gateway
Gateway --> Legacy : Legacy Traffic
Gateway --> Orders : Order API Route
Gateway --> Auth : Auth API Route
@enduml
```

#### Target Architecture: Decoupled and Reactive Event-Driven Ecosystem
In the final design, services are completely decoupled. Synchronous calls are restricted to immediate read queries controlled by the Gateway, while state mutations are orchestrated via asynchronous events on RabbitMQ. Each microservice owns its domain-optimized database:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "The B2B Marketplace Ecosystem" {
  [Frontend (Vue 3)] --> [API Gateway]
  
  [API Gateway] --> [Auth Microservice]
  [API Gateway] --> [Catalog Microservice]
  [API Gateway] --> [Order Microservice]
  
  queue "Event Bus (RabbitMQ)" as Bus
  
  [Order Microservice] --> Bus : "OrderCreated" event
  Bus --> [Inventory Microservice] : Consume & Reserve
  Bus --> [Billing Microservice] : Consume & Invoice
  
  database "Domain DB 1" as DB1
  database "Domain DB 2" as DB2
  
  [Catalog Microservice] --> DB1
  [Order Microservice] --> DB2
}
@enduml
```

---

### 4. Apply: The Implementation and Real Code

To guarantee exceptional performance and a minimal memory footprint, we implemented the asynchronous event consumers using **Quarkus with SmallRye Reactive Messaging** and the **Mutiny** reactive library.

Below is the real, production-ready Java code for the consumer responsible for processing order creations inside the inventory microservice. This code safely deserializes the JSON payload from RabbitMQ, executes a reactive transaction to reserve stock, and defensively handles processing failures via manual acknowledgment (ACK/NACK) policies:

```java
package com.marketplace.inventory.infrastructure.messaging;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.marketplace.inventory.domain.InventoryService;
import com.marketplace.inventory.domain.events.OrderCreatedEvent;
import io.smallrye.common.annotation.Blocking;
import io.smallrye.mutiny.Uni;
import jakarta.enterprise.context.ApplicationScoped;
import jakarta.inject.Inject;
import jakarta.transaction.Transactional;
import org.eclipse.microprofile.reactive.messaging.Incoming;
import org.eclipse.microprofile.reactive.messaging.Message;
import org.eclipse.microprofile.reactive.messaging.Acknowledgment;
import org.jboss.logging.Logger;

import java.io.IOException;
import java.util.concurrent.CompletionStage;

@ApplicationScoped
public class OrderCreatedEventConsumer {

    private static final Logger LOG = Logger.getLogger(OrderCreatedEventConsumer.class);

    @Inject
    ObjectMapper objectMapper;

    @Inject
    InventoryService inventoryService;

    /**
     * Reactively consumes "order-created" events from RabbitMQ.
     * Uses manual acknowledgment to guarantee at-least-once message delivery.
     */
    @Incoming("orders-in")
    @Acknowledgment(Acknowledgment.Strategy.MANUAL)
    @Blocking // Offloads execution to a worker thread pool to avoid blocking the I/O event loop
    @Transactional
    public Uni<Void> processOrderCreatedEvent(Message<String> message) {
        String payload = message.getPayload();
        LOG.infof("Receiving raw order event from RabbitMQ: %s", payload);

        return Uni.createFrom().item(payload)
            .onItem().transformToUni(rawPayload -> {
                try {
                    // Safe JSON deserialization
                    OrderCreatedEvent event = objectMapper.readValue(rawPayload, OrderCreatedEvent.class);
                    LOG.infof("Processing stock reservation for Order ID: %s", event.getOrderId());
                    
                    // Execute domain logic to reserve physical stock in the database
                    inventoryService.reserveStock(event.getOrderId(), event.getItems());
                    
                    LOG.infof("Stock successfully reserved for Order ID: %s. Sending ACK.", event.getOrderId());
                    // Acknowledge the message to RabbitMQ
                    return Uni.createFrom().completionStage(message.ack());
                } catch (IOException e) {
                    LOG.errorf(e, "Error deserializing event payload: %s", rawPayload);
                    // Reject message due to bad format (sends directly to Dead Letter Queue)
                    return Uni.createFrom().completionStage(message.nack(e));
                }
            })
            .onFailure().recoverWithUni(throwable -> {
                LOG.error("Critical failure processing inventory event. Rejecting message.", throwable);
                // Reject message in broker to trigger configured retry policies
                return Uni.createFrom().completionStage(message.nack(throwable));
            });
    }
}
```

---

### 5. Evaluate: Critical Decisions and Quantified Impact

#### Engineering Decisions and Trade-offs

1.  **Quarkus vs. Spring Boot (Runtime Migration):**
    *   *Decision:* We opted for Quarkus compiled to a native binary with GraalVM instead of updating to the newest Spring Boot versions.
    *   *Trade-off:* While native compilation extended our CI/CD pipeline times from 2 to 12 minutes, it slashed idle RAM usage by 90% (from 800MB to 80MB) and dropped startup times from 14 seconds to a mere 15 milliseconds. This enabled lightning-fast elastic scaling in Kubernetes during sudden traffic surges without degrading user experience.
2.  **Asynchronous Choreography (RabbitMQ) vs. Synchronous Orchestration (REST/gRPC):**
    *   *Decision:* For multi-step business logic (Order -> Stock -> Invoice), we chose publishing events on RabbitMQ over chaining direct HTTP calls.
    *   *Trade-off:* Debugging and tracing distributed transactions became more complex, requiring *Correlation IDs* injected into event headers. However, we achieved complete fault tolerance; if the billing microservice goes offline, the system continues running, and orders are safely queued instead of lost.
3.  **Kong API Gateway vs. Application-Level Routing:**
    *   *Decision:* We deployed Kong at the system's operational boundary to centralize OAuth2 authentication and request rate limiting.
    *   *Trade-off:* It added a minor network hop (~2ms latency) but completely freed microservices from verifying JWT signatures and enforcing security rules, simplifying backend business logic.

#### Quantified Business Impact

*   **25% Reduction in System Latency:** Average global response times for critical business transactions dropped from 320ms to 240ms due to non-blocking processing and eliminating nested cascading HTTP calls.
*   **Infrastructure Efficiency & 60% Cloud Cost Savings:** Replacing heavy monolithic instances with lightweight, dynamically scaled Quarkus Native containers lowered CPU and RAM utilization, saving 60% in monthly cloud infrastructure bills.
*   **99.99% Availability During Peak Traffic:** The resilience provided by RabbitMQ queues and microservice decoupling ensured transaction success rates rose from 98.2% to 99.99%, completely eliminating downtime during flash sales.

---

### 6. Create: The Foundation for Innovation and Scalability

The new reactive microservices architecture did not just solve historical performance issues; it established an extensible platform for the company's future tech innovations:

*   **Enabling Event-Sourcing Architectures:** The reactive infrastructure built on RabbitMQ allows us to capture and persist the complete historical sequence of business events, providing a foundation for rigorous financial audits and time-series customer behavior analytics.
*   **Transitioning to Native Serverless:** Thanks to Quarkus's instant startup, the system is primed to migrate sporadic, heavy tasks (like bulk PDF invoice generation) to serverless computing models like Knative, reducing active compute costs to zero during idle periods.
*   **Real-Time Predictive AI Integration:** The continuous stream of transaction events on the RabbitMQ bus allows us to easily plug in asynchronous fraud-detection AI microservices. These models evaluate transactions in real time without introducing any delay into the user's checkout journey.

**Architectural Lessons Learned:**
1.  *Data boundaries are sacred:* Every microservice must strictly own its database; sharing database tables is a direct path to coupled failure.
2.  *Design for failure:* The infrastructure must tolerate any individual service outage; isolation and controlled queue buffers ensure the business never stops.
3.  *Observability from day zero:* In a distributed system, correlated logs and distributed traces are not optional features; they are the only flashlights available in a complex system.
