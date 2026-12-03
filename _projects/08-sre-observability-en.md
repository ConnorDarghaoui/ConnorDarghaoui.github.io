---
layout: project
title: "SRE Observability Control Tower"
short_title: "SRE & Observability"
image: "/assets/img/diagrams/sre-observability.png"
status: "HARDENED"
metric1_label: "Reliability"
metric1_val: "99.95% SLO"
metric2_label: "Stack"
metric2_val: "OpenTelemetry / Prometheus"
align: right
lang: en
order: 7
category: data
---
An SRE platform that replaced fragmented logs and static CPU alerts with unified telemetry, service-level objectives, and error-budget-based alerting. Alerts fire on customer impact, not noise — cutting MTTR 68% (52 → 16 min) and false positives 85%, against a 99.95% availability SLO.
<!--more-->

### Context

The infrastructure ran blind. Every service logged in a different format, so a degradation meant SSHing into containers and grepping by hand while users waited. There was no correlation between HTTP requests, slow queries, and CPU spikes, and alerting was built on static thresholds like "CPU > 80%" — over 90% false positives, so nobody trusted them.

The fix was to alert on what the customer actually experiences (SLIs against SLOs) instead of raw machine metrics, and to make every alert lead somewhere useful.

### Approach

Three telemetry pathways: unified collection, error-budget evaluation, and incident routing to runbooks.

**Collection:** OpenTelemetry gathers traces, metrics, and logs from every service and fans them out to the right stores.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Services\n(API, Workers, ETL)" as Services
node "OTel Collectors" as OTel
database "Metrics Store\n(Prometheus)" as Prom
database "Logs Store\n(Loki/ELK)" as Logs

Services --> OTel : Traces + Metrics + Logs
OTel --> Prom : Time-series metrics
OTel --> Logs : Structured logs
@enduml
```

**Evaluation:** SLIs feed an SLO/error-budget evaluator; only a burn-rate breach pages someone.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "SLI Pipelines" as SLI
node "SLO Evaluator\n(Error Budget)" as SLO
node "Alert Manager" as Alert
node "On-Call Rotation" as OnCall

SLI --> SLO : Availability / Latency
SLO --> Alert : Burn-rate breach
Alert --> OnCall : Routed incidents
@enduml
```

**Loop:** the alert links straight to a runbook; the incident is mitigated; the postmortem feeds action items back into code.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "SRE Observability Platform" {
  [Application Services] --> [OpenTelemetry Instrumentation]
  [OpenTelemetry Instrumentation] --> [Prometheus + Logs + Traces]

  [Prometheus + Logs + Traces] --> [SLO Dashboard]
  [SLO Dashboard] --> [Error Budget Policy]
  [Error Budget Policy] --> [Alertmanager]

  [Alertmanager] --> [PagerDuty / Slack]
  [PagerDuty / Slack] --> [Incident Runbooks]
  [Incident Runbooks] --> [Postmortem + Action Items]
}
@enduml
```

> **SLI / SLO / error budget:** an SLI measures what users get (e.g. % of non-5xx requests); an SLO is the target (99.95% over 30 days); the error budget is the 0.05% you're allowed to spend before you stop shipping risk.

### Implementation

The OTel Collector ingests OTLP over gRPC/HTTP, batches, and exports metrics to Prometheus and logs to Loki:

```yaml
# otel-collector-config.yaml
receivers:
  otlp:
    protocols: { grpc: { endpoint: 0.0.0.0:4317 }, http: { endpoint: 0.0.0.0:4318 } }

processors:
  batch: { timeout: 1s, send_batch_size: 256 }
  memory_limiter: { check_interval: 1s, limit_percentage: 75, spike_limit_percentage: 20 }

exporters:
  prometheus: { endpoint: "0.0.0.0:8889", namespace: "production_sre" }
  otlp/loki:  { endpoint: "http://loki:3100/otlp", tls: { insecure: true } }

service:
  pipelines:
    metrics: { receivers: [otlp], processors: [memory_limiter, batch], exporters: [prometheus] }
    logs:    { receivers: [otlp], processors: [memory_limiter, batch], exporters: [otlp/loki] }
```

Alerting is multi-window, multi-burn-rate: a fast 1-hour window pages on a 14.4× burn (whole monthly budget gone in ~2 days), a slower 6-hour window catches chronic degradations before they violate the SLO:

```yaml
{% raw %}
# prometheus-alerting-rules.yaml
groups:
  - name: slo-availability-alerts
    rules:
      - alert: ErrorBudgetBurnRateHigh          # fast burn: page now
        expr: |
          (sum(rate(http_requests_total{status=~"5.."}[1h]))
           / sum(rate(http_requests_total[1h]))) > (1 - 0.9995) * 14.4
        for: 2m
        labels: { severity: critical, tier: platform-sre }
        annotations:
          summary: "Critical error-budget burn rate"
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"

      - alert: ErrorBudgetBurnRateModerate       # slow burn: warn
        expr: |
          (sum(rate(http_requests_total{status=~"5.."}[6h]))
           / sum(rate(http_requests_total[6h]))) > (1 - 0.9995) * 3.0
        for: 15m
        labels: { severity: warning, tier: platform-sre }
        annotations:
          summary: "Moderate error-budget burn rate"
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"
{% endraw %}
```

### Trade-offs

- **OpenTelemetry over proprietary agents (Datadog/New Relic).** No vendor lock-in at the instrumentation layer — backends are swappable without recompiling — and ~60% lower licensing cost.
- **Prometheus over Elasticsearch for metrics.** Pull-based, expressive PromQL, and a much smaller resource footprint for time series.
- **Burn-rate alerts over static thresholds.** More upfront modeling, but alerts now correlate with real user impact instead of crying wolf at every CPU spike.

### Results

- **MTTR: 52 min → 16 min** (68% lower), from trace correlation and runbook links in every alert.
- **85% fewer false-positive alerts** after moving to SLO burn-rate alerting.
- **35% lower storage cost** via Loki/Prometheus compression and retention policies.

### What it enabled

With trustworthy telemetry, the next steps become tractable: auto-healing (Kubernetes scaling/pod recycles triggered off collector signals before an outage lands) and predictive capacity planning from historical Prometheus series to size scaling ahead of traffic peaks.
