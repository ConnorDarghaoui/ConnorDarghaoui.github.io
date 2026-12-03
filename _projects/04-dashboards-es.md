---
layout: project
title: "Dashboards de Datos Operativos"
short_title: "Automatización & BI"
image: "/assets/img/diagrams/dashboards.png"
status: "OPTIMIZADO"
metric1_label: "Automatización"
metric1_val: "Python / SQL"
metric2_label: "Reportes"
metric2_val: "Tableau Server"
align: right
lang: es
order: 9
category: analytics
---
Un pipeline de BI automatizado que limpia, deduplica y unifica los datos operativos en el origen antes de que lleguen a un dashboard. El ETL en Python/Airflow alimenta una capa semántica SQL en PostgreSQL, que sirve a Tableau. La preparación manual de reportes bajó de 24 horas/semana a cero, y la carga de dashboards de 45s a menos de 3s.
<!--more-->

### Contexto

La dirección funcionaba con un mosaico de archivos Excel enviados por correo cada semana, donde cada departamento definía las métricas a su manera — el "ingreso neto" de finanzas era el "monto facturable" de ventas, produciendo brechas de hasta 15% en el cierre de mes. Encima, los reintentos de subida y los timeouts de red duplicaban facturas e inflaban los números.

Preparar un reporte trimestral tomaba dos o tres días de copiar-pegar-corregir, y los dashboards resultantes tardaban 45+ segundos en cargar. Nadie confiaba en ellos.

### Enfoque

Las responsabilidades se separan con claridad: Python maneja la extracción y limpieza defensiva, PostgreSQL es dueño de las agregaciones (la capa semántica) y Tableau solo renderiza. Todo el flujo se programa con Airflow.

**Ingesta y limpieza:** un worker en Python tipa y deduplica antes de escribir a staging.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

collections "Fuentes Legadas\n(Excel, CSV, SQL)" as Sources
node "Worker Python\n(Pandas / SQLAlchemy)" as Python
database "Área Staging\n(PostgreSQL)" as Staging

Sources --> Python : Extracción
Python --> Python : Deduplicación y tipado
Python --> Staging : Carga
@enduml
```

**Capa semántica:** rutinas SQL nocturnas pre-calculan los KPIs en extractos optimizados para Tableau, para que el BI nunca haga cálculos al vuelo.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "Área Staging\n(PostgreSQL)" as Staging
node "Agregaciones SQL\n(Capa Semántica)" as SQL
artifact "Tableau Server" as Tableau

Staging --> SQL : Batch nocturno
SQL --> SQL : Cálculo de KPIs y dimensiones
SQL --> Tableau : Extractos optimizados
@enduml
```

**Extremo a extremo:** Airflow orquesta el camino desde la landing zone, a través de un warehouse en esquema estrella, hasta los dashboards.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Arquitectura de BI" {
  [APIs Operativas] --> [DAGs de Python (Airflow)]
  [Archivos Planos] --> [DAGs de Python (Airflow)]

  [DAGs de Python (Airflow)] --> [Landing Zone DB] : Carga cruda

  [Landing Zone DB] ..> [Normalización SQL] : Limpieza
  [Normalización SQL] --> [Data Warehouse] : Esquema estrella

  [Data Warehouse] --> [Extractos Tableau]
  [Extractos Tableau] --> [Dashboards Ejecutivos]
  [Extractos Tableau] --> [Dashboards Operativos]
}
@enduml
```

### Implementación

El worker de limpieza usa Pandas para transformaciones vectorizadas y SQLAlchemy para un upsert masivo. La regla clave: coerce-luego-descarta para los campos que deben ser correctos (id, fecha, importe), placeholders seguros para los que no deberían costar una fila entera (email), y deduplicación quedándose con el registro más reciente por id de negocio:

```python
import pandas as pd
from sqlalchemy import create_engine, Table, MetaData
from sqlalchemy.dialects.postgresql import insert

EMAIL_RE = r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$"

def run_ingestion_and_cleansing(source_url, target_url):
    src, dst = create_engine(source_url), create_engine(target_url)
    df = pd.read_sql("select id, invoice_number, customer_email, "
                     "transaction_date, amount, status from raw_transactions", src)

    # Coerce; las filas sin id de negocio o fecha son insalvables -> se descartan
    df["id"] = pd.to_numeric(df["id"], errors="coerce")
    df["transaction_date"] = pd.to_datetime(df["transaction_date"], errors="coerce")
    df["amount"] = pd.to_numeric(df["amount"], errors="coerce").fillna(0.0)
    df = df.dropna(subset=["id", "transaction_date"])

    # Un email malo no debería descartar una venta real -> placeholder
    df["customer_email"] = df["customer_email"].astype(str).str.strip().str.lower()
    bad = ~df["customer_email"].str.match(EMAIL_RE)
    df.loc[bad, "customer_email"] = "anonymous@marketplace.com"

    # Nos quedamos con el registro más reciente por id de negocio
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

### Decisiones de diseño

- **Pipelines por código en vez de herramientas ETL con GUI (Informatica/Talend).** Implicó escribir tests y logging a mano, pero sin licencias, todo en Git y pruebas unitarias integradas en CI.
- **KPIs pre-calculados en SQL en vez de cálculo en vivo en Tableau.** Cuesta almacenamiento y carga nocturna de BD, pero los dashboards consultan tablas ya agregadas en lugar de calcular al abrir.
- **Placeholders para campos blandos, borrado para los duros.** Un email placeholder puede ocultar un typo, pero preserva los totales financieros exactos — que es por lo que se juzgan los reportes.

### Resultados

- **Preparación semanal de reportes: 24 horas → 0**, totalmente automatizada.
- **Carga de dashboards: 45s → menos de 3s** (~90% más rápido).
- **Discrepancia ventas-vs-finanzas: 8.4% → 0%**, una sola fuente de verdad en la capa semántica.

### Qué habilitó

Una capa semántica estable y documentada abarata los siguientes pasos: alertas ligeras de anomalías (Isolation Forest → Slack) sobre volúmenes de transacciones, una migración limpia de las transformaciones a dbt, y autoservicio real de BI donde el personal de operaciones arma sus propios dashboards sin tocar consultas de producción.
