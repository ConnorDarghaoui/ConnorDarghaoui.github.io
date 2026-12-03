---
layout: project
title: "Real-Time Anomaly Engine"
short_title: "Streaming Analytics"
image: "/assets/img/diagrams/streaming.png"
status: "ACTIVE"
metric1_label: "Latency"
metric1_val: "< 50ms"
metric2_label: "Engine"
metric2_val: "Apache Flink / Kafka"
align: right
lang: en
order: 3
category: data
---
A stateful streaming engine on Apache Flink and Kafka that ingests thousands of events per second and fires anomaly alerts in under 50 ms. It replaced overnight batch detection — which surfaced fraud and outages hours after the damage was done — with a real-time reflex that blocks compromised accounts before transactions clear.
<!--more-->

### Context

Detection ran on overnight batch jobs. By the time the 3 AM security report ran, drained accounts and microservice failures were hours old. The batch approach also hammered the database with audit-log write spikes and had no automated mitigation — everything waited for a human reading a morning report.

The requirement was to catch anomalies as they happen and act on them within milliseconds, not hours.

### Approach

Producers publish to Kafka; Flink consumes partitioned streams keyed by user, evaluates them in time windows with fault-tolerant state, and writes alerts to a low-latency path.

**Ingestion:** Kafka decouples operational services from the analytical workers.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Microservices / IoT" as Producers
queue "Apache Kafka\n(Event Bus)" as Kafka
node "Flink Ingestion\n(Source Operator)" as Source

Producers --> Kafka : Raw event streams
Kafka --> Source : Partitioned consumption
@enduml
```

**Windowed state:** keyed streams flow into time windows; RocksDB holds the checkpointed counters so the engine survives node crashes without losing count.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Flink Map Operator" as Map
node "Window\n(10s)" as Window
node "State Backend\n(RocksDB)" as RocksDB
node "Anomaly Alert" as Alert

Map --> Window : Keyed streams
Window <--> RocksDB : Checkpoint state
Window --> Alert : Threshold surpassed
@enduml
```

**Alert path:** the sink skips the warehouse and writes to Redis, driving automated mitigation and human escalation immediately.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Real-Time Streaming Architecture" {
  [Operational Systems] --> [Kafka Event Bus]

  package "Apache Flink Engine" {
    [Kafka Source] --> [KeyBy() Operator]
    [KeyBy() Operator] --> [TimeWindow() Aggregation]
    [TimeWindow() Aggregation] ..> [RocksDB Checkpoints] : Fault tolerance
    [TimeWindow() Aggregation] --> [Alert Sink]
  }

  [Alert Sink] --> [Redis Cache] : Fast read layer
  [Redis Cache] --> [Fraud Mitigation APIs] : Auto-block
  [Alert Sink] --> [Slack / PagerDuty] : Human escalation
}
@enduml
```

### Implementation

A `KeyedProcessFunction` tracks per-user failure counts in Flink state and uses a processing-time timer to expire the window — three failed logins inside 10 seconds emits an alert; a success or the timer resets the count:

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

        if (count == 1) { // start the 10s window on the first failure
            long t = ctx.timerService().currentProcessingTime() + 10_000;
            ctx.timerService().registerProcessingTimeTimer(t);
            timer.update(t);
        }

        if (count >= 3) {
            out.collect(new Alert(e.userId, "3 failed logins within 10s",
                                  ctx.timerService().currentProcessingTime()));
            clear(ctx); // clear immediately to avoid duplicate alarms
        }
    }

    @Override
    public void onTimer(long ts, OnTimerContext ctx, Collector<Alert> out) throws Exception {
        failureCount.clear(); timer.clear(); // window elapsed without hitting threshold
    }
}
```

### Trade-offs

- **Flink over Spark Streaming.** True per-event processing instead of micro-batches (500 ms–2 s), which is too slow to stop a fraudulent transaction mid-flight.
- **RocksDB state backend over in-memory.** Keeps state off the JVM heap on local SSD — no GC pauses under load, and state can grow to terabytes.
- **Kafka partitioned by userId.** All events for one account land on the same worker in order, so no distributed locks and clean per-user counting.

### Results

- **Alert latency: 24-hour batch → under 45 ms** (~99.9% faster).
- **$240k+/month in fraud losses avoided** by blocking compromised accounts before transactions cleared.
- **32% less database load** versus the old high-polling approach.

### What it enabled

The streaming backbone opens the door to adaptive thresholds via online learning (instead of static rules) and autonomous SRE responses — Flink detecting DDoS-shaped telemetry and triggering Kubernetes scaling or throttling automatically.
