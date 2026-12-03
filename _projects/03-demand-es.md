---
layout: project
title: "Motor de Pronóstico de Demanda"
short_title: "Modelado Predictivo"
image: "/assets/img/diagrams/demand.png"
status: "EJECUTÁNDOSE"
metric1_label: "Volumen Datos"
metric1_val: "~50M Registros"
metric2_label: "Motor"
metric2_val: "PyMC / BigQuery"
align: left
lang: es
order: 5
category: analytics
---
Un motor de pronóstico de demanda bayesiano construido sobre PyMC y orquestado con MLflow, entrenado con ~50M de registros transaccionales agregados en BigQuery. En lugar de un único número adivinado, entrega distribuciones de probabilidad — para que los planificadores dimensionen el stock de seguridad contra la incertidumbre real. El error de pronóstico (MAPE) bajó de 28% a 11%.
<!--more-->

### Contexto

La planificación de inventario corría sobre hojas de cálculo y regresión lineal que ignoraban la estacionalidad, las promociones y la variabilidad de los lead-times de proveedores. La demanda se trataba como un número fijo — "venderemos exactamente 1,200 unidades el próximo mes." Esa falsa precisión salía cara en ambos sentidos: con 800 unidades reales la empresa pagaba por almacenar sobrestock muerto; con 1,800 perdía ventas por roturas de stock.

Los 50M+ de registros necesarios para modelar esto estaban fragmentados entre bases de datos CRM y ERP, así que ni siquiera armar una serie temporal coherente era fácil.

### Enfoque

El pipeline consolida el historial en BigQuery, alimenta un sampler bayesiano en PyMC y gobierna los modelos entrenados con MLflow.

**Ingesta → Feature Store:** un ELT programado normaliza los datos de ERP y CRM en BigQuery, precomputando lags temporales y variables de estacionalidad.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "ERP (Transacciones)" as ERP
database "CRM (Ventas)" as CRM
node "Pipeline ELT" as ELT
database "Google BigQuery\n(Feature Store)" as BQ

ERP --> ELT
CRM --> ELT
ELT --> BQ : Variables agregadas (lag, estacionalidad)
@enduml
```

**Modelado:** el feature store inyecta los datos observados a PyMC, combinados con los priors que definen los científicos de datos; MCMC produce distribuciones posteriores que arrastran la incertidumbre hacia adelante.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Priors\n(conocimiento del dominio)" as Priors
node "Datos observados\n(Feature Store)" as Data
node "Muestreo MCMC\n(PyMC)" as MCMC
node "Posteriors\n(pronósticos + incertidumbre)" as Posteriors

Priors --> MCMC
Data --> MCMC
MCMC --> Posteriors
@enduml
```

**Servicio:** MLflow versiona modelos e hiperparámetros; la inferencia batch nocturna escribe los resultados probabilísticos en una capa PostgreSQL de servicio detrás de los dashboards de planificación.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Ecosistema Predictivo" {
  [Google BigQuery] --> [Extracción de Features]

  package "Orquestación MLflow" {
    [Extracción de Features] --> [Entrenamiento (PyMC)]
    [Entrenamiento (PyMC)] --> [Registro de Modelos]
  }

  [Registro de Modelos] --> [Inferencia Batch]
  [Inferencia Batch] --> [PostgreSQL (Capa de Servicio)]
  [PostgreSQL (Capa de Servicio)] --> [Dashboard de Planificación]
}
@enduml
```

### Implementación

El modelo es una regresión binomial negativa (elegida por la sobredispersión típica de los datos de ventas) con priors para tendencia, promociones y estacionalidad semanal jerárquica, muestreada con NUTS en PyMC v5:

```python
import pymc as pm

def build_and_sample_forecasting_model(df, draws=1000, tune=1000):
    demand = df["demand"].values
    trend_idx = df["trend_index"].values
    promo = df["is_promo"].values
    weekday = df["weekday_idx"].values
    sigma_base = max(demand.std(), 1.0)

    with pm.Model() as model:
        # Priors
        alpha = pm.Normal("alpha", mu=demand.mean(), sigma=sigma_base)   # nivel base
        beta_trend = pm.Normal("beta_trend", mu=0.0, sigma=1.0)          # tendencia a largo plazo
        beta_promo = pm.HalfNormal("beta_promo", sigma=2.0)             # efecto promo (>= 0)

        # Estacionalidad semanal jerárquica (comparte información entre días)
        mu_wd = pm.Normal("mu_weekday", mu=0.0, sigma=0.5)
        sigma_wd = pm.HalfNormal("sigma_weekday", sigma=0.5)
        weekday_effect = pm.Normal("weekday_effect", mu=mu_wd, sigma=sigma_wd, shape=7)

        # La demanda no puede ser negativa -> modelamos el log de la tasa esperada
        log_mu = alpha + beta_trend * trend_idx + beta_promo * promo + weekday_effect[weekday]
        mu = pm.Deterministic("mu", pm.math.exp(log_mu))

        dispersion = pm.Exponential("dispersion", lam=1.0 / sigma_base)
        pm.NegativeBinomial("y_obs", mu=mu, alpha=dispersion, observed=demand)

        trace = pm.sample(draws=draws, tune=tune, chains=2, target_accept=0.95, random_seed=42)
        pm.sample_posterior_predictive(trace, extend_inferencedata=True, random_seed=42)

    return model, trace
```

### Decisiones de diseño

- **Bayesiano (PyMC) en vez de redes profundas (LSTM/DeepAR).** Los modelos profundos capturan patrones complejos pero son cajas negras sin cotas honestas de incertidumbre. PyMC deja entrar el conocimiento del dominio de los planificadores como priors explícitos y devuelve intervalos de confianza contra los cuales se puede comprar.
- **BigQuery en vez de Spark/Pandas local.** El costo escala con los datos escaneados, pero agregar 50M de registros pasa de horas a segundos sin clúster que mantener.
- **Tracking con MLflow.** Suma una BD de tracking y un almacén de artefactos, a cambio de entrenamientos 100% reproducibles y una traza de auditoría de qué modelo produjo qué pronóstico.

### Resultados

- **Error de pronóstico (MAPE) 28% → 11%** frente al viejo sistema lineal de hojas de cálculo.
- **42% menos roturas de stock** en productos de alta demanda, dimensionando el stock de seguridad desde el percentil 90 del posterior.
- **~$1.8M/año menos de capital inmovilizado**, al evitar sobrecompras y el costo de bodega que arrastran.

### Qué habilitó

Las distribuciones completas de demanda abren la puerta a pricing dinámico según la probabilidad de rotura de stock, reposición automática que dimensiona el stock de seguridad vía Monte Carlo contra los lead-times de proveedores, e incorporar señales externas (clima, índices macro) directamente en los priors.
