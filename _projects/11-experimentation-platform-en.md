---
layout: project
title: "Fullstack Experimentation Platform"
short_title: "A/B Testing Platform"
image: "/assets/img/diagrams/experimentation.png"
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
An end-to-end experimentation stack: feature flags, deterministic client-side bucketing, event tracking, and Bayesian analysis in one workflow. Teams run 85+ experiments a quarter, decide from probability of superiority instead of p-values, and ship 38% fewer bad releases thanks to automated guardrails.
<!--more-->

### Context

Releases ran on intuition. A/B tests were hardcoded conditionals scattered across frontend and backend, which caused UI flicker as variants loaded late and Sample Ratio Mismatch (SRM) errors that quietly invalidated results. Telemetry lived in disconnected spreadsheets, so exposure events couldn't be reliably joined to conversions — no clean way to prove cause and effect.

The platform's job was to make experiments safe, consistent, and statistically honest by default.

### Approach

Variant assignment happens locally at the client edge (stateless, sub-millisecond); events aggregate centrally into a statistics engine that drives the decision — and can auto-stop a bad experiment.

**Control plane:** the product team configures variants and traffic splits; the flag service publishes them to client SDKs.

```plantuml
@startuml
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

**Runtime + analysis:** deterministic bucketing assigns the variant, exposure/outcome events stream to the stats engine, and guardrail breaches (API errors, payment latency) trigger an automatic rollback.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "User Request" as Req
node "Bucketing Engine" as Bucket
node "Event Collector" as Events
node "Stats Engine\n(Bayesian)" as Stats
node "Decision Dashboard" as Dash

Req --> Bucket : Deterministic variant
Bucket --> Events : Exposure event
Events --> Stats : KPI streams
Stats --> Dash : Lift + confidence + guardrails
@enduml
```

```plantuml
@startuml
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

### Implementation

Two pieces carry the design. Bucketing is a stateless SHA-256 hash of `salt:experiment:user` mapped to 10,000 buckets — the same user always lands in the same variant, and assignments don't correlate across experiments. Analysis is Bayesian Monte Carlo over conjugate Beta posteriors, reporting the probability B beats A plus a credible interval on the lift:

```python
import hashlib
import numpy as np

class ExperimentationEngine:
    def __init__(self, salt: str):
        self.salt = salt

    def bucket(self, user_id: str, experiment_id: str) -> int:
        # Stable, uniform, uncorrelated assignment in [0, 10000)
        digest = hashlib.sha256(f"{self.salt}:{experiment_id}:{user_id}".encode()).hexdigest()
        return int(digest[:8], 16) % 10000

    def variant(self, user_id, experiment_id, split):  # split: {"control": (0,5000), "treatment": (5000,10000)}
        b = self.bucket(user_id, experiment_id)
        return next((name for name, (lo, hi) in split.items() if lo <= b < hi), "control")


def bayesian_eval(imp_a, conv_a, imp_b, conv_b, n=100_000):
    # Beta posteriors from observed conversions/failures (uniform Beta(1,1) prior)
    a = np.random.beta(1 + conv_a, 1 + imp_a - conv_a, n)
    b = np.random.beta(1 + conv_b, 1 + imp_b - conv_b, n)
    prob_b_wins = float(np.mean(b > a))
    lift = (b - a) / a
    return prob_b_wins, float(np.mean(lift)), (float(np.percentile(lift, 2.5)),
                                               float(np.percentile(lift, 97.5)))
```

### Trade-offs

- **Bayesian over frequentist p-values.** Bayesian output ("87% chance B is better") is interpretable by non-statisticians and immune to the peeking problem that inflates false positives when you check running results early.
- **Client-side hashing over stateful API calls.** A network round trip added up to 150 ms on the render path; local hashing resolves the variant in under 1 ms with no flicker.
- **ClickHouse over a relational warehouse.** Column-store aggregation returns metrics over billions of event rows in sub-second time, which relational instances can't sustain under high-concurrency ingestion.

### Results

- **Experiment cycle: 14 days → under 8 days** (−45%), via safe Bayesian early stopping.
- **UI flicker eliminated (0 ms)** by moving assignment client-side.
- **38% fewer bad releases**, from SRM alerts and automated guardrail rollbacks.

### What it enabled

The same rails support multi-armed bandits that shift traffic toward winning variants automatically during peak events, and ML-driven personalization that keys targeting off real-time behavior — both riding on the deterministic assignment already in place.
