---
layout: project
title: "Demand Forecasting Engine"
short_title: "PREDICTIVE MODELING"
image: "/assets/img/demand.webp"
version: "v1.8.9"
status: "RUNNING"
metric1_label: "Data Volume"
metric1_val: "~50M Records"
metric2_label: "Engine"
metric2_val: "PyMC / BigQuery"
align: left
lang: en
order: 11
category: analytics
---
Fifty million records don't lie, but without the right frame, they say nothing. This engine transforms raw transactional history into probabilistic foresight, modeling inventory demand through a Bayesian lens built on PyMC and orchestrated with MLflow. Where other systems guess linearly, this one reasons: it quantifies uncertainty, surfaces confidence intervals, and hands planners a number they can trust, not just believe.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

The business's inventory planning used to be an exercise in blind faith. We inherited a system built on fragile spreadsheets and rigid linear regression models that completely ignored stochastic seasonality, aggressive promotional effects, and supplier delivery lead-time variability. Demand was treated as a fixed mathematical certainty, predicting that *"we will sell exactly 1,200 units next month"*.

This false precision masked true operational chaos: when actual demand dropped to 800 units, the company incurred millions in warehouse costs for stagnant overstock; when demand spiked to 1,800 units, stock-outs prevented capturing revenue and damaged customer relations. The history of over 50 million transactional records sat fragmented across different CRM and ERP legacy databases, making a cohesive, integrated time-series analysis impossible.

To build the foundation of our new forecasting engine, understanding three key analytical modeling concepts is crucial:
1. **Bayesian Inference:** A method of statistical inference in which Bayes' theorem is used to update the probability for a hypothesis (in this case, future demand behavior) as more physical historical data or evidence becomes available, merging prior business expertise with mathematical evidence.
2. **Markov Chain Monte Carlo (MCMC) Sampling:** A family of mathematical algorithms that generate iterative, high-dimensional samples from a complex posterior distribution. It allows us to estimate the probability of various demand scenarios when exact analytical solutions are mathematically impossible.
3. **Feature Store:** A centralized, optimized data repository that processes, stores, and serves structured variables (features) for machine learning model training and inference, ensuring that both processes use identical calculations.

---

### 2. Understand: The High-Precision Meteorological Forecasting Analogy

To understand how our Bayesian engine reasons compared to traditional point-prediction forecasting tools, we can look at the analogy of weather forecasting.

*   **The Traditional Approach (Point Estimates):** Imagine a rudimental meteorologist declaring with absolute certainty: *"Tomorrow at 3:00 PM it will rain exactly 7.5 millimeters of water"*. If it does not rain at all, or if a severe 30mm storm hits, all municipal and agricultural plans fail completely. This linear approach guesses the future without evaluating the risk of extreme scenarios.
*   **The Bayesian Approach (Our Engine):** Instead, a modern scientific meteorological system issues a probabilistic report: *"Tomorrow there is an 80% chance of rain. The expected precipitation volume lies within a highly probable range of 5 to 10 millimeters, with a 5% extreme tail risk of exceeding 25 millimeters due to an atypical incoming humid front"*.
    *   **The Priors (Known Beliefs)** represent local historical climatology: we know that it rains more frequently in spring than in summer.
    *   **The Observed Data** represents real-time barometric and satellite readings (our transactions from the Feature Store).
    *   **The Posteriors (Results)** enable decision-makers to plan intelligently under uncertainty: a farmer can decide to irrigate fields moderately based on the 5-10mm average range, while the city's emergency service can clear storm drains to prepare for the extreme 5% flood risk.

---

### 3. Analyze: The Technical Flow and Architecture

The engine operates by first consolidating transactional chaos, computing complex time-series features in Google BigQuery to feed the Bayesian sampler, and finally registering trained models under the governance of MLflow.

Below are the three architectural flows that orchestrate this predictive lifecycle:

#### Ingestion and Feature Store: Consolidating 50M Records
ERP transactions and CRM sales interactions are processed in scheduled ELT pipelines that normalize and write the data into Google BigQuery, configuring a Feature Store optimized with rolling temporal lags and seasonality metrics:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "ERP (Transactions)" as ERP
database "CRM (Sales)" as CRM
node "Data pipeline" as ELT
database "Google BigQuery\n(Feature Store)" as BQ

ERP --> ELT
CRM --> ELT
ELT --> BQ : Aggregated Features (Lag, Seasonality)
@enduml
```

#### Modeling Phase: The Bayesian Inversion Cycle in PyMC
The Feature Store injects historical data into the PyMC engine. This data is combined with prior distributions defined by data scientists, running the MCMC sampler to generate the final posterior distributions that capture market uncertainty:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Priors\n(Known beliefs)" as Priors
node "Observed Data\n(Feature Store)" as Data
node "MCMC Sampling\n(PyMC)" as MCMC
node "Posteriors\n(Forecasts & Uncertainty)" as Posteriors

Priors --> MCMC
Data --> MCMC
MCMC --> Posteriors
@enduml
```

#### Complete Predictive Ecosystem: Ingestion to Dashboard
MLflow acts as the brain for machine learning governance, tracking models and parameters. The system runs scheduled nightly batch inference, saving probabilistic results in a serving PostgreSQL layer that feeds inventory planning dashboards:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Predictive Ecosystem" {
  [Google BigQuery] --> [Feature Extraction]
  
  package "MLflow Orchestration" {
    [Feature Extraction] --> [Model Training (PyMC)]
    [Model Training (PyMC)] --> [Model Registry]
    note right of [Model Registry] : Artifact tracking\nand hyperparameter logging
  }
  
  [Model Registry] --> [Batch Inference]
  [Batch Inference] --> [PostgreSQL (Serving)]
  [PostgreSQL (Serving)] --> [Inventory Planning Dashboard]
}
@enduml
```

---

### 4. Apply: The Implementation and Real Code

To model inventory demand with rigorous mathematical precision, we implemented a probabilistic Bayesian regression model using **PyMC v5** and the advanced No-U-Turn Sampler (NUTS). The model calculates the expected daily demand by parameterizing long-term growth trends, day-of-the-week seasonality, and the impact of promotions using a Negative Binomial distribution, which is optimal for handling the overdispersion common in sales data.

Below is the complete, high-quality Python script encapsulating the Bayesian model definition, prior declarations, and MCMC simulation:

```python
import pymc as pm
import numpy as np
import pandas as pd
import arviz as az

def build_and_sample_forecasting_model(df_features: pd.DataFrame, draws: int = 1000, tune: int = 1000):
    """
    Constructs and fits a Bayesian probabilistic predictive model for inventory demand forecasting.
    Models daily historical demand using a Negative Binomial likelihood,
    incorporating priors for trend, weekly seasonality, and promotional effects.
    
    Parameters:
        df_features (pd.DataFrame): DataFrame containing columns ['demand', 'trend_index', 'is_promo', 'weekday_idx']
        draws (int): Number of posterior samples to draw.
        tune (int): Number of adapter iterations for the NUTS sampler.
        
    Returns:
        model (pm.Model): PyMC model object.
        trace (az.InferenceData): Complete MCMC inference trace in ArviZ format.
    """
    # 1. Extract data and prepare numerical tensors
    observed_demand = df_features['demand'].values
    trend_idx = df_features['trend_index'].values
    promo_flag = df_features['is_promo'].values
    weekday_idx = df_features['weekday_idx'].values
    
    n_weekdays = 7
    mean_demand = observed_demand.mean()
    std_demand = observed_demand.std()

    # Prevent scaling issues by setting a minimum base for the prior standard deviation
    sigma_prior_base = max(std_demand, 1.0)

    # 2. Define the Bayesian Probabilistic Model in PyMC
    with pm.Model() as model:
        
        # --- Priors: Informative initial beliefs ---
        # Base Intercept: represents the average daily sales volume under normal conditions
        alpha = pm.Normal('alpha', mu=mean_demand, sigma=sigma_prior_base)
        
        # Long-term linear trend (coefficient per trend index day)
        beta_trend = pm.Normal('beta_trend', mu=0.0, sigma=1.0)
        
        # Multiplicative promotional effect (HalfNormal guarantees it is strictly positive)
        beta_promo = pm.HalfNormal('beta_promo', sigma=2.0)
        
        # Hierarchically structured weekly seasonality
        # Share information across weekdays to prevent overfitting on low-frequency days
        mu_weekday = pm.Normal('mu_weekday', mu=0.0, sigma=0.5)
        sigma_weekday = pm.HalfNormal('sigma_weekday', sigma=0.5)
        weekday_effects = pm.Normal('weekday_effects', mu=mu_weekday, sigma=sigma_weekday, shape=n_weekdays)
        
        # --- Link Function ---
        # Since demand cannot be negative, we model the logarithm of the expected value mu_t
        log_mu_t = (
            alpha 
            + beta_trend * trend_idx 
            + beta_promo * promo_flag 
            + weekday_effects[weekday_idx]
        )
        
        # Determine the physical expected demand rate by applying the exponential transformation
        mu_t = pm.Deterministic('mu_t', pm.math.exp(log_mu_t))
        
        # --- Dispersion Parameter ---
        # Real-world sales data usually exhibits higher variance than a standard Poisson (overdispersion).
        # Negative Binomial model adds an dispersion parameter 'alpha_disp'
        alpha_disp = pm.Exponential('alpha_disp', lam=1.0 / sigma_prior_base)
        
        # --- Likelihood: Verisimilitud of observations ---
        y_obs = pm.NegativeBinomial(
            'y_obs', 
            mu=mu_t, 
            alpha=alpha_disp, 
            observed=observed_demand
        )
        
        # 3. MCMC Sampling (No-U-Turn Sampler - NUTS)
        print("Starting Bayesian MCMC sampling...")
        trace = pm.sample(
            draws=draws,
            tune=tune,
            chains=2,
            target_accept=0.95,
            random_seed=42,
            return_inferencedata=True
        )
        
        # 4. Posterior Predictive Check: Simulating future scenarios
        print("Generating posterior predictive simulations...")
        pm.sample_posterior_predictive(
            trace,
            extend_inferencedata=True,
            random_seed=42
        )
        
    return model, trace
```

---

### 5. Evaluate: Critical Decisions and Quantified Impact

#### Engineering Decisions and Trade-Offs

1.  **Bayesian Modeling (PyMC) vs. Deep Neural Networks (LSTM/DeepAR):**
    *   *Decision:* We opted for probabilistic Bayesian modeling over deep recurrent neural network architectures.
    *   *Trade-off:* While deep learning models can automatically capture highly complex non-linear patterns, they behave as black boxes and fail to output interpretable, mathematically sound uncertainty boundaries. PyMC allowed us to incorporate expert planners' domain knowledge via explicit *priors* and output reliable confidence intervals for inventory purchasing.
2.  **Google BigQuery Massive Processing vs. Local Spark/Pandas:**
    *   *Decision:* Delegate Feature Store aggregation and temporal lag calculations of 50M records to Google BigQuery.
    *   *Trade-off:* BigQuery generates query costs based on the volume of data processed, but it eliminated the overhead of managing complex Spark clusters. SQL aggregation queries now run in seconds rather than the hours required by local processing.
3.  **MLflow Tracking vs. Git Version Control for Models:**
    *   *Decision:* Implement the full model packaging and hyperparameter tracking lifecycle using MLflow.
    *   *Trade-off:* It added infrastructural complexity, requiring a centralized tracking database and an S3 bucket for artifact storage. In return, we gained 100% reproducibility of training runs and transparent auditing of which exact model version generated which historic forecasts.

#### Quantified Business Impact

*   **60% Reduction in Forecast Error (MAPE):** Mean Absolute Percentage Error (MAPE) fell from 28% (old linear spreadsheet system) to a robust 11% global average with the Bayesian engine.
*   **42% Reduction in Stock-Outs:** By estimating safety stock via the 90th percentile of the simulated posterior, out-of-stock events on high-demand items were slashed, increasing annual gross sales.
*   **$1.8 Million Saved Annually in Tied-up Capital:** Increased forecasting accuracy prevented panic-buying and over-ordering, optimizing warehouse physical space and significantly lowering inventory carrying costs.

---

### 6. Create: The Foundation for Innovation and Scalability

The Bayesian forecasting engine is not just a tactical operational improvement; it unlocks the company's technological capacity to implement cutting-edge predictive strategies:

*   **Intelligent Dynamic Pricing Algorithm:** Armed with full probability distributions of demand, the business can cross-reference demand uncertainty with price elasticity models, automatically adjusting prices based on the mathematical probability of an impending stockout.
*   **Autonomous Purchasing and Replenishment:** Procurement can be fully automated by integrating the High Density Interval (HDI) of the forecasts with supplier lead times, dynamically calculating optimal safety stocks via Monte Carlo simulation.
*   **Integrating Massive External Variables (Weather and Macroeconomics):** The architecture built on BigQuery and PyMC easily scales to incorporate regional weather forecasts, rain days, and macroeconomic indices directly into the prior distributions, adjusting seasonal inventory strategies scientifically.

**Architectural Lessons Learned:**
1.  *Uncertainty is a business metric:* Presenting a single point-estimate to decision-makers is dishonest; probabilistic ranges are the only truthful way to forecast future sales.
2.  *Data engineering is 80% of machine learning:* An advanced Bayesian model is useless if the time-series features in the Feature Store are corrupt or poorly calculated at the source.
3.  *Leverage expert domain knowledge:* Well-formulated prior distributions prevent mathematical models from making absurd logical errors when data is scarce or anomalous.
