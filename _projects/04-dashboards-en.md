---
layout: project
title: "Operational Data Dashboards"
short_title: "Automation & BI"
image: "/assets/img/diagrams/dashboards.png"
status: "OPTIMIZED"
metric1_label: "Automation"
metric1_val: "Python / SQL"
metric2_label: "Reporting"
metric2_val: "Tableau"
align: right
lang: en
order: 9
category: analytics
---
An automated BI pipeline that cleans, deduplicates, and unifies operational data at the source before it ever reaches a dashboard. Python/Airflow ETL feeds a SQL semantic layer in PostgreSQL, which serves Tableau. Manual report prep dropped from 24 hours/week to zero, and dashboard load times from 45s to under 3s.
<!--more-->

### Context

Leadership ran on a patchwork of weekly Excel files emailed around, where each department defined metrics its own way — finance's "net revenue" was sales' "billable bookings," producing month-end gaps of up to 15%. On top of that, retried uploads and network timeouts duplicated invoices and inflated the numbers.

Preparing a quarterly report took analysts two to three days of copy-paste-correct, and the resulting dashboards took 45+ seconds to load. Nobody trusted them.

### Approach

Responsibilities are split cleanly: Python handles extraction and defensive cleaning, PostgreSQL owns the aggregations (the semantic layer), and Tableau only renders. The whole flow is scheduled with Airflow.

**Ingestion & cleansing:** a Python worker casts types and deduplicates before writing to staging.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

collections "Legacy Sources\n(Excel, CSV, SQL)" as Sources
node "Python Worker\n(Pandas / SQLAlchemy)" as Python
database "Staging Area\n(PostgreSQL)" as Staging

Sources --> Python : Extract
Python --> Python : Deduplicate & cast types
Python --> Staging : Load
@enduml
```

**Semantic layer:** nightly SQL routines pre-compute KPIs into optimized Tableau extracts, so the BI tool never does math on the fly.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "Staging Area\n(PostgreSQL)" as Staging
node "SQL Aggregations\n(Semantic Layer)" as SQL
artifact "Tableau Server" as Tableau

Staging --> SQL : Nightly batch
SQL --> SQL : Calculate KPIs & dimensions
SQL --> Tableau : Optimized extracts
@enduml
```

**End-to-end:** Airflow orchestrates the path from landing zone through a star-schema warehouse to the dashboards.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "BI Architecture" {
  [Operational APIs] --> [Python Airflow DAGs]
  [Flat Files (SFTP)] --> [Python Airflow DAGs]

  [Python Airflow DAGs] --> [Landing Zone DB] : Raw load

  [Landing Zone DB] ..> [SQL Normalization] : Cleanse
  [SQL Normalization] --> [Data Warehouse] : Star schema

  [Data Warehouse] --> [Tableau Extracts]
  [Tableau Extracts] --> [Executive Dashboards]
  [Tableau Extracts] --> [Operational Dashboards]
}
@enduml
```

### Implementation

The cleansing worker uses Pandas for vectorized transforms and SQLAlchemy for a bulk upsert. The rule that matters: coerce-then-drop for the fields that must be correct (id, date, amount), safe placeholders for the ones that shouldn't cost a whole row (email), and dedup by keeping the most recent record per business id:

```python
import pandas as pd
from sqlalchemy import create_engine, Table, MetaData
from sqlalchemy.dialects.postgresql import insert

EMAIL_RE = r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$"

def run_ingestion_and_cleansing(source_url, target_url):
    src, dst = create_engine(source_url), create_engine(target_url)
    df = pd.read_sql("select id, invoice_number, customer_email, "
                     "transaction_date, amount, status from raw_transactions", src)

    # Coerce; rows missing a business id or date are unrecoverable -> drop
    df["id"] = pd.to_numeric(df["id"], errors="coerce")
    df["transaction_date"] = pd.to_datetime(df["transaction_date"], errors="coerce")
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0)
    df = df.dropna(subset=["id", "transaction_date"])

    # A bad email shouldn't discard a real sale -> placeholder instead
    df["customer_email"] = df["customer_email"].astype(str).str.strip().str.lower()
    bad = ~df["customer_email"].str.match(EMAIL_RE)
    df.loc[bad, "customer_email"] = "anonymous@marketplace.com"

    # Keep the most recent record per business id
    df = df.sort_values("transaction_date", ascending=False).drop_duplicates("id", keep="first")

    table = Table("dim_transactions", MetaData(), autoload_with=dst)
    with dst.begin() as conn:
        for record in df.to_dict("records"):
            stmt = insert(table).values(**record)
            conn.execute(stmt.on_conflict_do_update(
                index_elements=["id"],
                set_={k: stmt.excluded[k] for k in record if k != "id"},
            ))
```

### Trade-offs

- **Code-driven pipelines over GUI ETL tools (Informatica/Talend).** Meant writing tests and logging ourselves, but no license fees, everything in Git, and unit tests wired into CI.
- **Pre-computed KPIs in SQL over live calculation in Tableau.** Costs storage and nightly DB load, but dashboards query pre-aggregated tables instead of computing on open.
- **Placeholders for soft fields, deletion for hard ones.** A placeholder email can hide a typo, but it preserves exact financial totals — the thing reports are judged on.

### Results

- **Weekly report prep: 24 hours → 0**, fully automated.
- **Dashboard load: 45s → under 3s** (~90% faster).
- **Sales-vs-finance discrepancy: 8.4% → 0%**, one source of truth in the semantic layer.

### What it enabled

A stable, documented semantic layer makes the next steps cheap: lightweight anomaly alerting (Isolation Forest → Slack) on transaction volumes, a clean migration of transforms to dbt, and real self-service BI where ops staff build their own dashboards without touching production queries.
