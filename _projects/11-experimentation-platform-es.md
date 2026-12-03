---
layout: project
title: "Plataforma Fullstack de Experimentación"
short_title: "A/B Testing Platform"
image: "/assets/img/diagrams/experimentation.png"
status: "OPTIMIZADO"
metric1_label: "Experimentos"
metric1_val: "85+ / Trimestre"
metric2_label: "Engine"
metric2_val: "Feature Flags / Bayesian Stats"
align: left
lang: es
order: 13
category: analytics
---
Un stack de experimentación end-to-end: feature flags, bucketing determinístico del lado del cliente, trazabilidad de eventos y análisis bayesiano en un solo flujo. Los equipos corren 85+ experimentos por trimestre, deciden por probabilidad de superioridad en vez de p-values, y lanzan 38% menos releases fallidos gracias a los guardrails automáticos.
<!--more-->

### Contexto

Los releases corrían por intuición. Las pruebas A/B eran condicionales hardcodeados dispersos entre frontend y backend, que causaban flicker en la UI al cargar las variantes tarde y errores de Sample Ratio Mismatch (SRM) que invalidaban los resultados en silencio. La telemetría vivía en hojas de cálculo desconectadas, así que los eventos de exposición no podían unirse de forma confiable a las conversiones — sin manera limpia de probar causa y efecto.

El trabajo de la plataforma era hacer los experimentos seguros, consistentes y estadísticamente honestos por defecto.

### Enfoque

La asignación de variante ocurre localmente en el cliente (stateless, sub-milisegundo); los eventos se agregan de forma centralizada en un motor estadístico que dirige la decisión — y puede auto-detener un experimento malo.

**Plano de control:** el equipo de producto configura variantes y splits de tráfico; el servicio de flags los publica a los SDKs cliente.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Equipo de Producto" as Team
node "Consola de Experimentos\n(React)" as Console
node "API de Feature Flags" as Flags
node "SDKs Cliente" as SDK

Team --> Console : Configura variantes
Console --> Flags : Publica experimento
Flags --> SDK : Evaluación runtime
@enduml
```

**Runtime + análisis:** el bucketing determinístico asigna la variante, los eventos de exposición/resultado fluyen al motor estadístico, y las brechas de guardrail (errores de API, latencia de pago) disparan un rollback automático.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Request de Usuario" as Req
node "Motor de Bucketing" as Bucket
node "Colector de Eventos" as Events
node "Motor Estadístico\n(Bayesiano)" as Stats
node "Dashboard de Decisión" as Dash

Req --> Bucket : Variante determinística
Bucket --> Events : Evento de exposición
Events --> Stats : Flujos KPI
Stats --> Dash : Lift + confianza + guardrails
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Sistema de Entrega de Experimentación" {
  [Consola de Experimentos] --> [API de Gestión de Flags]
  [API de Gestión de Flags] --> [Evaluador SDK]
  [Evaluador SDK] --> [Eventos de Exposición + Resultado]
  [Eventos de Exposición + Resultado] --> [Data Warehouse Analítico]
  [Data Warehouse Analítico] --> [Motor Estadístico]
  [Motor Estadístico] --> [Dashboard de Decisión]
  [Dashboard de Decisión] --> [Auto Rollout / Auto Stop]
}
@enduml
```

### Implementación

Dos piezas sostienen el diseño. El bucketing es un hash SHA-256 stateless de `salt:experimento:usuario` mapeado a 10,000 buckets — el mismo usuario cae siempre en la misma variante, y las asignaciones no se correlacionan entre experimentos. El análisis es Monte Carlo bayesiano sobre posteriores conjugadas Beta, reportando la probabilidad de que B supere a A más un intervalo de credibilidad sobre el lift:

```python
import hashlib
import numpy as np

class ExperimentationEngine:
    def __init__(self, salt: str):
        self.salt = salt

    def bucket(self, user_id: str, experiment_id: str) -> int:
        # Asignación estable, uniforme y no correlacionada en [0, 10000)
        digest = hashlib.sha256(f"{self.salt}:{experiment_id}:{user_id}".encode()).hexdigest()
        return int(digest[:8], 16) % 10000

    def variant(self, user_id, experiment_id, split):  # split: {"control": (0,5000), "treatment": (5000,10000)}
        b = self.bucket(user_id, experiment_id)
        return next((name for name, (lo, hi) in split.items() if lo <= b < hi), "control")


def bayesian_eval(imp_a, conv_a, imp_b, conv_b, n=100_000):
    # Posteriores Beta desde conversiones/fracasos observados (prior uniforme Beta(1,1))
    a = np.random.beta(1 + conv_a, 1 + imp_a - conv_a, n)
    b = np.random.beta(1 + conv_b, 1 + imp_b - conv_b, n)
    prob_b_gana = float(np.mean(b > a))
    lift = (b - a) / a
    return prob_b_gana, float(np.mean(lift)), (float(np.percentile(lift, 2.5)),
                                               float(np.percentile(lift, 97.5)))
```

### Decisiones de diseño

- **Bayesiano en vez de p-values frecuentistas.** La salida bayesiana ("87% de probabilidad de que B sea mejor") la interpreta cualquiera sin ser estadístico, y es inmune al peeking problem que infla falsos positivos al mirar resultados en curso demasiado pronto.
- **Hashing en el cliente en vez de llamadas API con estado.** Un round trip de red sumaba hasta 150 ms al camino de render; el hashing local resuelve la variante en menos de 1 ms sin flicker.
- **ClickHouse en vez de un warehouse relacional.** La agregación columnar devuelve métricas sobre miles de millones de eventos en tiempo sub-segundo, algo que las instancias relacionales no sostienen bajo ingesta de alta concurrencia.

### Resultados

- **Ciclo de experimento: 14 días → menos de 8 días** (−45%), vía parada temprana bayesiana segura.
- **Flicker de UI eliminado (0 ms)** al mover la asignación al cliente.
- **38% menos releases fallidos**, por alertas de SRM y rollbacks automáticos de guardrail.

### Qué habilitó

Los mismos rieles soportan multi-armed bandits que desplazan tráfico hacia las variantes ganadoras automáticamente en eventos pico, y personalización con ML que ajusta el targeting según el comportamiento en tiempo real — ambos apoyados en la asignación determinística ya existente.
