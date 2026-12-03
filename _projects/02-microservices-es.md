---
layout: project
title: "Portal B2B Marketplace"
short_title: "Microservicios"
image: "/assets/img/diagrams/microservices.png"
status: "LIVE"
metric1_label: "Tiempo de Respuesta"
metric1_val: "-25% Latencia"
metric2_label: "Backend"
metric2_val: "Quarkus / Vue 3"
align: right
lang: es
order: 10
category: fullstack
---
Una migración que rompió un monolito Spring Boot heredado en microservicios Quarkus independientes, usando el patrón Strangler Fig para mover el tráfico sin una reescritura de golpe. La latencia de respuesta bajó 25% y los costos cloud 60%, gracias a la compilación nativa y la comunicación asíncrona basada en eventos.
<!--more-->

### Contexto

El monolito era víctima de su propio éxito. El procesamiento de pedidos compartía CPU, memoria y una única base de datos con el catálogo y la facturación. En días pico, un aumento de transacciones agotaba el pool de conexiones y ahogaba al resto del portal; una fuga de memoria en la facturación por lotes podía tumbar todo el marketplace, incluido el login básico.

Escalar horizontalmente significaba clonar instancias de 800 MB de todo, y la base de datos compartida generaba bloqueos a nivel de tabla entre dominios que no tenían relación. Agregar servidores no lo resolvía — el cuello de botella era la falta de límites.

### Enfoque

El desmantelamiento se hizo con el **patrón Strangler Fig**: poner un API gateway Kong frente al monolito y luego ir separando rutas dominio por dominio, redirigiendo cada una a un nuevo servicio Quarkus hasta no dejar nada atrás.

**Antes — base de datos compartida, fallo acoplado:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Monolito Heredado (Spring Boot)" {
  [Gestor Pedidos] <--> [Inventario]
  [Inventario] <--> [Facturación]
  [Facturación] <--> [Autenticación]
}
database "BD Monolítica" as DB

[Gestor Pedidos] --> DB
[Inventario] --> DB
[Facturación] --> DB
@enduml
```

**Transición — Kong enruta el tráfico por dominio:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

cloud "Aplicaciones Cliente" as Client
node "API Gateway\n(Kong)" as Gateway
node "Monolito Legacy" as Legacy
node "Servicio Quarkus\n(Dominio Pedidos)" as Orders
node "Servicio Quarkus\n(Dominio Auth)" as Auth

Client -> Gateway
Gateway --> Legacy : Tráfico residual
Gateway --> Orders : Ruta API Pedidos
Gateway --> Auth : Ruta API Auth
@enduml
```

**Destino — desacoplado, basado en eventos, base de datos por servicio:**

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Marketplace B2B" {
  [Frontend (Vue 3)] --> [API Gateway]

  [API Gateway] --> [Servicio Auth]
  [API Gateway] --> [Servicio Catálogo]
  [API Gateway] --> [Servicio Pedidos]

  queue "Bus de Eventos (RabbitMQ)" as Bus

  [Servicio Pedidos] --> Bus : Evento "PedidoCreado"
  Bus --> [Servicio Inventario] : Consume & reserva
  Bus --> [Servicio Facturación] : Consume & factura

  database "BD Dominio 1" as DB1
  database "BD Dominio 2" as DB2

  [Servicio Catálogo] --> DB1
  [Servicio Pedidos] --> DB2
}
@enduml
```

Las mutaciones de estado fluyen como eventos asíncronos en RabbitMQ; las llamadas síncronas se limitan a lecturas inmediatas en el gateway. Cada servicio es dueño de su propia base de datos.

### Implementación

Los consumidores están construidos con Quarkus, SmallRye Reactive Messaging y Mutiny. El consumidor de inventario deserializa el payload de RabbitMQ, reserva stock en una transacción reactiva y usa ACK/NACK manual para que un mensaje malo vaya a la dead-letter queue en lugar de perderse o reintentarse para siempre:

```java
@ApplicationScoped
public class OrderCreatedEventConsumer {

    private static final Logger LOG = Logger.getLogger(OrderCreatedEventConsumer.class);

    @Inject ObjectMapper objectMapper;
    @Inject InventoryService inventoryService;

    @Incoming("orders-in")
    @Acknowledgment(Acknowledgment.Strategy.MANUAL)
    @Blocking // pool de hilos worker, mantiene libre el event loop de I/O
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
                    LOG.errorf(e, "Payload de evento inválido: %s", rawPayload);
                    return Uni.createFrom().completionStage(message.nack(e)); // -> dead-letter queue
                }
            })
            .onFailure().recoverWithUni(t -> {
                LOG.error("Fallo al procesar el evento de inventario; rechazando.", t);
                return Uni.createFrom().completionStage(message.nack(t));
            });
    }
}
```

### Decisiones de diseño

- **Quarkus nativo (GraalVM) en vez de actualizar Spring Boot.** La compilación nativa subió los tiempos de CI de 2 a 12 minutos, pero recortó la RAM en reposo un 90% (800 MB → 80 MB) y el arranque de 14 s a ~15 ms — que es lo que hace viable el escalado elástico rápido ante picos de tráfico.
- **Coreografía asíncrona (RabbitMQ) en vez de orquestación síncrona.** La trazabilidad distribuida se complicó y requirió correlation IDs en las cabeceras de eventos, pero el sistema tolera que un servicio esté caído: si facturación está offline, los pedidos se encolan en lugar de fallar.
- **Kong en la frontera en vez de enrutamiento en la app.** Suma ~2 ms por salto, pero centraliza OAuth2 y rate limiting para que los servicios no reimplementen la autenticación cada uno.

### Resultados

- **25% menos latencia** en transacciones críticas (320 ms → 240 ms), por el procesamiento no bloqueante y la eliminación de llamadas HTTP en cascada.
- **60% menos costo cloud**, al reemplazar instancias monolíticas pesadas por contenedores nativos ligeros.
- **Disponibilidad del 98.2% al 99.99%** durante picos, porque los eventos encolados sobreviven a caídas de servicios individuales.

### Qué habilitó

El bus de eventos se volvió una plataforma, no solo plomería: un historial completo de eventos de negocio para auditoría y analítica de comportamiento, un camino limpio hacia serverless (Knative) para tareas intermitentes como PDFs masivos de facturas, y un punto donde conectar consumidores de detección de fraude en tiempo real sin sumar latencia al checkout.
