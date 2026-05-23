---
layout: project
title: "Torre de Control SRE y Observabilidad"
short_title: "SRE & OBSERVABILIDAD"
image: "/assets/img/sre-observability.webp"
version: "v1.0.0"
status: "ROBUSTO"
metric1_label: "Confiabilidad"
metric1_val: "99.95% SLO"
metric2_label: "Stack"
metric2_val: "OpenTelemetry / Prometheus"
align: right
lang: es
order: 6
category: data
---
Sin observabilidad, la confiabilidad es una suposición. Esta plataforma transformó logs fragmentados y alertas improvisadas en una torre de control SRE disciplinada: telemetría unificada, objetivos de nivel de servicio y flujos de incidentes que priorizan el impacto real al cliente por encima del ruido operativo. El resultado fue detección más rápida, escalamiento más preciso y una organización capaz de defender el uptime con evidencia.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

Antes de la implementación de la plataforma de observabilidad, la infraestructura operaba a ciegas. Cada servicio web, worker de fondo y pipeline de datos generaba logs de manera independiente en formatos inconsistentes (texto plano, JSON sin esquema, logs de stack trace gigantescos). Ante una degradación de servicio, los ingenieros debían ingresar por SSH a múltiples contenedores y realizar búsquedas manuales con `grep` mientras el tiempo de caída afectaba a miles de usuarios. No existía correlación temporal entre las llamadas HTTP entrantes, las consultas de base de datos lentas y el consumo de CPU. Las alertas se basaban en umbrales estáticos y simplistas (como "uso de CPU > 80%"), lo que causaba fatiga por alertas, con más del 90% de ellas siendo falsos positivos y desactivadas en la práctica.

Para establecer un lenguaje común entre el equipo técnico y de producto, definimos un glosario de tres conceptos fundamentales:
*   **SLI (Service Level Indicator / Indicador de Nivel de Servicio):** Una métrica cuantitativa específica que mide el rendimiento de un servicio en tiempo real. Por ejemplo, la proporción de peticiones HTTP exitosas (código de respuesta < 500) dividida entre el total de peticiones válidas.
*   **SLO (Service Level Objective / Objetivo de Nivel de Servicio):** La meta cuantitativa objetivo de disponibilidad o rendimiento que se define para un SLI durante un período determinado. Por ejemplo, garantizar que el 99.95% de las peticiones tengan éxito durante una ventana móvil de 30 días.
*   **Presupuesto de Error (Error Budget):** El margen de error permitido (100% - SLO) antes de violar el acuerdo de nivel de servicio. Representa la cantidad de fallos admisibles en los que se puede incurrir para experimentar con nuevas características o tolerar caídas imprevistas (para un SLO del 99.95%, el presupuesto de error es de 0.05%).

### 2. Comprender: La Analogía del Monitor de la Unidad de Cuidados Intensivos (UCI)

Imaginemos un hospital moderno de alta complejidad. En el esquema tradicional y caótico, una enfermera debe visitar manualmente a cada paciente una vez al día para tomar la temperatura, la presión arterial y el pulso, anotando todo en una carpeta de papel. Si un paciente sufre una arritmia cardíaca grave a mitad de la noche, nadie se enterará hasta la próxima ronda matutina o hasta que la crisis sea terminal.

Nuestra plataforma SRE funciona como el **sistema de monitoreo digital en tiempo real de una Unidad de Cuidados Intensivos (UCI)**. Cada servicio está conectado a "sensores continuos" (OpenTelemetry) que envían lecturas automáticas de pulso (latencia), respiración (tasa de peticiones) y temperatura (tasa de errores) a una pantalla unificada (Grafana). Si la frecuencia cardíaca (un SLI crítico) cae por debajo del umbral de seguridad, el monitor no emite un sonido molesto al azar; activa una alarma inteligente que notifica al cardiólogo de guardia mediante un protocolo estructurado (Alertmanager), proporcionándole de inmediato el historial clínico relevante (trazas distribuidas) para que la intervención sea instantánea y precisa.

### 3. Analizar: El Flujo Técnico y la Arquitectura

El ecosistema de observabilidad se divide en tres flujos clave de datos de telemetría: recolección unificada, evaluación de presupuestos de error y enrutamiento inteligente de alertas hacia runbooks operativos.

A continuación se muestran los diagramas arquitectónicos originales que estructuran estos flujos de información:

```plantuml
@startuml
!option handwritten true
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

El agente recolector de OpenTelemetry (OTel Collector) recibe señales desde múltiples microservicios a través de gRPC/HTTP, extrayendo las métricas en series de tiempo para inyectarlas en Prometheus, y estructurando los logs enriquecidos con IDs de trazas distribuidas para guardarlos en Loki.

```plantuml
@startuml
!option handwritten true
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

El motor de Prometheus evalúa las reglas de alerta basadas en el consumo de presupuesto de error (burn-rate). Si el consumo de presupuesto es tan rápido que pone en riesgo el SLO mensual, Alertmanager despacha una alerta dirigida al equipo de guardia correspondiente.

```plantuml
@startuml
!option handwritten true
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

Este ciclo virtuoso cierra el bucle de retroalimentación de SRE: las alertas dirigen al ingeniero al runbook específico, se soluciona el incidente, y el postmortem genera acciones de mejora continua en la base de código.

### 4. Aplicar: La Implementación y el Código Real

Para consolidar la infraestructura como código de nuestra plataforma de observabilidad, definimos la telemetría a nivel del recolector y las alertas basadas en el consumo del presupuesto de error.

A continuación, se detalla la configuración del **OpenTelemetry Collector** (para recibir, procesar y exportar trazas y métricas) emparejado con una regla de alerta avanzada de **Prometheus** diseñada para detectar quemas aceleradas de presupuestos de error (*multi-window multi-burn-rate alerting*):

```yaml
# otel-collector-config.yaml
receivers:
  otlp:
    protocols:
      grpc:
        endpoint: 0.0.0.0:4317
      http:
        endpoint: 0.0.0.0:4318

processors:
  batch:
    timeout: 1s
    send_batch_size: 256
  memory_limiter:
    check_interval: 1s
    limit_percentage: 75
    spike_limit_percentage: 20

exporters:
  prometheus:
    endpoint: "0.0.0.0:8889"
    namespace: "production_sre"
  otlp/loki:
    endpoint: "http://loki:3100/otlp"
    tls:
      insecure: true

service:
  pipelines:
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [prometheus]
    logs:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp/loki]
```

A la par de este flujo de ingesta, configuramos las reglas en Prometheus para evaluar las métricas críticas del SLI de disponibilidad (midiendo la tasa de códigos HTTP 5xx) y detonar alertas según la velocidad de quema del presupuesto:

```yaml
{% raw %}
# prometheus-alerting-rules.yaml
groups:
  - name: slo-availability-alerts
    rules:
      # Alerta crítica: Tasa de quema rápida (Burn rate > 14.4x sobre ventana de 1 hora)
      # Indica que consumiremos todo nuestro presupuesto de error del 0.05% en solo 50 horas si no actuamos.
      - alert: HTTPRequestsAvailabilityErrorBudgetBurnRateHigh
        expr: |
          (
            sum(rate(http_requests_total{status=~"5.."}[1h])) 
            / 
            sum(rate(http_requests_total[1h]))
          ) > (1 - 0.9995) * 14.4
        for: 2m
        labels:
          severity: critical
          tier: platform-sre
        annotations:
          summary: "Quema rápida de presupuesto de error de disponibilidad en curso"
          description: "La tasa de errores HTTP 5xx en la última hora es del {{ $value | printf \"%.4f\" }}%, consumiendo el presupuesto de error a un ritmo unanunciado (>14.4x)."
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"

      # Alerta de advertencia: Tasa de quema moderada (Burn rate > 3x sobre ventana de 6 horas)
      # Permite interceptar degradaciones silenciosas y crónicas antes de violar el SLO mensual.
      - alert: HTTPRequestsAvailabilityErrorBudgetBurnRateModerate
        expr: |
          (
            sum(rate(http_requests_total{status=~"5.."}[6h])) 
            / 
            sum(rate(http_requests_total[6h]))
          ) > (1 - 0.9995) * 3.0
        for: 15m
        labels:
          severity: warning
          tier: platform-sre
        annotations:
          summary: "Quema moderada de presupuesto de error de disponibilidad"
          description: "La tasa de errores HTTP 5xx en las últimas 6 horas está erosionando el presupuesto a un ritmo del 3x."
          runbook_url: "https://wiki.internal.net/sre/runbooks/http-5xx-triage-guide"
{% endraw %}
```

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

La arquitectura seleccionó meticulosamente cada tecnología bajo estrictos criterios de ingeniería:
*   **OpenTelemetry vs. Agentes Propietarios (Datadog/NewRelic):** Se optó por OpenTelemetry para evitar el vendor lock-in a nivel de instrumentación del código de aplicación, permitiendo redirigir trazas y métricas a diferentes almacenes sin recompilar servicios, reduciendo costos de licenciamiento en más de un 60%.
*   **Prometheus vs. Elasticsearch para Métricas:** Prometheus se eligió por su modelo pull optimizado, su lenguaje expresivo PromQL nativo para series temporales y su huella en memoria significativamente menor.

**Impacto de Negocio Cuantificable:**
*   **Reducción del MTTR (Time to Resolution):** Disminuido en un **68%** (de un promedio de 52 minutos a 16 minutos), gracias a la correlación inmediata de trazas y la inclusión de enlaces directos a runbooks específicos en las notificaciones.
*   **Disminución de Falsos Positivos de Alertas:** Reducción del **85%** al migrar de umbrales de CPU estáticos a alertas basadas en velocidad de quema de presupuesto de error del SLO.
*   **Ahorro de Infraestructura:** Optimización de un **35%** en la retención y facturación de almacenamiento mediante la compresión agresiva y almacenamiento escalonado en Prometheus y Loki.

### 6. Crear: La Fundación para la Innovación y Escalabilidad

Al estabilizar la torre de control de observabilidad, abrimos la puerta a iniciativas avanzadas que antes resultaban imposibles por la falta de datos unificados:
*   **Capacidad de Auto-Healing Dinámico:** Ejecución de scripts automáticos de Kubernetes para reiniciar réplicas de pods o reajustar límites de memoria basados en métricas exactas del OTel Collector antes de que ocurra una caída.
*   **Optimización Predictiva de Capacidad:** Alimentación de modelos de machine learning con el historial de series de tiempo recopilado en Prometheus para pronosticar las necesidades de escalamiento de hardware semanales, reduciendo la capacidad ociosa.
*   **Lecciones de Arquitectura:**
    1. La instrumentación debe ser declarativa, desacoplada del proveedor y estándar desde el primer día.
    2. Monitorear los recursos físicos (CPU/Memoria) es necesario, pero monitorear la experiencia de usuario (SLO de latencia/errores) es vital para el negocio.
    3. Una alerta que no está ligada a un runbook ejecutable es solo ruido operativo y debe ser eliminada.
