---
layout: project
title: "Motor de Anomalías en Tiempo Real"
short_title: "Streaming Analytics"
image: "/assets/img/diagrams/streaming.png"
status: "ACTIVO"
metric1_label: "Latencia"
metric1_val: "< 50ms"
metric2_label: "Motor"
metric2_val: "Apache Flink / Kafka"
align: right
lang: es
order: 3
category: data
---
Un motor de streaming con estado sobre Apache Flink y Kafka que ingiere miles de eventos por segundo y dispara alertas de anomalías en menos de 50 ms. Reemplazó la detección por lotes nocturna — que revelaba fraudes y caídas horas después del daño — con un reflejo en tiempo real que bloquea cuentas comprometidas antes de que las transacciones se liquiden.
<!--more-->

### Contexto

La detección corría en jobs batch nocturnos. Para cuando el reporte de seguridad de las 3 AM se ejecutaba, las cuentas vaciadas y las fallas de microservicios ya tenían horas. El enfoque batch además golpeaba la base de datos con picos de escritura de logs de auditoría y no tenía mitigación automatizada — todo esperaba a que un humano leyera un reporte matutino.

El requisito era detectar anomalías conforme ocurren y actuar en milisegundos, no en horas.

### Enfoque

Los productores publican en Kafka; Flink consume flujos particionados agrupados por usuario, los evalúa en ventanas de tiempo con estado tolerante a fallos, y escribe las alertas a un camino de baja latencia.

**Ingesta:** Kafka desacopla los servicios operativos de los workers analíticos.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Microservicios / IoT" as Producers
queue "Apache Kafka\n(Bus de Eventos)" as Kafka
node "Ingesta Flink\n(Source Operator)" as Source

Producers --> Kafka : Flujo crudo
Kafka --> Source : Consumo particionado
@enduml
```

**Estado en ventanas:** los flujos agrupados entran en ventanas de tiempo; RocksDB guarda los contadores en checkpoints para que el motor sobreviva caídas de nodo sin perder la cuenta.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Operador 'Map' Flink" as Map
node "Ventana\n(10s)" as Window
node "Memoria de Estado\n(RocksDB)" as RocksDB
node "Alerta de Anomalía" as Alert

Map --> Window : Flujos agrupados (keyed)
Window <--> RocksDB : Checkpoints
Window --> Alert : Umbral superado
@enduml
```

**Camino de alerta:** el sink omite el warehouse y escribe a Redis, disparando mitigación automatizada y escalado humano de inmediato.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Arquitectura de Streaming en Tiempo Real" {
  [Sistemas Operativos] --> [Bus de Eventos (Kafka)]

  package "Motor Apache Flink" {
    [Fuente Kafka] --> [Operador KeyBy()]
    [Operador KeyBy()] --> [Agregación TimeWindow()]
    [Agregación TimeWindow()] ..> [Checkpoints RocksDB] : Tolerancia a fallos
    [Agregación TimeWindow()] --> [Destino (Sink) de Alertas]
  }

  [Destino (Sink) de Alertas] --> [Caché Redis] : Lectura rápida
  [Caché Redis] --> [APIs Mitigación Fraude] : Auto-bloqueo
  [Destino (Sink) de Alertas] --> [Slack / PagerDuty] : Escalado humano
}
@enduml
```

### Implementación

Un `KeyedProcessFunction` lleva el conteo de fallos por usuario en el estado de Flink y usa un timer de tiempo de procesamiento para expirar la ventana — tres logins fallidos en 10 segundos emiten una alerta; un éxito o el timer reinician la cuenta:

```java
public class LoginFailureDetector
        extends KeyedProcessFunction<String, LoginEvent, Alert> {

    private transient ValueState<Integer> failureCount;
    private transient ValueState<Long> timer;

    @Override
    public void open(Configuration cfg) {
        failureCount = getRuntimeContext().getState(
            new ValueStateDescriptor<>("failure-count", Types.INT));
        timer = getRuntimeContext().getState(
            new ValueStateDescriptor<>("active-timer", Types.LONG));
    }

    @Override
    public void processElement(LoginEvent e, Context ctx, Collector<Alert> out) throws Exception {
        if ("SUCCESS".equals(e.status)) { clear(ctx); return; }

        int count = Optional.ofNullable(failureCount.value()).orElse(0) + 1;
        failureCount.update(count);

        if (count == 1) { // arranca la ventana de 10s en el primer fallo
            long t = ctx.timerService().currentProcessingTime() + 10_000;
            ctx.timerService().registerProcessingTimeTimer(t);
            timer.update(t);
        }

        if (count >= 3) {
            out.collect(new Alert(e.userId, "3 logins fallidos en 10s",
                                  ctx.timerService().currentProcessingTime()));
            clear(ctx); // limpiar de inmediato para evitar alarmas duplicadas
        }
    }

    @Override
    public void onTimer(long ts, OnTimerContext ctx, Collector<Alert> out) throws Exception {
        failureCount.clear(); timer.clear(); // la ventana expiró sin alcanzar el umbral
    }
}
```

### Decisiones de diseño

- **Flink en vez de Spark Streaming.** Procesamiento real por evento en lugar de micro-lotes (500 ms–2 s), demasiado lentos para frenar una transacción fraudulenta en vuelo.
- **Backend de estado RocksDB en vez de en memoria.** Mantiene el estado fuera del heap de la JVM en SSD local — sin pausas de GC bajo carga, y el estado puede crecer a terabytes.
- **Kafka particionado por userId.** Todos los eventos de una cuenta caen en el mismo worker y en orden, así que sin locks distribuidos y con conteo por usuario limpio.

### Resultados

- **Latencia de alerta: batch de 24 horas → menos de 45 ms** (~99.9% más rápido).
- **$240k+/mes en pérdidas por fraude evitadas** al bloquear cuentas comprometidas antes de liquidar transacciones.
- **32% menos carga de base de datos** frente al viejo enfoque de high-polling.

### Qué habilitó

La columna de streaming abre la puerta a umbrales adaptativos vía aprendizaje online (en vez de reglas estáticas) y respuestas SRE autónomas — Flink detectando telemetría con forma de DDoS y disparando escalado o throttling en Kubernetes de forma automática.
