---
layout: project
title: "Portal B2B Marketplace"
short_title: "MICROSERVICIOS"
image: "/assets/img/microservices.webp"
version: "v4.0.2"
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
Un monolito es un punto de orgullo, hasta que se convierte en un punto único de fallo. Esta migración desmanteló un sistema Spring Boot heredado pieza por pieza, reemplazando sus costuras rígidas con microservicios Quarkus capaces de respirar, escalar y fallar de forma independiente entre sí. El resultado fue una reducción del 25% en la latencia de respuesta, no como un accidente de optimización, sino como la consecuencia natural de construir algo arquitectónicamente honesto desde sus cimientos.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

El sistema heredado era víctima de su propio éxito. Lo que comenzó como una aplicación Spring Boot cohesiva y fácil de gestionar se transformó con los años en una maraña indescifrable de dominios entrelazados. El procesamiento de pedidos compartía CPU y memoria con el catálogo de productos y el motor de facturación. En días de alta demanda, un pico imprevisto de transacciones acaparaba los hilos de ejecución de la base de datos, estrangulando al resto del portal. Si el módulo de facturación experimentaba una fuga de memoria por reportes pesados, todo el marketplace B2B caía por completo, impidiendo incluso que los usuarios iniciaran sesión.

El escalado horizontal del monolito requería levantar instancias completas de 800 MB de RAM, replicando código innecesario y desperdiciando recursos de infraestructura. La ausencia de límites claros entre dominios de datos provocaba bloqueos a nivel de tablas en la base de datos relacional compartida. Nos enfrentábamos a un cuello de botella sistémico que no se solucionaba añadiendo más servidores, sino redefiniendo la autonomía del software.

Para comprender la transición, es fundamental asimilar tres conceptos tecnológicos clave:
1. **Arquitectura de Microservicios:** Un patrón de diseño de software en el que una aplicación compleja se compone de servicios autónomos pequeños y altamente especializados que se comunican entre sí mediante protocolos ligeros y bien definidos.
2. **API Gateway (Kong):** Un proxy inverso que actúa como el punto de entrada único para todos los clientes. Distribuye de forma dinámica el tráfico de red, gestiona la autenticación, la tasa de peticiones (rate limiting) y garantiza que el backend permanezca oculto y seguro.
3. **Mensajería Reactiva Asíncrona (RabbitMQ):** Un intermediario de mensajería (Message Broker) que permite la comunicación no bloqueante entre servicios. En lugar de llamarse directamente entre sí de manera síncrona, los microservicios publican y consumen eventos a través de colas, garantizando el procesamiento eventual de las tareas incluso si algunos servicios están inactivos.

---

### 2. Comprender: La Analogía del Sistema de Mensajería Especializado

Para explicar esta transformación a cualquier persona ajena a la tecnología, podemos imaginar las operaciones internas de una gran corporación de comercio internacional.

*   **El Caos del Monolito:** Imagine que toda la corporación depende de un único mensajero general en su oficina. Este mensajero debe preparar el café, recibir a las visitas, archivar las facturas, empaquetar los envíos en el almacén y llevar los paquetes al puerto nacional. Si este mensajero se tropieza en el pasillo y se lesiona (una fuga de memoria o un hilo bloqueado en el monolito), toda la empresa se paraliza al instante. Nadie puede comprar, nadie puede facturar y nadie puede responder llamadas porque el único motor operativo está fuera de servicio.
*   **La Solución de Microservicios:** En su lugar, decidimos descentralizar. Creamos departamentos autónomos especializados. El departamento de pedidos tiene su propio mensajero dedicado; el de inventario tiene otro y el de facturación cuenta con su propio personal calificado.
    *   **El API Gateway (Kong)** actúa como la recepción principal del edificio: recibe a las visitas, verifica su identidad y las redirige al mensajero exacto del departamento que necesitan.
    *   **El Bus de Eventos (RabbitMQ)** funciona como una pizarra magnética de tareas en el pasillo central. Cuando el mensajero de pedidos recibe un contrato, no va corriendo a interrumpir al mensajero de inventario. Simplemente escribe una nota en la pizarra: *"Pedido #482 Creado"*. El mensajero de inventario, a su propio ritmo y sin bloquear al primero, lee la pizarra, retira la nota y procede a reservar los productos del almacén. Si el mensajero de facturación ha salido a almorzar, las notas se acumulan ordenadamente en la pizarra; en cuanto regresa, procesa todas las pendientes sin haber perdido un solo detalle ni haber retrasado la recepción de nuevos pedidos.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

El desmantelamiento del monolito se realizó aplicando de manera estricta el **Patrón del Higo Estrangulador (Strangler Fig Pattern)**. Colocamos a Kong API Gateway frente al monolito heredado y comenzamos a interceptar rutas de API específicas, redirigiendo el tráfico gradualmente hacia los nuevos servicios en Quarkus.

A continuación se muestra la evolución del sistema a través de tres diagramas que ilustran el flujo técnico y la topología de red:

#### Flujo Original: Acoplamiento Crítico y Base de Datos Compartida
El sistema inicial sufría de un acoplamiento severo a nivel lógico y de persistencia, donde cualquier fallo en un dominio colapsaba la base de datos monolítica y el runtime compartido:

```plantuml
@startuml
!option handwritten true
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

#### Fase de Transición: Aplicación del Patrón del Higo Estrangulador con Kong API Gateway
Introdujimos a Kong como el escudo perimetral. Esto nos permitió redirigir rutas específicas (como la gestión de pedidos y la autenticación) a contenedores ligeros de Quarkus mientras el tráfico residual seguía siendo atendido por el monolito heredado:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

cloud "Aplicaciones Cliente" as Client
node "API Gateway\n(Kong)" as Gateway
node "Monolito Legacy" as Legacy
node "Servicio Quarkus\n(Dominio Pedidos)" as Orders
node "Servicio Quarkus\n(Dominio Auth)" as Auth

Client -> Gateway
Gateway --> Legacy : Tráfico Residual
Gateway --> Orders : Ruta API Pedidos
Gateway --> Auth : Ruta API Auth
@enduml
```

#### Arquitectura Destino: Ecosistema Event-Driven Desacoplado y Reactivo
En el diseño final, los servicios se encuentran completamente desacoplados. La sincronía se limita a consultas inmediatas de lectura controladas por el Gateway, mientras que las transacciones y modificaciones de estado se orquestan mediante eventos asíncronos en RabbitMQ. Cada microservicio cuenta con su propia base de datos optimizada para su dominio:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "El Ecosistema del Marketplace B2B" {
  [Frontend (Vue 3)] --> [API Gateway]
  
  [API Gateway] --> [Servicio Auth]
  [API Gateway] --> [Servicio Catálogo]
  [API Gateway] --> [Servicio Pedidos]
  
  queue "Bus de Eventos (RabbitMQ)" as Bus
  
  [Servicio Pedidos] --> Bus : Evento "PedidoCreado"
  Bus --> [Servicio Inventario] : Consume & Reserva
  Bus --> [Servicio Facturación] : Consume & Factura
  
  database "DB Dominio 1" as DB1
  database "DB Dominio 2" as DB2
  
  [Servicio Catálogo] --> DB1
  [Servicio Pedidos] --> DB2
}
@enduml
```

---

### 4. Aplicar: La Implementación y el Código Real

Para garantizar un rendimiento sobresaliente y un consumo mínimo de memoria, implementamos los consumidores de eventos asíncronos utilizando **Quarkus con SmallRye Reactive Messaging** y la biblioteca reactiva **Mutiny**. 

A continuación se muestra el código real y de alta calidad del consumidor encargado de procesar la creación de pedidos en el microservicio de inventario. Este código deserializa de forma segura el payload JSON de RabbitMQ, ejecuta una transacción reactiva para reservar el inventario y maneja de manera defensiva cualquier error de procesamiento mediante políticas de confirmación manual (ACK/NACK):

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
     * Consume eventos "order-created" desde RabbitMQ de forma reactiva.
     * Utiliza confirmación manual para garantizar la entrega de mensajes (at-least-once).
     */
    @Incoming("orders-in")
    @Acknowledgment(Acknowledgment.Strategy.MANUAL)
    @Blocking // Delega la ejecución a un pool de hilos worker para no bloquear el loop reactivo de I/O
    @Transactional
    public Uni<Void> processOrderCreatedEvent(Message<String> message) {
        String payload = message.getPayload();
        LOG.infof("Recibiendo evento crudo de pedido desde RabbitMQ: %s", payload);

        return Uni.createFrom().item(payload)
            .onItem().transformToUni(rawPayload -> {
                try {
                    // Deserialización segura del JSON
                    OrderCreatedEvent event = objectMapper.readValue(rawPayload, OrderCreatedEvent.class);
                    LOG.infof("Procesando reserva de inventario para el Pedido ID: %s", event.getOrderId());
                    
                    // Ejecuta la lógica de dominio para reservar el stock físico en la base de datos
                    inventoryService.reserveStock(event.getOrderId(), event.getItems());
                    
                    LOG.infof("Inventario reservado con éxito para el Pedido ID: %s. Enviando ACK.", event.getOrderId());
                    // Acepta el mensaje en RabbitMQ
                    return Uni.createFrom().completionStage(message.ack());
                } catch (IOException e) {
                    LOG.errorf(e, "Error al deserializar el payload del evento: %s", rawPayload);
                    // Rechaza el mensaje debido a formato inválido (va directo a la Dead Letter Queue)
                    return Uni.createFrom().completionStage(message.nack(e));
                }
            })
            .onFailure().recoverWithUni(throwable -> {
                LOG.error("Fallo crítico al procesar el evento de inventario. Rechazando mensaje.", throwable);
                // Rechaza el mensaje en el broker para habilitar reintentos automáticos
                return Uni.createFrom().completionStage(message.nack(throwable));
            });
    }
}
```

---

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

#### Decisiones de Ingeniería y Trade-Offs

1.  **Quarkus frente a Spring Boot (Migración de Runtime):**
    *   *Decisión:* Optamos por Quarkus compillado de forma nativa con GraalVM en lugar de actualizar a las versiones más nuevas de Spring Boot.
    *   *Trade-off:* Aunque la compilación nativa extendía los tiempos del pipeline de CI/CD de 2 a 12 minutos, redujo el uso de memoria en un 90% (de 800MB a 80MB en reposo) y el tiempo de arranque de 14 segundos a escasos 15 milisegundos. Esto nos permitió hacer despliegues elásticos e instantáneos en Kubernetes ante variaciones abruptas de tráfico sin degradar la experiencia de usuario.
2.  **Coreografía Asíncrona (RabbitMQ) frente a Orquestación Síncrona (REST/gRPC):**
    *   *Decisión:* Para la lógica de negocio multietapa (Pedido -> Stock -> Factura), elegimos publicar eventos en RabbitMQ en lugar de encadenar llamadas HTTP directas.
    *   *Trade-off:* La depuración y la trazabilidad de transacciones distribuidas se tornó más compleja, requiriendo identificadores de correlación (*Correlation IDs*) en las cabeceras de los eventos. Sin embargo, ganamos tolerancia completa ante fallas; si el microservicio de facturación se desconecta, el sistema sigue operando y los pedidos no se pierden, se encolan.
3.  **Kong API Gateway frente a Enrutamiento a nivel de Aplicación:**
    *   *Decisión:* Implementamos Kong en la frontera operativa del sistema para centralizar la autenticación OAuth2 y el control de flujo de peticiones.
    *   *Trade-off:* Añadió un salto de red adicional (aproximadamente 2ms de latencia), pero liberó a todos los microservicios individuales de la responsabilidad de validar tokens JWT y aplicar reglas de seguridad, garantizando una implementación homogénea y simplificando el código del backend.

#### Impacto del Proyecto Cuantificado en Negocio

*   **Reducción del 25% en la Latencia del Sistema:** El tiempo medio de respuesta global de las transacciones críticas de negocio disminuyó de 320ms a 240ms gracias al procesamiento no bloqueante y la eliminación de llamadas síncronas anidadas en cascada.
*   **Eficiencia de Infraestructura y Ahorro del 60% en Costos Cloud:** Al sustituir las instancias monolíticas pesadas por contenedores ligeros de Quarkus Native escalados dinámicamente, disminuimos la ocupación de CPU y RAM, logrando una reducción del 60% en los costos mensuales de la infraestructura cloud.
*   **Tasa de Disponibilidad del 99.99% durante Picos Operativos:** La resiliencia aportada por las colas de RabbitMQ y el desacoplamiento de servicios permitieron que las tasas de éxito en el procesamiento de transacciones subieran del 98.2% al 99.99%, eliminando por completo los errores de indisponibilidad del portal de cara al cliente.

---

### 6. Crear: La Fundación para la Innovación y Escalabilidad

La nueva arquitectura reactiva de microservicios no solo resolvió los problemas históricos de rendimiento, sino que estableció una plataforma escalable para la innovación tecnológica de la compañía:

*   **Habilitación de Arquitectura de Event-Sourcing:** La infraestructura reactiva montada sobre RabbitMQ nos permite capturar y persistir la secuencia histórica completa de eventos de negocio, sentando las bases para auditar auditorías financieras rigurosas y realizar análisis temporales de comportamiento de clientes.
*   **Transición a Serverless Nativo:** Gracias al arranque instantáneo de Quarkus, el sistema está listo para migrar tareas pesadas o intermitentes (como la generación masiva de PDFs de facturas) a modelos de cómputo serverless como Knative, reduciendo el costo de cómputo a cero cuando el sistema está ocioso.
*   **Frontera para IA Predictiva en Tiempo Real:** El flujo constante de eventos de transacciones en el bus de RabbitMQ permite conectar microservicios inteligentes de detección de fraude en tiempo real, los cuales evalúan las transacciones de manera asíncrona mediante modelos matemáticos de aprendizaje automático sin interferir en absoluto en la velocidad del proceso de compra del usuario.

**Lecciones de Arquitectura Aprendidas:**
1.  *La frontera del dato es sagrada:* Cada microservicio debe ser dueño absoluto de su propia base de datos; compartir tablas de datos es el camino directo al fracaso del desacoplamiento.
2.  *Diseño a la defensiva:* La infraestructura debe tolerar la caída de cualquier pieza individual; el aislamiento y el desbordamiento controlado de colas garantizan que el negocio nunca se detenga.
3.  *Observabilidad integrada desde el día cero:* En un ecosistema distribuido, los logs correlacionados y las trazas distribuidas no son herramientas opcionales, son las únicas linternas disponibles en la oscuridad del sistema distribuido.
