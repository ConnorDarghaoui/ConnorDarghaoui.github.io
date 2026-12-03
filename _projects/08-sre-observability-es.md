---
layout: project
title: "Torre de Control SRE y Observabilidad"
short_title: "SRE & Observabilidad"
image: "/assets/img/diagrams/sre-observability.png"
status: "ROBUSTO"
metric1_label: "Confiabilidad"
metric1_val: "99.95% SLO"
metric2_label: "Stack"
metric2_val: "OpenTelemetry / Prometheus"
align: right
lang: es
order: 7
category: data
---
Una plataforma SRE que reemplazó logs fragmentados y alertas estáticas de CPU con telemetría unificada, objetivos de nivel de servicio y alertas basadas en presupuesto de error. Las alertas se disparan por impacto al cliente, no por ruido — reduciendo el MTTR 68% (52 → 16 min) y los falsos positivos 85%, contra un SLO de disponibilidad del 99.95%.
<!--more-->

### Contexto

La infraestructura operaba a ciegas. Cada servicio logueaba en un formato distinto, así que una degradación implicaba entrar por SSH a los contenedores y hacer grep a mano mientras los usuarios esperaban. No había correlación entre peticiones HTTP, queries lentas y picos de CPU, y las alertas se basaban en umbrales estáticos como "CPU > 80%" — más del 90% falsos positivos, así que nadie confiaba en ellas.

La solución fue alertar sobre lo que el cliente realmente experimenta (SLIs contra SLOs) en vez de métricas crudas de máquina, y lograr que cada alerta lleve a algo útil.

### Enfoque

Tres caminos de telemetría: recolección unificada, evaluación de presupuesto de error y enrutamiento de incidentes a runbooks.

**Recolección:** OpenTelemetry reúne trazas, métricas y logs de cada servicio y los reparte a los almacenes correctos.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Servicios\n(API, Workers, ETL)" as Services
node "Colectores OTel" as OTel
database "Almacén de Métricas\n(Prometheus)" as Prom
database "Almacén de Logs\n(Loki/ELK)" as Logs

Services --> OTel : Trazas + Métricas + Logs
OTel --> Prom : Métricas time-series
OTel --> Logs : Logs estructurados
@enduml
```

**Evaluación:** los SLIs alimentan un evaluador de SLO/presupuesto de error; solo una brecha de burn-rate llama a alguien.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Pipelines SLI" as SLI
node "Evaluador SLO\n(Error Budget)" as SLO
node "Alert Manager" as Alert
node "Rotación On-Call" as OnCall

SLI --> SLO : Disponibilidad / Latencia
SLO --> Alert : Brecha de burn-rate
Alert --> OnCall : Incidentes enrutados
@enduml
```

**Ciclo:** la alerta enlaza directo a un runbook; se mitiga el incidente; el postmortem devuelve acciones al código.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Plataforma SRE de Observabilidad" {
  [Servicios de Aplicación] --> [Instrumentación OpenTelemetry]
  [Instrumentación OpenTelemetry] --> [Prometheus + Logs + Trazas]

  [Prometheus + Logs + Trazas] --> [Dashboard de SLO]
  [Dashboard de SLO] --> [Política de Error Budget]
  [Política de Error Budget] --> [Alertmanager]

  [Alertmanager] --> [PagerDuty / Slack]
  [PagerDuty / Slack] --> [Runbooks de Incidente]
  [Runbooks de Incidente] --> [Postmortem + Acciones]
}
@enduml
```

> **SLI / SLO / presupuesto de error:** un SLI mide lo que reciben los usuarios (ej. % de peticiones sin 5xx); un SLO es la meta (99.95% en 30 días); el presupuesto de error es el 0.05% que puedes gastar antes de dejar de arriesgar releases.

### Implementación

El OTel Collector ingiere OTLP por gRPC/HTTP, agrupa y exporta métricas a Prometheus y logs a Loki:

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

Las alertas son multi-ventana y multi-burn-rate: una ventana rápida de 1 hora llama ante una quema de 14.4× (todo el presupuesto mensual en ~2 días), una ventana lenta de 6 horas atrapa degradaciones crónicas antes de violar el SLO:

```yaml
{% raw %}
# prometheus-alerting-rules.yaml
groups:
  - name: slo-availability-alerts
    rules:
      - alert: ErrorBudgetBurnRateHigh          # quema rápida: llamar ya
        expr: |
          (sum(rate(http_requests_total{status=~"5.."}[1h]))
           / sum(rate(http_requests_total[1h]))) > (1 - 0.9995) * 14.4
        for: 2m
        labels: { severity: critical, tier: platform-sre }
        annotations:
          summary: "Quema crítica de presupuesto de error"
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"

      - alert: ErrorBudgetBurnRateModerate       # quema lenta: advertir
        expr: |
          (sum(rate(http_requests_total{status=~"5.."}[6h]))
           / sum(rate(http_requests_total[6h]))) > (1 - 0.9995) * 3.0
        for: 15m
        labels: { severity: warning, tier: platform-sre }
        annotations:
          summary: "Quema moderada de presupuesto de error"
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"
{% endraw %}
```

### Decisiones de diseño

- **OpenTelemetry en vez de agentes propietarios (Datadog/New Relic).** Sin vendor lock-in en la capa de instrumentación — los backends son intercambiables sin recompilar — y ~60% menos costo de licencias.
- **Prometheus en vez de Elasticsearch para métricas.** Modelo pull, PromQL expresivo y una huella de recursos mucho menor para series de tiempo.
- **Alertas por burn-rate en vez de umbrales estáticos.** Más modelado inicial, pero las alertas ahora correlacionan con impacto real al usuario en lugar de gritar ante cada pico de CPU.

### Resultados

- **MTTR: 52 min → 16 min** (68% menos), por la correlación de trazas y los enlaces a runbooks en cada alerta.
- **85% menos falsos positivos** tras pasar a alertas por burn-rate del SLO.
- **35% menos costo de almacenamiento** vía compresión y políticas de retención en Loki/Prometheus.

### Qué habilitó

Con telemetría confiable, los siguientes pasos se vuelven tratables: auto-healing (escalado/reciclado de pods en Kubernetes disparado por señales del collector antes de que aterrice una caída) y planificación predictiva de capacidad desde las series históricas de Prometheus para dimensionar el escalado antes de los picos de tráfico.
