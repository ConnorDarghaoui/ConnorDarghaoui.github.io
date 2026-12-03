---
layout: project
title: "Medallion Data Architecture"
short_title: "Data Infrastructure"
image: "/assets/img/diagrams/medallion.png"
status: "ACTIVE"
metric1_label: "Stack"
metric1_val: "Snowflake / dbt / Spark"
metric2_label: "Framework"
metric2_val: "Medallion Architecture"
align: left
lang: en
order: 1
category: data
---
A three-layer lakehouse (Bronze → Silver → Gold) that gave multiple product teams a single, trusted source of analytics. Built on Kafka for ingestion, Spark for transformation, and dbt for business logic — with schema validation and quarantine built into every layer transition.
<!--more-->

---

### Context

Before this work, "revenue" meant something different in every dashboard. Sales, finance, and operations each ran their own ad-hoc pipelines, and month-end reconciliation was a negotiation between conflicting numbers rather than a lookup. The problem wasn't a lack of data — it was a lack of a single definition anyone could defend.

The goal was to replace those scattered pipelines with one governed flow: raw data in, certified metrics out, with every record traceable back to its source.

### Approach

The architecture separates three concerns that ad-hoc pipelines tend to tangle together — immutable storage, distributed compute, and declarative modeling — into the standard medallion layers:

- **Bronze** — raw events captured from Kafka and stored untouched in object storage, for full auditability and replay.
- **Silver** — Spark enforces schema contracts and lands clean, deduplicated data in Snowflake.
- **Gold** — dbt models the certified business metrics that reporting and downstream ML consume.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Data Platform" {
  [Upstream SAP & Microservices] -> [Kafka Event Bus]
  [Kafka Event Bus] --> [Bronze Layer (S3/ADLS)]

  [Bronze Layer (S3/ADLS)] ..> [Spark Cluster] : Schema check
  [Spark Cluster] --> [Silver Layer (Snowflake)] : Cleaned data

  [Silver Layer (Snowflake)] ..> [dbt Core] : Transformations
  [dbt Core] --> [Gold Layer (Snowflake)] : Business metrics

  [Gold Layer (Snowflake)] --> [Tableau / BI]
}
@enduml
```

### Implementation

The load-bearing decision is where validation happens. Records that violate the schema contract are quarantined at the Bronze → Silver boundary instead of silently polluting downstream tables:

```python
# Schema validation and quarantine routing in Spark
from pyspark.sql.functions import col, when, to_date

def validate_and_clean_events(raw_df):
    # Contract: event_id is a 36-char UUID, created_at is a valid date
    checked = raw_df.withColumn(
        "is_valid",
        when(
            col("event_id").rlike("^[a-f0-9-]{36}$") &
            to_date(col("created_at")).isNotNull(),
            True,
        ).otherwise(False),
    )
    clean = checked.filter(col("is_valid")).drop("is_valid")
    quarantine = checked.filter(~col("is_valid"))
    return clean, quarantine
```

In the Gold layer, dbt handles aggregation as versioned, testable SQL — incremental models keyed per customer-month, with uniqueness and not-null tests running on every build:

```sql
{% raw %}
{{ config(materialized='incremental', unique_key='customer_monthly_key') }}

with silver_transactions as (
    select * from {{ ref('stg_silver_transactions') }}
)

select
    md5(customer_id || '-' || date_trunc('month', transaction_date)) as customer_monthly_key,
    customer_id,
    date_trunc('month', transaction_date) as reporting_month,
    sum(amount_usd) as total_revenue_usd,
    count(distinct transaction_id) as total_transactions
from silver_transactions
where status = 'APPROVED'
group by 1, 2, 3
{% endraw %}
```

### Trade-offs

- **dbt + Snowflake over stored procedures.** Stored procedures are hard to test and version. Modeling in dbt puts SQL under Git, documents it automatically, and runs assertions on every deploy — the transformation logic becomes reviewable software.
- **Spark separate from Snowflake compute.** Pushing high-volume parsing to an elastic Spark cluster keeps warehouse compute costs down, since raw ingestion doesn't burn Snowflake credits.

### Results

- **Metric alignment:** finance and sales reporting reconciled to the same revenue figures, ending month-end disputes.
- **~40% faster dbt runs** via incremental materialization instead of full rebuilds.
- **Zero corrupted records** reaching analytics tables, thanks to the quarantine pattern.

### What it enabled

With a validated Silver layer and certified Gold metrics, downstream teams could build on the data with confidence — churn and demand models consuming clean inputs directly, and a conversational NL2SQL layer querying Gold without second-guessing the numbers.
