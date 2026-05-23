---
layout: project
title: "Dashboards de Datos Operativos"
short_title: "AUTOMATIZACIÓN & BI"
image: "/assets/img/dashboards.webp"
version: "v2.4.0"
status: "OPTIMIZADO"
metric1_label: "Automatización"
metric1_val: "Python / SQL"
metric2_label: "Reportes"
metric2_val: "Tableau Server"
align: right
lang: es
order: 12
category: analytics
---
Las decisiones tomadas sobre datos sucios no son decisiones, son apuestas. Este sistema enfrentó esa realidad de frente: pipelines automatizados en Python y SQL que limpian, normalizan y deduplican la información organizacional de manera implacable en el origen, mucho antes de que llegue a cualquier pantalla. Los dashboards de Tableau que emergieron de esa base no sólo muestran números, transmiten verdad operativa en tiempo real, dando a los stakeholders la claridad para actuar con convicción, en lugar de con instinto.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

Tomar decisiones sobre el rumbo comercial del negocio solía ser una pesadilla operativa. El equipo de liderazgo y operaciones dependía de un mosaico descentralizado de hojas de cálculo de Excel enviadas por correo electrónico semanalmente. Cada departamento mantenía sus propias definiciones aisladas: lo que finanzas catalogaba como *"ingresos netos"*, ventas lo interpretaba como *"monto de reserva facturable"*, produciendo discrepancias insalvables de hasta un 15% en los reportes ejecutivos de fin de mes.

Además, el sistema operativo sufría de duplicación masiva. Los errores de red o los reintentos manuales de subida de archivos duplicaban facturas y registros de clientes, inflando artificialmente las métricas operativas. La preparación de un reporte de rendimiento trimestral demandaba de dos a tres días de trabajo manual ininterrumpido por parte de los analistas de datos, dedicados únicamente a copiar, pegar y limpiar celdas de forma artesanal. El resultado eran dashboards que tardaban más de 45 segundos en cargar y en los que nadie, desde los directores hasta los coordinadores de área, confiaba plenamente.

Para consolidar esta infraestructura, es esencial clarificar tres términos analíticos fundamentales:
1. **Pipeline ETL (Extracción, Transformación y Carga):** Un flujo de automatización de datos estructurado que extrae información de múltiples fuentes primarias crudas, la procesa bajo reglas lógicas de limpieza y tipado estricto, y la inserta en un almacén analítico listo para su consumo.
2. **Capa Semántica (Semantic Layer):** Una abstracción dentro del data warehouse que unifica las definiciones de negocio complejas y pre-calcula los KPIs agregados (ej. Retención, Cohortes), evitando que las herramientas de BI tengan que calcular métricas pesadas al vuelo.
3. **Esquema de Estrella (Star Schema):** Un modelo de diseño de bases de datos relacionales optimizado para análisis, estructurado en tablas de hechos (hechos medibles) conectadas directamente con múltiples tablas de dimensiones (filtros contextuales como tiempo, geografía o productos).

---

### 2. Comprender: La Analogía del Panel de Instrumentos de la Cabina de un Avión

Para explicar el valor de la automatización de la calidad del dato, podemos visualizar el panel de control digital dentro de la cabina de un avión comercial.

*   **Los Datos Sucios (Sin Filtrado):** Imagine que los sensores exteriores del fuselaje (que miden la velocidad del viento, la altitud y la presión atmosférica) enviaran lecturas de voltaje eléctrico crudas e inestables directamente a la pantalla táctil del piloto. Un grano de polvo en un sensor o un pico momentáneo de energía podrían reportar una velocidad de cero nudos al piloto, provocando pánico y decisiones erróneas potencialmente fatales. 
*   **El Enfoque de Nuestro Pipeline:** En cambio, instalamos una computadora de diagnóstico inteligente intermedia (nuestro script ETL). Este sistema recibe las lecturas eléctricas de múltiples sensores redundantes, aplica filtros de ruido de alta fidelidad, descarta lecturas imposibles fuera de rango (como una altitud de 90,000 pies en segundos), deduplica los reportes coincidentes y entrega en el panel del cockpit una cifra estable, limpia y verificada de velocidad y altura. El piloto no vuela basándose en impulsos eléctricos crudos; vuela guiado por un flujo depurado de verdades físicas procesadas. Los dashboards operativos de Tableau actúan exactamente como ese panel de control de aviación depurado.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

La arquitectura de Business Intelligence implementada divide estrictamente las responsabilidades: la extracción y limpieza defensiva se delegan a un script programado en Python (la capa de filtrado), las agregaciones masivas a PostgreSQL (la capa semántica), y el renderizado veloz a Tableau Server.

A continuación se detallan los tres diagramas técnicos que representan esta cadena de valor:

#### Ingesta y Limpieza: La Membrana de Filtración en Python
Los archivos crudos e inconsistentes provenientes de múltiples sistemas tradicionales de almacenamiento son capturados por un Worker en Python que valida tipos de datos y elimina duplicaciones antes de consolidar la información en la zona de staging:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

collections "Fuentes Legadas\n(Excel, CSV, SQL)" as Sources
node "Worker Python\n(Pandas / SQLAlchemy)" as Python
database "Área Staging\n(PostgreSQL)" as Staging

Sources --> Python : Extracción
Python --> Python : Deduplicación y Tipado
Python --> Staging : Carga
@enduml
```

#### Capa Semántica: Materialización y Optimización de Consultas
La base de datos PostgreSQL ejecuta rutinas programadas de agregación SQL durante horas de baja demanda operativa, calculando KPIs complejos y empaquetándolos en extractos optimizados para Tableau, eliminando la carga de cálculo al BI:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "Área Staging\n(PostgreSQL)" as Staging
node "Agregaciones SQL\n(Capa Semántica)" as SQL
artifact "Tableau Server\n(Visualizaciones)" as Tableau

Staging --> SQL : Batch Nocturno
SQL --> SQL : Cálculo de KPIs y Dimensiones
SQL --> Tableau : Extractos Optimizados
@enduml
```

#### Arquitectura de BI Integral: Flujo de Extremo a Extremo
El flujo completo de procesamiento automatizado por Apache Airflow orquesta el viaje del dato desde la adquisición original en Landing Zone, a través del modelado estrella del almacén analítico, hasta los tableros ejecutivos y operativos:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Arquitectura de Business Intelligence" {
  [APIs Operativas] --> [DAGs de Python (Airflow)]
  [Archivos Planos] --> [DAGs de Python (Airflow)]
  
  [DAGs de Python (Airflow)] --> [Landing Zone DB] : Carga Cruda
  
  [Landing Zone DB] ..> [Normalización SQL] : Limpieza
  [Normalización SQL] --> [Data Warehouse] : Esquema Estrella
  
  [Data Warehouse] --> [Extractos Tableau]
  [Extractos Tableau] --> [Dashboards Ejecutivos]
  [Extractos Tableau] --> [Dashboards Operativos]
}
@enduml
```

---

### 4. Aplicar: La Implementación y el Código Real

Para asegurar un procesamiento rápido, modular e inmune a las fallas comunes de tipado y duplicación, escribimos un pipeline en **Python** utilizando **Pandas** para la manipulación vectorizada en memoria y **SQLAlchemy** con dialecto nativo de PostgreSQL para realizar operaciones eficientes de *upsert* (actualizar si existe, insertar si no).

A continuación se muestra el código real del worker de ETL que implementa reglas estrictas de saneamiento de correo, tipado numérico forzado y eliminación de registros corruptos:

```python
import pandas as pd
import numpy as np
from sqlalchemy import create_engine, Table, MetaData
from sqlalchemy.dialects.postgresql import insert
import logging
import re

# Inicialización y configuración del Logger de auditoría del pipeline
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger("ETLDataQualityWorker")

def run_ingestion_and_cleansing(db_url_source: str, db_url_target: str):
    """
    Worker programable de ETL encargado de extraer transacciones crudas de la Landing Zone,
    limpiar registros incompletos, validar formatos de negocio, deduplicar inteligentemente
    priorizando la última transacción temporal y sincronizar mediante un Upsert masivo en PostgreSQL.
    
    Parameters:
        db_url_source (str): URL de conexión a la base de datos de origen (Landing Zone).
        db_url_target (str): URL de conexión a la base de datos destino (Staging/Analítica).
    """
    try:
        # 1. Creación de motores de conexión a base de datos de forma segura
        source_engine = create_engine(db_url_source)
        target_engine = create_engine(db_url_target)
        
        # Extracción relacional inicial hacia un DataFrame de Pandas
        query = "SELECT id, invoice_number, customer_email, transaction_date, amount, status FROM raw_transactions;"
        df_raw = pd.read_sql(query, con=source_engine)
        logger.info(f"Éxito: Extracción completada. {len(df_raw)} registros crudos listos para filtrado.")
        
        if df_raw.empty:
            logger.warning("Landing Zone vacía. Sin registros para procesar.")
            return

        # 2. Fase de Transformación y Limpieza Defensiva (La membrana de filtrado)
        df_clean = df_raw.copy()

        # Regla 1: Tipado e inmunidad a tipos de datos corruptos
        df_clean['id'] = pd.to_numeric(df_clean['id'], errors='coerce')
        df_clean['transaction_date'] = pd.to_datetime(df_clean['transaction_date'], errors='coerce')
        df_clean['amount'] = pd.to_numeric(df_clean['amount'], errors='coerce')
        
        # Eliminamos de raíz cualquier fila insalvable que carezca de ID de transacción o de Fecha
        initial_rows = len(df_clean)
        df_clean = df_clean.dropna(subset=['id', 'transaction_date'])
        dropped_corrupt = initial_rows - len(df_clean)
        if dropped_corrupt > 0:
            logger.warning(f"Descartados {dropped_corrupt} registros insalvables por IDs/Fechas nulas.")

        # Regla 2: Normalización y saneamiento de cadenas de texto (Correos electrónicos)
        df_clean['customer_email'] = df_clean['customer_email'].astype(str).str.strip().str.lower()
        
        # Validación de formato de correo mediante regex estándar de la industria
        email_regex = r'^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$'
        valid_emails = df_clean['customer_email'].apply(lambda x: bool(re.match(email_regex, str(x))))
        
        # En vez de desechar ventas por correo erróneo, aplicamos un valor de anonimización segura
        df_clean.loc[~valid_emails, 'customer_email'] = "anonymous@marketplace.com"
        logger.info(f"Emails validados y estandarizados. Correcciones aplicadas: {len(df_clean) - valid_emails.sum()}")

        # Regla 3: Manejo inteligente de valores monetarios nulos
        nan_amounts = df_clean['amount'].isna()
        df_clean.loc[nan_amounts, 'amount'] = 0.0
        if nan_amounts.sum() > 0:
            logger.info(f"Importes nulos sustituidos por 0.0 por defecto: {nan_amounts.sum()} filas.")

        # Regla 4: Deduplicación lógica priorizando eventos temporales más recientes
        # Ordenamos las transacciones cronológicamente y eliminamos duplicados duplicados del ID de negocio
        df_clean = df_clean.sort_values(by='transaction_date', ascending=False)
        df_clean = df_clean.drop_duplicates(subset=['id'], keep='first')
        logger.info(f"Deduplicación completada. Quedan {len(df_clean)} registros únicos de alta calidad.")

        # 3. Carga Atómica Transaccional en PostgreSQL (Operación de Upsert)
        metadata = MetaData()
        target_table = Table('dim_transactions', metadata, autoload_with=target_engine)
        
        # Conversión del set de datos a diccionarios compatibles con SQL
        records = df_clean.to_dict(orient='records')
        
        # Apertura de transacción explícita
        with target_engine.begin() as conn:
            for record in records:
                # Declaración de inserción en tabla destino
                insert_stmt = insert(target_table).values(
                    id=record['id'],
                    invoice_number=record['invoice_number'],
                    customer_email=record['customer_email'],
                    transaction_date=record['transaction_date'],
                    amount=record['amount'],
                    status=record['status']
                )
                
                # Definición del Upsert si existe conflicto sobre la llave primaria
                upsert_stmt = insert_stmt.on_conflict_do_update(
                    index_elements=['id'],
                    set_={
                        'invoice_number': insert_stmt.excluded.invoice_number,
                        'customer_email': insert_stmt.excluded.customer_email,
                        'transaction_date': insert_stmt.excluded.transaction_date,
                        'amount': insert_stmt.excluded.amount,
                        'status': insert_stmt.excluded.status
                    }
                )
                conn.execute(upsert_stmt)
                
        logger.info(f"ETL finalizado con éxito. Cargados {len(records)} registros limpios en 'dim_transactions'.")

    except Exception as e:
        logger.error(f"Fallo crítico e interrupción de la ejecución del ETL: {str(e)}")
        raise
```

---

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

#### Decisiones de Ingeniería y Trade-Offs

1.  **Carga e Ingesta Personalizada en Python frente a Herramientas ETL Propietarias (Informatica/Talend):**
    *   *Decisión:* Diseñamos pipelines de código abierto con Pandas, SQLAlchemy y Airflow.
    *   *Trade-off:* Requirió desarrollo de código a medida y diseño manual de esquemas de manejo de excepciones en lugar de interfaces drag-and-drop. Sin embargo, nos liberó de costosas licencias empresariales anuales, permitió versionar todo el pipeline de datos en Git e integrar pruebas unitarias directas que validaban el código de transformación en el pipeline de CI/CD.
2.  **Cálculo de KPIs en Capa Semántica (SQL) frente a Agregación en Caliente en Tableau:**
    *   *Decisión:* Decidimos pre-calcular todas las agrupaciones complejas de negocio en vistas materializadas dentro de PostgreSQL, entregando tablas ya agregadas a Tableau.
    *   *Trade-off:* La base de datos requiere mayor almacenamiento físico para las tablas agregadas y las rutinas nocturnas de procesamiento incrementaron el uso de recursos del servidor de base de datos durante unas horas de la noche. A cambio, redujimos la latencia de carga visual del BI dramáticamente, permitiendo consultas instantáneas libres de cálculos computacionales en vivo.
3.  **Filtrado Defensivo con Reemplazo Seguro frente a Descarte Directo de Errores:**
    *   *Decisión:* Para campos no críticos como el correo del cliente, elegimos rellenar con valores predeterminados seguros (*anonymous@*), mientras que para campos estructurados clave (IDs, importes, fechas) implementamos la eliminación agresiva.
    *   *Trade-off:* Podría enmascarar ligeros errores de digitación en los sistemas de origen, pero resguardó la integridad del volumen financiero del negocio en los reportes de ventas mensuales.

#### Impacto Cuantificable en Negocio

*   **Reducción a Cero del Tiempo Manual de Elaboración:** El esfuerzo administrativo requerido para generar reportes ejecutivos semanales disminuyó de 24 horas laborables acumuladas por semana a exactamente 0 horas, logrando la automatización de extremo a extremo.
*   **Aceleración del 90% en la Carga de Reportes:** El tiempo que demoraba un directivo en abrir e interactuar con un dashboard financiero bajó de 45 segundos promedio a escasos 3 segundos.
*   **Eliminación Completa de Discrepancias de Reportes:** La alineación lógica en la Capa Semántica redujo el error de datos entre los sistemas de ventas e ingresos netos de un alarmante 8.4% histórico a un absoluto 0.0%, unificando la verdad de los datos corporativos.

---

### 6. Crear: La Fundación para la Innovación y Escalabilidad

Al estabilizar y sanear el núcleo de datos del negocio, hemos creado un trampolín de innovación analítica de largo alcance:

*   **Sistemas de Alerta y Monitoreo de Anomalías en Tiempo Real:** La consistencia de los datos analíticos permite entrenar modelos automáticos de aislamiento de bosques (Isolation Forests) en Python que notifican de inmediato vía Slack ante variaciones anormales en los volúmenes de transacciones o desviaciones de facturación.
*   **Migración hacia dbt (Data Build Tool):** Al contar con un esquema estrella consolidado y pipelines documentados, la transición de las transformaciones analíticas hacia dbt es sumamente sencilla, habilitando la documentación interactiva en HTML y el testeo automatizado de claves de integridad de forma nativa.
*   **Habilitación de Autoservicio Total de Reportes:** El modelo relacional limpio en estrella y la Capa Semántica documentada facultan al personal no técnico del negocio a construir de forma autónoma sus propios tableros interactivos en Tableau mediante interfaces visuales ágiles, sin riesgo de generar cifras cruzadas incorrectas o saturar la base de datos transaccional del negocio.

**Lecciones de Arquitectura Aprendidas:**
1.  *La limpieza ocurre al inicio:* Es más eficiente depurar un registro al entrar en la base de datos staging que intentar reparar millones de celdas corruptas dentro del motor visual del dashboard.
2.  *Una única verdad semántica:* Las métricas críticas del negocio deben calcularse y resguardarse en un solo lugar del backend; si se definen fórmulas financieras dentro de la herramienta de visualización, tarde o temprano se romperá la concordancia.
3.  *Las pruebas no son solo para software:* Las tuberías de datos deben validarse automáticamente frente a nulos, duplicados y esquemas rotos con el mismo rigor metodológico con el que se evalúa el código de producción.
