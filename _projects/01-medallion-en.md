---
layout: project
title: "Medallion Data Architecture"
short_title: "DATA INFRASTRUCTURE"
image: "/assets/img/medallion.webp"
version: "v3.1.0"
status: "ACTIVE"
metric1_label: "Stack"
metric1_val: "Snowflake / dbt / Spark"
metric2_label: "Framework"
metric2_val: "Medallion Architecture"
align: left
lang: en
order: 9
category: data
---
Raw data is nothing but noise until someone decides to listen carefully. This system transforms that noise into signal, building a three-layer data lake (Bronze, Silver, Gold) where every record flows through a strict chain of refinement before it earns the right to inform a decision. Designed with Kafka for real-time ingestion, Spark for distributed transformation, and dbt for declarative business logic, the architecture became the shared foundation that multiple product teams trusted, and built upon, without hesitation.
<!--more-->

---

### 1. Remember: The Initial Chaos and Basic Glossary

Before this architecture, "truth" wasn't a state of data; it was a negotiation between conflicting dashboards. The challenge was not lacking data, but lacking certainty. When organizational decisions of immense gravity rest on disjointed tables, hesitation becomes the default posture. This initiative stripped away the ad-hoc pipelines and replaced them with a rigid methodology: **The Medallion Architecture**.

To ensure we are all aligned on the terminology, let's briefly define three key concepts that make this possible:
*   **Data Lakehouse:** A central storage repository that allows you to store all types of data (structured tables or messy files) cost-effectively and process them at high speeds.
*   **ETL / ELT Process:** Short for *Extract, Transform, and Cargar (Load)*. It represents the pipeline journey that data takes from source systems to our analytical databases.
*   **Data Schema:** The "structure or contract" that a data record must satisfy (e.g., ensuring a *date* field actually contains a valid date and not random text).

---

### 2. Understand: The Water Filtration Plant Analogy

To understand how the Medallion architecture works without diving into code, let's imagine a **water purification plant**:

*   💧 **Bronze Layer (Reservoir Water):** This is the raw water flowing directly from the source. It contains sediment, leaves, and organic debris. In our system, it represents raw data extracted from our applications. We do not modify it; we store it completely intact for auditability.
*   🚰 **Silver Layer (Filtered Water):** The water passes through sand and carbon filters that remove heavy impurities. In data, this is the cleaning stage: we remove duplicates, correct format discrepancies, and discard corrupted records. It is clean, honest data, but not yet customized for a specific purpose.
*   🍼 **Gold Layer (Bottled Mineral Water):** This is water tailored to a specific consumer. One bottle has specific minerals added for athletes, another for infants. In data, this represents highly specialized tables built for specific business units (Sales, Finance, Marketing) with the company's official business formulas already applied.

---

### 3. Analyze: Technical Flow and Architecture Design

At the engineering level, our tool orchestration acts as an immune system against bad data. We decouple responsibilities into immutable storage, distributed compute, and declarative analytical modeling:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Data Infrastructure Vault" {
  [Upstream SAP & Microservices] -> [Kafka Event Bus]
  [Kafka Event Bus] --> [Bronze Layer (S3/ADLS)]
  
  [Bronze Layer (S3/ADLS)] ..> [Spark Cluster] : Schema check
  [Spark Cluster] --> [Silver Layer (Snowflake)] : Cleaned Data
  
  [Silver Layer (Snowflake)] ..> [dbt Core] : Transformations
  [dbt Core] --> [Gold Layer (Snowflake)] : Business Metrics
  
  [Gold Layer (Snowflake)] --> [Executive AI / Tableau]
}
@enduml
```

1.  **Ingestion (Bronze):** We capture real-time streaming events using **Apache Kafka** and store them raw in immutable object storage buckets.
2.  **Cleaning & Validation (Silver):** We process large-scale datasets using **Apache Spark** to enforce schema constraints and land pristine data in **Snowflake**.
3.  **Modeling & Aggregation (Gold):** We use **dbt (Data Build Tool)** to modularize business metrics with version-controlled code and materialise the final analytics tables.

---

### 4. Apply: Real-World Implementation and Code

Engineering is not built on good intentions, but on executable code. Here is how validation and modeling operate during the layer transitions:

#### Bronze ➔ Silver Transition (Schema Validation in Spark)
During the data cleaning stage, Apache Spark acts as our first line of defense. If a record violates our structural contract, it is routed to a quarantine path instead of polluting the analytics database:

```python
# Strict schema validation and quarantine routing in Apache Spark (Python)
from pyspark.sql.functions import col, when, to_date

def validate_and_clean_events(raw_df):
    # Enforce contract: event_id must be a 36-character UUID and created_at must be a valid date
    structured_df = raw_df.withColumn(
        "is_valid",
        when(
            col("event_id").rlike("^[a-f0-9-]{36}$") & 
            to_date(col("created_at")).isNotNull(), 
            True
        ).otherwise(False)
    )
    
    # Separate pristine records from anomalous data (Quarantine)
    clean_silver_df = structured_df.filter(col("is_valid") == True).drop("is_valid")
    quarantine_df = structured_df.filter(col("is_valid") == False)
    
    return clean_silver_df, quarantine_df
```

#### Silver ➔ Gold Transition (Declarative Modeling in dbt)
Once inside Snowflake, the Gold layer consolidates our core business definitions securely using dbt, applying automated validation tests directly onto the model code:

```sql
{% raw %}
-- Gold Layer: Monthly Customer Revenue Aggregations (dbt / SQL)
{{ config(
    materialized='incremental',
    unique_key='customer_monthly_key'
) }}

with silver_transactions as (
    select * from {{ ref('stg_silver_transactions') }}
),

gold_monthly_metrics as (
    select
        md5(customer_id || '-' || date_trunc('month', transaction_date)) as customer_monthly_key,
        customer_id,
        date_trunc('month', transaction_date) as reporting_month,
        sum(amount_usd) as total_revenue_usd,
        count(distinct transaction_id) as total_transactions
    from silver_transactions
    where status = 'APPROVED'
    group by 1, 2, 3
)

select * from gold_monthly_metrics
{% endraw %}
```

---

### 5. Evaluate: Design Trade-Offs and Quantified Impact

Every architecture involves deliberate compromises. Let us evaluate the most critical design decisions made in this project:

*   **Why dbt + Snowflake instead of traditional Stored Procedures?** Legacy database stored procedures operate as black boxes that are notoriously difficult to test or version control. With dbt, SQL models are treated as software: version-controlled in Git, automatically documented, and verified with automated assertions (e.g., uniqueness, non-nullity) on every deployment.
*   **Why separate Spark from Snowflake query processing?** Offloading raw ingestion and high-volume parsing to an elastic Spark cluster allows us to scale computing power horizontally without incurring high warehouse compute charges in Snowflake, drastically optimizing cloud spending.

#### Business Impact & Results:
*   📈 **Data Consistency:** Achieved **100% executive dashboard alignment** on core revenue metrics, eliminating metric conflicts between sales and finance teams.
*   ⚡ **Query Performance:** Reduced dbt model compile and execute times by **40%** by designing a smart incremental materialization strategy.
*   🛡️ **Assured Quality:** Reduced **production corrupted data to absolute zero** thanks to the automated Spark quarantine pipeline.

---

### 6. Create: The Foundation for Scaling Future Innovation

The ultimate goal of a Data Lakehouse is not just generating clean tables, but paving the way for future organizational capabilities.

With a certified analytical framework (Gold Layer) and historically rich, validated data (Silver Layer), the enterprise now has a solid launchpad for next-generation intelligence:
1.  **Predictive Analytics:** Deploying Machine Learning models (such as customer churn forecasting or demand planning) that consume directly from the Silver layer, secure in the knowledge that input data is clean.
2.  **Conversational AI Agents:** Leveraging Large Language Models (LLMs) to build secure business intelligence systems (such as conversational NL2SQL bots) that query the Gold layer with absolute confidence in the accuracy of the underlying dataset.

Confidence, after all, must be engineered.
