---
layout: project
title: "Arquitectura de Datos Medallion"
short_title: "Infraestructura de Datos"
image: "/assets/img/diagrams/medallion.png"
status: "ACTIVO"
metric1_label: "Stack"
metric1_val: "Snowflake / dbt / Spark"
metric2_label: "Framework"
metric2_val: "Arquitectura Medallion"
align: left
lang: es
order: 1
category: data
---
Un lakehouse de tres capas (Bronce → Plata → Oro) que le dio a varios equipos de producto una única fuente de analítica confiable. Construido sobre Kafka para la ingesta, Spark para la transformación y dbt para la lógica de negocio — con validación de esquema y cuarentena integradas en cada transición de capa.
<!--more-->

---

### Contexto

Antes de este trabajo, "ingresos" significaba algo distinto en cada dashboard. Ventas, finanzas y operaciones corrían sus propios pipelines improvisados, y el cierre de mes era una negociación entre números que no cuadraban en lugar de una simple consulta. El problema no era la falta de datos: era la falta de una definición única que alguien pudiera defender.

El objetivo fue reemplazar esos pipelines dispersos por un solo flujo gobernado: dato crudo entra, métricas certificadas salen, con cada registro trazable hasta su origen.

### Enfoque

La arquitectura separa tres responsabilidades que los pipelines improvisados suelen mezclar —almacenamiento inmutable, cómputo distribuido y modelado declarativo— en las capas estándar del patrón medallion:

- **Bronce** — eventos crudos capturados desde Kafka y guardados intactos en object storage, para auditoría y reprocesamiento.
- **Plata** — Spark impone los contratos de esquema y deposita datos limpios y deduplicados en Snowflake.
- **Oro** — dbt modela las métricas de negocio certificadas que consumen los reportes y el ML aguas abajo.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Plataforma de Datos" {
  [SAP y Microservicios] -> [Bus de Eventos Kafka]
  [Bus de Eventos Kafka] --> [Capa Bronce (S3/ADLS)]

  [Capa Bronce (S3/ADLS)] ..> [Clúster Spark] : Validación
  [Clúster Spark] --> [Capa Plata (Snowflake)] : Datos limpios

  [Capa Plata (Snowflake)] ..> [dbt Core] : Transformaciones
  [dbt Core] --> [Capa Oro (Snowflake)] : Métricas de negocio

  [Capa Oro (Snowflake)] --> [Tableau / BI]
}
@enduml
```

### Implementación

La decisión que sostiene todo es dónde ocurre la validación. Los registros que violan el contrato de esquema quedan en cuarentena en la frontera Bronce → Plata, en lugar de contaminar silenciosamente las tablas aguas abajo:

```python
# Validación de esquema y cuarentena en Spark
from pyspark.sql.functions import col, when, to_date

def validate_and_clean_events(raw_df):
    # Contrato: event_id es un UUID de 36 caracteres, created_at es una fecha válida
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

En la capa Oro, dbt maneja la agregación como SQL versionado y testeable — modelos incrementales con clave por cliente-mes, con pruebas de unicidad y no-nulos corriendo en cada build:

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

### Decisiones de diseño

- **dbt + Snowflake en vez de procedimientos almacenados.** Los procedimientos almacenados son difíciles de probar y versionar. Modelar en dbt pone el SQL bajo Git, lo documenta automáticamente y corre aserciones en cada despliegue — la lógica de transformación se vuelve software revisable.
- **Spark separado del cómputo de Snowflake.** Empujar el parseo de alto volumen a un clúster Spark elástico mantiene bajos los costos de cómputo del warehouse, porque la ingesta cruda no quema créditos de Snowflake.

### Resultados

- **Alineación de métricas:** los reportes de finanzas y ventas cuadraron con las mismas cifras de ingresos, terminando las disputas de cierre de mes.
- **~40% menos tiempo de ejecución en dbt** gracias a la materialización incremental en lugar de reconstrucciones completas.
- **Cero registros corruptos** llegando a las tablas analíticas, gracias al patrón de cuarentena.

### Qué habilitó

Con una capa Plata validada y métricas Oro certificadas, los equipos aguas abajo pudieron construir sobre los datos con confianza — modelos de fuga de clientes y de demanda consumiendo insumos limpios directamente, y una capa conversacional NL2SQL consultando Oro sin dudar de los números.
