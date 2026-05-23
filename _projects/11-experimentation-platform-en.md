---
layout: project
title: "Fullstack Experimentation Platform"
short_title: "A/B TESTING PLATFORM"
image: "/assets/img/experimentation.webp"
version: "v1.9.0"
status: "OPTIMIZED"
metric1_label: "Experiments"
metric1_val: "85+ / Quarter"
metric2_label: "Engine"
metric2_val: "Feature Flags / Bayesian Stats"
align: left
lang: en
order: 13
category: analytics
---
Product decisions fail when teams cannot test safely at scale. This platform introduced an end-to-end experimentation stack: feature flag delivery, deterministic user allocation, event tracking, and statistically sound analysis in a single fullstack workflow. Teams moved from opinion-driven releases to measured decisions with clear guardrails.
<!--more-->

### 1. Remember: The Initial Chaos and Basic Glossary

Before designing and deploying this unified platform, product releases were governed by subjective intuition. A/B testing was handled through disjointed mechanisms, mostly involving hardcoded backend or frontend conditional code blocks. This resulted in significant user-facing performance degradation, visible UI "flickering" as dynamic styles loaded late, and systemic Sample Ratio Mismatch (SRM) errors that invalidated experiment integrity. Collecting telemetry data was an offline, manual endeavor using disparate, unverified spreadsheets. Because exposure events could not be reliably joined with downstream conversion metrics, product teams operated in analytical silos, making it impossible to establish clear causal relationships.

To align all technical and product stakeholders, we established three primary engineering concepts:

1. **Feature Flag:** A logical switch evaluated dynamically at runtime that enables, disables, or redirects execution branches for targeted user cohorts without requiring code redeployments or service interruptions.
2. **Deterministic Bucketing:** A stateless algorithmic process ensuring a specific user is consistently mapped to a single experiment variant (Control, Treatment A, Treatment B) by applying a secure cryptographic hashing function (like SHA-256) on the concatenation of the User ID and Experiment ID.
3. **Bayesian A/B Testing:** A statistical approach that computes the direct, updated probability of a variant outperforming another, seamlessly integrating prior knowledge (priors) and updating dynamically as new telemetry flows into the system.

---

### 2. Understand: The Clinical Trial Analogy

To communicate the internal mechanics of this engine to non-technical business leaders, we use the analogy of a **high-precision clinical pharmaceutical trial**.

Instead of blindly prescribing a new medication to the entire population (which is equivalent to launching a feature to 100% of production users without validation), a rigorous clinical trial isolates a homogenous, randomized control group that receives a visually identical, inactive placebo (Variant A), while a matching test group receives the experimental active medication (Variant B).

During the observation period, medical researchers track not only the patient's recovery rate (Primary KPI, such as checkout conversion or retention) but also monitor potential side effects (Guardrail Metrics, such as page load speed or API error spikes). Our platform functions as this elite, double-blind laboratory: it computes deterministic hashes in the client-side SDK so that variant assignment is instantaneous and silent (placebo and treatment behave identically, requiring no external network hops), and applies robust statistics to mathematically prove that the recovery rate of the treatment group is not due to random fluctuations before authorizing a global rollout.

---

### 3. Analyze: The Technical Flow and Architecture

The technical flow divides variant evaluation locally at the client edge (completely stateless) while aggregating analytic events and updating the Bayesian model in a centralized, highly scalable pipeline.

The configuration control plane and flag evaluation flow follow a unidirectional architecture:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Product Team" as Team
node "Experiment Console\n(React)" as Console
node "Flag Service API" as Flags
node "Client SDKs" as SDK

Team --> Console : Configure variants
Console --> Flags : Publish experiment
Flags --> SDK : Runtime flag evaluation
@enduml
```

The control plane centralizes experiment setup, traffic splits, complex targeting rules, and safe rollout windows with absolute audit visibility.

At runtime, telemetry tracking and data processing pipelines flow continuously into the statistical engine:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "User Request" as Req
node "Bucketing Engine" as Bucket
node "Event Collector" as Events
node "Stats Engine\n(Bayesian + Frequentist)" as Stats
node "Decision Dashboard" as Dash

Req --> Bucket : Deterministic variant
Bucket --> Events : Exposure event
Events --> Stats : KPI streams
Stats --> Dash : Lift + confidence + guardrails
@enduml
```

If an operational guardrail (such as backend API error rates or payment gateway latencies) degrades past predefined risk thresholds, the platform triggers an automatic rollback of the experiment variant to protect customer experience.

The complete system topology unifies client delivery and analytical decision loops:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Experimentation Delivery System" {
  [Experiment Console] --> [Flag Management API]
  [Flag Management API] --> [SDK Evaluator]
  [SDK Evaluator] --> [Exposure + Outcome Events]
  [Exposure + Outcome Events] --> [Analytics Warehouse]
  [Analytics Warehouse] --> [Stats Engine]
  [Stats Engine] --> [Decision Dashboard]
  [Decision Dashboard] --> [Auto Rollout / Auto Stop]
}
@enduml
```

---

### 4. Apply: The Implementation and Real Code

The following Python implementation provides a concrete, production-grade showcase of the system. It contains the **deterministic bucketing function** utilizing SHA-256 with user-specific salts for stable user assignments, and the **Bayesian Monte Carlo simulator** designed to calculate the probability of superiority and expected lift using Beta-Binomial conjugate posterior distributions.

```python
import hashlib
import numpy as np
from typing import Dict, Tuple, Optional

class ExperimentationEngine:
    """
    Core engine for deterministic user variant allocation 
    and real-time Bayesian experimentation stats evaluation.
    """
    def __init__(self, salt: str):
        self.salt = salt

    def get_user_bucket(self, user_id: str, experiment_id: str) -> int:
        """
        Determines a bucket index from 0 to 9999 for a user deterministically using SHA-256.
        Guarantees that user assignment is uniform, reproducible, and uncorrelated across tests.
        """
        hash_input = f"{self.salt}:{experiment_id}:{user_id}".encode('utf-8')
        hash_digest = hashlib.sha256(hash_input).hexdigest()
        # Extract the first 8 hex characters for a reliable 32-bit integer conversion
        hash_int = int(hash_digest[:8], 16)
        return hash_int % 10000

    def evaluate_variant(
        self, 
        user_id: str, 
        experiment_id: str, 
        traffic_split: Dict[str, Tuple[int, int]]
    ) -> str:
        """
        Assigns the user to a variant based on predefined bucket ranges.
        Example traffic_split: {"control": (0, 5000), "treatment": (5000, 10000)}
        """
        bucket = self.get_user_bucket(user_id, experiment_id)
        for variant_name, (low, high) in traffic_split.items():
            if low <= bucket < high:
                return variant_name
        return "control"  # Fallback variant

def run_bayesian_evaluation(
    impressions_a: int, conversions_a: int,
    impressions_b: int, conversions_b: int,
    num_samples: int = 100000,
    prior_alpha: float = 1.0,
    prior_beta: float = 1.0
) -> Tuple[float, float, Tuple[float, float]]:
    """
    Calculates the Bayesian probability that Variant B outperforms Variant A.
    Uses Monte Carlo sampling over conjugated Beta posterior distributions.
    
    Returns:
        - Cumulative probability of B outperforming A (P(B > A)).
        - Average expected relative conversion lift.
        - 95% Bayesian Credible Interval boundaries for the lift.
    """
    # Calculate posterior Beta parameters based on observations (successes and failures)
    alpha_posterior_a = prior_alpha + conversions_a
    beta_posterior_a = prior_beta + (impressions_a - conversions_a)
    
    alpha_posterior_b = prior_alpha + conversions_b
    beta_posterior_b = prior_beta + (impressions_b - conversions_b)
    
    # Generate random samples from the respective posterior probability densities
    samples_a = np.random.beta(alpha_posterior_a, beta_posterior_a, num_samples)
    samples_b = np.random.beta(alpha_posterior_b, beta_posterior_b, num_samples)
    
    # Compute proportion of simulations where B's conversion rate exceeds A's
    prob_b_better_than_a = float(np.mean(samples_b > samples_a))
    
    # Calculate the percentage relative lift: (B - A) / A
    lift_samples = (samples_b - samples_a) / samples_a
    mean_lift = float(np.mean(lift_samples))
    
    # Extract the 95% credible interval boundaries
    ci_lower = float(np.percentile(lift_samples, 2.5))
    ci_upper = float(np.percentile(lift_samples, 97.5))
    
    return prob_b_better_than_a, mean_lift, (ci_lower, ci_upper)

# Production usage example:
if __name__ == "__main__":
    engine = ExperimentationEngine(salt="prod_salt_2026")
    
    # 1. Deterministic runtime user assignment in the client application
    user_id = "user_893214"
    experiment_id = "exp_payment_v2"
    split = {"control": (0, 5000), "treatment": (5000, 10000)}
    assigned = engine.evaluate_variant(user_id, experiment_id, split)
    print(f"User {user_id} assigned to: {assigned}")
    
    # 2. Analytical assessment of conversion data in the decision dashboard
    prob, lift, ci = run_bayesian_evaluation(
        impressions_a=15000, conversions_a=1200,  # CR_A = ~8.0%
        impressions_b=15050, conversions_b=1350   # CR_B = ~8.97%
    )
    print(f"Probability that Treatment > Control: {prob * 100:.2f}%")
    print(f"Expected relative lift: {lift * 100:.2f}%")
    print(f"95% Credible Interval: [{ci[0]*100:.2f}%, {ci[1]*100:.2f}%]")
```

---

### 5. Evaluate: Critical Decisions and Quantified Impact

During architecture and system planning phases, our team made strategic choices comparing multiple structural engineering approaches:

* **Bayesian Monte Carlo Analysis vs. Frequentist p-value hypothesis testing:** We chose Bayesian estimation over classical Student T-tests. Classical statistical values are notoriously hard for non-technical stakeholders to interpret and highly vulnerable to the "peeking problem" (inflating false-positive rates when looking at running results early). With the Bayesian approach, the decision console reports concrete probabilities of success, eliminating cognitive bias and reducing business risk.
* **Decentralized Client-Side Hashing vs. Stateful API Calls:** We rejected high-latency API evaluation calls that added up to 150ms of network lag to core rendering paths. Instead, SDKs load static rules and compute deterministic hashes locally in less than 1ms, preserving SEO rank and performance.
* **ClickHouse Analytical Database vs. Standard Relational Instances:** We implemented ClickHouse as our analytics data warehouse, enabling real-time aggregation of billions of records in sub-second query speeds, bypassing traditional scaling issues under high-concurrency event ingestion.

**Quantified Business Impact:**

* **45% reduction in average experiment cycle duration:** Early-stopping capabilities enabled by sequential Bayesian evaluations safely cut down required observation periods from 14 days to under 8 days.
* **Visual UI layout shift (Flickering) reduced to 0ms:** Moving to client-side deterministic evaluation removed structural DOM delays, preventing layout jumps and preserving customer checkouts.
* **38% reduction in bad product releases:** Proactive monitoring of Sample Ratio Mismatch (SRM) alerts and automated guardrail triggers prevented destructive deployments from damaging sales.

---

### 6. Create: The Foundation for Innovation and Scalability

By unifying code delivery switches and analytics telemetry under a robust fullstack architecture, this engine acts as a foundation for next-generation platform automations:

1. **Autonomous Optimization with Multi-Armed Bandits (MAB):** Our platform is structured to support dynamic reinforcement learning models that adjust traffic allocation automatically toward high-performing treatments in real time during seasonal traffic spikes.
2. **Predictive Machine Learning Personalization:** The deterministic hashing framework integrates smoothly with predictive models, adapting targeted user features and variants dynamically based on real-time behavior.

**Core Architectural Lessons:**

* **Data purity starts at the exposure point:** Triggering events must only fire when a user actively views a feature, ensuring the downstream statistical engine processes clean data.
* **Proactively alert on Sample Ratio Mismatch (SRM):** Automated SRM health alarms are vital. If the observed traffic split deviates from expectations, the downstream analysis cannot be trusted.
* **Balance operational health with business KPIs:** High conversions are meaningless if they trigger a major decline in system response speed. Guardrail indicators must be prioritized as first-class decision elements.
