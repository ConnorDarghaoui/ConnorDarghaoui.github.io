---
layout: project
title: "Demand Forecasting Engine"
short_title: "Predictive Modeling"
image: "/assets/img/diagrams/demand.png"
status: "RUNNING"
metric1_label: "Data Volume"
metric1_val: "~50M Records"
metric2_label: "Engine"
metric2_val: "PyMC / BigQuery"
align: left
lang: en
order: 5
category: analytics
---
A Bayesian inventory-demand forecaster built on PyMC and orchestrated with MLflow, trained on ~50M transactional records aggregated in BigQuery. Instead of a single guessed number, it outputs probability distributions — so planners size safety stock against real uncertainty. Forecast error (MAPE) fell from 28% to 11%.
<!--more-->

### Context

Inventory planning ran on spreadsheets and linear regression that ignored seasonality, promotions, and supplier lead-time variability. Demand was treated as a fixed number — "we'll sell exactly 1,200 units next month." That false precision was expensive both ways: at 800 actual units the company paid to warehouse dead overstock; at 1,800 it lost sales to stock-outs.

The 50M+ records needed to model this sat fragmented across CRM and ERP databases, so even a coherent time series was hard to assemble.

### Approach

The pipeline consolidates history in BigQuery, feeds a Bayesian sampler in PyMC, and governs the trained models with MLflow.

**Ingestion → Feature Store:** scheduled ELT normalizes ERP and CRM data into BigQuery, precomputing temporal lags and seasonality features.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "ERP (Transactions)" as ERP
database "CRM (Sales)" as CRM
node "ELT pipeline" as ELT
database "Google BigQuery\n(Feature Store)" as BQ

ERP --> ELT
CRM --> ELT
ELT --> BQ : Aggregated features (lag, seasonality)
@enduml
```

**Modeling:** the feature store feeds observed data into PyMC, combined with priors set by the data scientists; MCMC produces posterior distributions that carry the uncertainty forward.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Priors\n(domain beliefs)" as Priors
node "Observed data\n(Feature Store)" as Data
node "MCMC sampling\n(PyMC)" as MCMC
node "Posteriors\n(forecasts + uncertainty)" as Posteriors

Priors --> MCMC
Data --> MCMC
MCMC --> Posteriors
@enduml
```

**Serving:** MLflow tracks models and hyperparameters; nightly batch inference writes probabilistic results to a PostgreSQL serving layer behind the planning dashboards.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Predictive Ecosystem" {
  [Google BigQuery] --> [Feature Extraction]

  package "MLflow Orchestration" {
    [Feature Extraction] --> [Model Training (PyMC)]
    [Model Training (PyMC)] --> [Model Registry]
  }

  [Model Registry] --> [Batch Inference]
  [Batch Inference] --> [PostgreSQL (Serving)]
  [PostgreSQL (Serving)] --> [Inventory Planning Dashboard]
}
@enduml
```

### Implementation

The model is a Negative Binomial regression (chosen for the overdispersion typical of sales data) with priors for trend, promotions, and hierarchical weekday seasonality, sampled with NUTS in PyMC v5:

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
        alpha = pm.Normal("alpha", mu=demand.mean(), sigma=sigma_base)   # baseline level
        beta_trend = pm.Normal("beta_trend", mu=0.0, sigma=1.0)          # long-term trend
        beta_promo = pm.HalfNormal("beta_promo", sigma=2.0)             # promo lift (>= 0)

        # Hierarchical weekday seasonality (shares information across days)
        mu_wd = pm.Normal("mu_weekday", mu=0.0, sigma=0.5)
        sigma_wd = pm.HalfNormal("sigma_weekday", sigma=0.5)
        weekday_effect = pm.Normal("weekday_effect", mu=mu_wd, sigma=sigma_wd, shape=7)

        # Demand is non-negative -> model log of expected rate
        log_mu = alpha + beta_trend * trend_idx + beta_promo * promo + weekday_effect[weekday]
        mu = pm.Deterministic("mu", pm.math.exp(log_mu))

        dispersion = pm.Exponential("dispersion", lam=1.0 / sigma_base)
        pm.NegativeBinomial("y_obs", mu=mu, alpha=dispersion, observed=demand)

        trace = pm.sample(draws=draws, tune=tune, chains=2, target_accept=0.95, random_seed=42)
        pm.sample_posterior_predictive(trace, extend_inferencedata=True, random_seed=42)

    return model, trace
```

### Trade-offs

- **Bayesian (PyMC) over deep nets (LSTM/DeepAR).** Deep models capture complex patterns but are black boxes with no honest uncertainty bounds. PyMC lets planners' domain knowledge enter as explicit priors and returns confidence intervals you can purchase against.
- **BigQuery over local Spark/Pandas.** Costs scale with data scanned, but aggregating 50M records drops from hours to seconds with no cluster to babysit.
- **MLflow tracking.** Adds a tracking DB and artifact store, in exchange for 100% reproducible training runs and an audit trail of which model produced which forecast.

### Results

- **Forecast error (MAPE) 28% → 11%** versus the old linear spreadsheet system.
- **42% fewer stock-outs** on high-demand items, by sizing safety stock from the 90th posterior percentile.
- **~$1.8M/year less tied-up capital**, from avoiding over-ordering and the warehouse cost it carries.

### What it enabled

Full demand distributions open the door to dynamic pricing keyed to stock-out probability, automated replenishment that sizes safety stock via Monte Carlo against supplier lead times, and folding external signals (weather, macro indices) straight into the priors.
