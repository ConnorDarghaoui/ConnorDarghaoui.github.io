---
layout: project
title: "Arquitectura de Datos Medallion"
short_title: "INFRAESTRUCTURA DE DATOS"
image: "/assets/img/medallion.webp"
version: "v3.1.0"
status: "ACTIVO"
metric1_label: "Stack"
metric1_val: "Snowflake / dbt / Spark"
metric2_label: "Framework"
metric2_val: "Arquitectura Medallion"
align: left
lang: es
order: 9
category: data
---
El dato crudo no es más que ruido hasta que alguien decide escucharlo con rigor. Este sistema convierte ese ruido en señal, construyendo un lago de datos en tres capas (Bronce, Plata y Oro) donde cada registro atraviesa una cadena estricta de refinamiento antes de poder informar una decisión real. Diseñado con Kafka para la ingesta continua, Spark para la transformación distribuida y dbt para la lógica de negocio declarativa, la arquitectura se convirtió en la base compartida que múltiples equipos de producto adoptaron, y sobre la que construyeron, con plena confianza.
<!--more-->

---

### 1. Recordar: El Caos Inicial y Glosario Básico

Antes de esta arquitectura, la "verdad" no era un estado de los datos; era una negociación dolorosa entre dashboards conflictivos. El problema rara vez era la falta de datos, sino la falta de certeza. Cuando decisiones organizacionales de inmensa gravedad descansan sobre tablas desconectadas, la vacilación se convierte en la postura por defecto. Esta iniciativa arrancó de raíz los pipelines improvisados y los reemplazó con una metodología rígida: **La Arquitectura Medallion**.

Para asegurar que todos hablemos el mismo idioma, definamos brevemente tres conceptos clave que hacen esto posible:
*   **Lago de Datos (Data Lakehouse):** Un almacén central que permite guardar todo tipo de datos (estructurados como tablas, o desordenados como archivos) de forma económica y procesarlos a gran velocidad.
*   **Proceso ETL / ELT:** Las siglas de *Extraer, Transformar y Cargar*. Es el viaje de tubería que realiza la información desde los sistemas de origen hasta nuestras bases de datos analíticas.
*   **Esquema de Datos:** La "estructura o contrato" que debe cumplir un dato (por ejemplo, que el campo *fecha* realmente sea una fecha y no texto aleatorio).

---

### 2. Comprender: La Analogía de la Planta Purificadora

Para entender cómo funciona la arquitectura Medallion sin entrar en código, imaginemos una **planta purificadora de agua**:

*   💧 **Capa Bronce (Agua de Embalse):** Es el agua que llega directamente de la naturaleza. Contiene sedimentos, hojas e impurezas. En nuestro sistema, representa los datos crudos extraídos de las aplicaciones. No los modificamos; los guardamos intactos por seguridad.
*   🚰 **Capa Plata (Agua Filtrada):** El agua pasa por filtros de arena y carbón que remueven impurezas pesadas. En datos, esto es la limpieza: eliminamos duplicados, corregimos errores de formato y desechamos registros corruptos. Es agua limpia y honesta, pero aún no está lista para un consumo específico.
*   🍼 **Capa Oro (Agua Embotellada y Mineralizada):** Es agua perfectamente adaptada para un fin. A una botella se le añaden ciertos minerales para deportistas, a otra para bebés. En datos, esto representa las tablas preparadas específicamente para cada área de negocio (Ventas, Finanzas, Marketing) con las fórmulas oficiales de la empresa ya aplicadas.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

A nivel de ingeniería, la coreografía de herramientas funciona como un sistema inmunológico contra los malos datos. Dividimos las responsabilidades en almacenamiento inmutable, computación distribuida y modelado analítico:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Bóveda de Infraestructura de Datos" {
  [SAP y Microservicios] -> [Bus de Eventos Kafka]
  [Bus de Eventos Kafka] --> [Capa Bronce (S3/ADLS)]
  
  [Capa Bronce (S3/ADLS)] ..> [Clúster Spark] : Validación
  [Clúster Spark] --> [Capa Plata (Snowflake)] : Datos Limpios
  
  [Capa Plata (Snowflake)] ..> [dbt Core] : Transformaciones
  [dbt Core] --> [Capa Oro (Snowflake)] : Métricas de Negocio
  
  [Capa Oro (Snowflake)] --> [IA Ejecutiva / Tableau]
}
@enduml
```

1.  **Ingesta (Bronce):** Recolectamos eventos en tiempo real usando **Apache Kafka** y los almacenamos en crudo en buckets inmutables.
2.  **Limpieza y Validación (Plata):** Procesamos datos a gran escala usando **Apache Spark** para imponer restricciones de esquema y depositar datos limpios en **Snowflake**.
3.  **Modelado y Agregación (Oro):** Usamos **dbt (Data Build Tool)** para modularizar las métricas mediante código versionado y crear las vistas finales.

---

### 4. Aplicar: La Implementación y el Código Real

La ingeniería no se basa en intenciones, sino en código ejecutable. A continuación, se muestra cómo operan la validación y el modelado en las transiciones de capa:

#### Transición Bronce ➔ Plata (Validación de Esquema en Spark)
En la limpieza de datos, Apache Spark actúa como el primer guardia. Si un registro infringe el contrato estructural, es puesto en cuarentena en lugar de corromper la base de datos:

```python
# Validación estricta de esquema y cuarentena en Apache Spark (Python)
from pyspark.sql.functions import col, when, to_date

def validate_and_clean_events(raw_df):
    # Imponer contrato: la fecha de creación no puede ser nula y el id debe ser de 36 caracteres
    structured_df = raw_df.withColumn(
        "is_valid",
        when(
            col("event_id").rlike("^[a-f0-9-]{36}$") & 
            to_date(col("created_at")).isNotNull(), 
            True
        ).otherwise(False)
    )
    
    # Separar datos honestos de anomalías (Cuarentena)
    clean_silver_df = structured_df.filter(col("is_valid") == True).drop("is_valid")
    quarantine_df = structured_df.filter(col("is_valid") == False)
    
    return clean_silver_df, quarantine_df
```

#### Transición Plata ➔ Oro (Modelado Declarativo en dbt)
Una vez en Snowflake, la capa Oro consolida la lógica de negocio de manera segura utilizando dbt, aplicando pruebas automatizadas directamente sobre el código:

```sql
{% raw %}
-- Capa Oro: Agregación de Ingresos Mensuales por Cliente (dbt / SQL)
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

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

Toda arquitectura implica compromisos de diseño. Evaluemos las decisiones más críticas tomadas en este proyecto:

*   **¿Por qué dbt + Snowflake en lugar de Procedimientos Almacenados tradicionales?** Los procedimientos almacenados tradicionales en bases de datos actúan como cajas negras difíciles de probar y versionar. Con dbt, el código SQL es tratado como software: está versionado en Git, documentado automáticamente y se le pueden aplicar pruebas automatizadas de unicidad y no-nulos en cada despliegue.
*   **¿Por qué Spark y no procesamiento directo en base de datos?** Separar el procesamiento (cómputo distribuido de Spark) del almacenamiento nos permite procesar terabytes de datos en crudo de forma paralela sin saturar Snowflake, optimizando sustancialmente los costos de la nube.

#### Impacto y Resultados de Negocio:
*   📈 **Consistencia de Datos:** Logramos que el **100% de los dashboards ejecutivos** reportaran las mismas métricas de ingresos mensuales, eliminando discrepancias entre equipos.
*   ⚡ **Rendimiento de Consultas:** Reducción del **40% en tiempos de ejecución** de los modelos de dbt gracias a la materialización incremental inteligente.
*   🛡️ **Calidad Asegurada:** Reducción a **cero de registros corruptos en producción** gracias a la tubería de cuarentena automática de Spark.

---

### 6. Crear: La Fundación para la Innovación y Escabilidad

La meta última de un Lago de Datos no es simplemente generar tablas limpias, sino habilitar nuevas capacidades organizacionales. 

Al contar hoy con un modelo analítico certificado (Capa Oro) y datos estructurados históricos (Capa Plata), la empresa tiene los cimientos pavimentados para el siguiente nivel de innovación:
1.  **Analítica Predictiva:** Habilitar modelos de Machine Learning (como predicción de fuga de clientes o estimación de demanda) que consuman directamente de la capa Plata sin riesgo a datos corruptos.
2.  **Agentes de IA e Interacción Conversacional:** Utilizar Large Language Models (LLMs) para construir herramientas analíticas inteligentes (como bots corporativos de NL2SQL) que puedan consultar de forma segura la capa Oro con la garantía absoluta de que los datos de entrada son correctos y veraces. 

La confianza, después de todo, también debe ser programada.
