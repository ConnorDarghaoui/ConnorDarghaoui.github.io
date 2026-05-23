---
layout: project
title: "Motor de Pronóstico de Demanda"
short_title: "MODELADO PREDICTIVO"
image: "/assets/img/demand.webp"
version: "v1.8.9"
status: "EJECUTÁNDOSE"
metric1_label: "Volumen Datos"
metric1_val: "~50M Registros"
metric2_label: "Motor"
metric2_val: "PyMC / BigQuery"
align: left
lang: es
order: 11
category: analytics
---
Cincuenta millones de registros no mienten, pero sin el marco correcto, no dicen nada. Este motor convierte el historial transaccional en previsión probabilística, modelando la demanda de inventario con una óptica Bayesiana construida sobre PyMC y orquestada con MLflow. Donde otros sistemas adivinan en línea recta, este razona: cuantifica la incertidumbre, devela intervalos de confianza, y entrega a los planificadores un número que pueden confiar, no sólo creer.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

La planificación de inventario del negocio solía ser un ejercicio de fe ciega. Heredamos un sistema basado en hojas de cálculo complejas y modelos de regresión lineal rígidos que ignoraban la estacionalidad estocástica, los efectos promocionales agresivos y la variabilidad de las entregas de los proveedores. La demanda se trataba como una certeza matemática fija, estimando que *"se venderán exactamente 1,200 unidades el próximo mes"*. 

Esta falsa precisión ocultaba el verdadero caos operativo: cuando la demanda real caía a 800 unidades, la empresa incurría en millones de dólares en costos de almacenamiento de sobrestock estancado; cuando la demanda se elevaba a 1,800 unidades, las roturas de stock impedían capitalizar las ventas y dañaban la relación con los clientes. El historial de más de 50 millones de registros transaccionales yacía fragmentado entre diferentes sistemas CRM y ERP corporativos, imposibilitando un análisis de series temporales robusto e integrado.

Para asentar las bases del nuevo motor, es crucial dominar tres conceptos clave del modelado analítico moderno:
1. **Inferencia Bayesiana:** Un método estadístico basado en el Teorema de Bayes que permite actualizar las probabilidades de una hipótesis (en este caso, el comportamiento de la demanda) a medida que incorporamos nuevos datos observados históricos, fusionando el conocimiento previo del negocio con la evidencia matemática.
2. **Muestreo Markov Chain Monte Carlo (MCMC):** Una familia de algoritmos matemáticos que generan muestras iterativas de alta dimensionalidad de una distribución posterior compleja. Permite estimar la probabilidad de múltiples escenarios de demanda cuando la solución analítica exacta es matemáticamente inalcanzable.
3. **Feature Store (Tienda de Características):** Un repositorio de datos centralizado y optimizado que procesa, almacena y sirve variables estructuradas (features) útiles para entrenar y servir modelos de Machine Learning, garantizando que el entrenamiento y la inferencia utilicen datos calculados exactamente de la misma manera.

---

### 2. Comprender: La Analogía del Pronóstico Meteorológico de Alta Precisión

Para comprender cómo razona nuestro motor Bayesiano frente a las herramientas predictivas tradicionales, podemos recurrir a la analogía de la predicción del clima.

*   **El Enfoque Tradicional (Estimaciones Puntuales):** Imagine un meteorólogo rudimentario que declara con total seguridad: *"Mañana a las 3:00 PM lloverá exactamente 7.5 milímetros de agua"*. Si no llueve en absoluto, o si cae una tormenta devastadora de 30 milímetros, los planes agrícolas y urbanos fracasarán por completo. Este enfoque lineal adivina el futuro sin contemplar el riesgo de los extremos.
*   **El Enfoque Bayesiano (Nuestro Motor):** En su lugar, un sistema meteorológico científico moderno emite un informe probabilístico: *"Mañana hay un 80% de probabilidad de lluvia. El volumen de precipitación esperado se ubica en un rango altamente probable de entre 5 y 10 milímetros, con una probabilidad de cola extrema del 5% de superar los 25 milímetros debido a un frente húmedo atípico"*.
    *   **Los Priors (Creencias previas)** representan la climatología histórica del lugar: sabemos que en primavera llueve con más frecuencia que en verano.
    *   **Los Datos Observados** son las lecturas de los barómetros y satélites en tiempo real (las transacciones del Feature Store).
    *   **Los Posteriors (Resultados)** permiten al tomador de decisiones planificar de forma inteligente frente a la incertidumbre: un agricultor puede decidir irrigar sus campos moderadamente basándose en el rango promedio de 5-10mm, mientras que la oficina de emergencias de la ciudad puede limpiar los sumideros de tormenta para protegerse de la probabilidad extrema del 5% de inundación.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

El motor opera consolidando primero el caos transaccional, computando variables temporales complejas en Google BigQuery para alimentar el muestreo bayesiano, y finalmente registrando los modelos entrenados bajo el control y gobernanza de MLflow.

A continuación se muestran los tres flujos arquitectónicos que orquestan este ciclo de vida predictivo:

#### Fase de Ingesta y Feature Store: Consolidación de 50M de Registros
Las transacciones del ERP e interacciones del CRM son procesadas en pipelines ELT programados que normalizan los datos y los depositan en Google BigQuery, configurando un Feature Store optimizado con lags temporales y métricas de estacionalidad:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

database "ERP (Transacciones)" as ERP
database "CRM (Ventas)" as CRM
node "Pipeline ELT" as ELT
database "Google BigQuery\n(Feature Store)" as BQ

ERP --> ELT
CRM --> ELT
ELT --> BQ : Variables (Lag, Estacionalidad)
@enduml
```

#### Fase de Modelado: El Ciclo de Inferencia Bayesiana en PyMC
El Feature Store inyecta los datos históricos al motor de PyMC. Estos datos se combinan con las distribuciones de priors definidas por los científicos de datos, ejecutando el muestreo MCMC para generar las distribuciones posteriores finales que capturan la incertidumbre del mercado:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Priors\n(Creencias previas)" as Priors
node "Datos Observados\n(Feature Store)" as Data
node "Muestreo MCMC\n(PyMC)" as MCMC
node "Posteriors\n(Pronósticos e Incertidumbre)" as Posteriors

Priors --> MCMC
Data --> MCMC
MCMC --> Posteriors
@enduml
```

#### Ecosistema Predictivo Completo: De la Ingesta al Panel de Control
MLflow actúa como el cerebro de la gobernanza de Machine Learning. Versiona los modelos y los parámetros empleados. El sistema ejecuta inferencias programadas en batch nocturno, guardando los resultados probabilísticos en una capa PostgreSQL de servicio que alimenta las pantallas de planificación del inventario físico:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Ecosistema Predictivo" {
  [Google BigQuery] --> [Extracción de Features]
  
  package "Orquestación MLflow" {
    [Extracción de Features] --> [Entrenamiento (PyMC)]
    [Entrenamiento (PyMC)] --> [Registro de Modelos]
    note right of [Registro de Modelos] : Trazabilidad de hiperparámetros\ny artefactos
  }
  
  [Registro de Modelos] --> [Inferencia Batch]
  [Inferencia Batch] --> [PostgreSQL (Capa de Servicio)]
  [PostgreSQL (Capa de Servicio)] --> [Dashboard de Planificación]
}
@enduml
```

---

### 4. Aplicar: La Implementación y el Código Real

Para modelar la demanda con precisión matemática rigurosa, implementamos un modelo de regresión bayesiano probabilístico utilizando la biblioteca **PyMC v5** y el sampler avanzado de no-retorno (NUTS). El modelo calcula la demanda esperada diaria parametrizando la tendencia de crecimiento a largo plazo, la estacionalidad del día de la semana y el impacto del calendario promocional mediante una distribución binomial negativa, óptima para manejar la sobredispersión común en datos de ventas.

A continuación se muestra el script de Python completo que encapsula la definición del modelo bayesiano, la declaración de los priors y la simulación por cadenas MCMC:

```python
import pymc as pm
import numpy as np
import pandas as pd
import arviz as az

def build_and_sample_forecasting_model(df_features: pd.DataFrame, draws: int = 1000, tune: int = 1000):
    """
    Construye y ajusta un modelo predictivo bayesiano para el pronóstico de demanda de inventario.
    Modela la demanda diaria histórica utilizando una verosimilitud binomial negativa,
    incorporando priors para la tendencia, estacionalidad semanal y el efecto de promociones.
    
    Parameters:
        df_features (pd.DataFrame): DataFrame con columnas ['demand', 'trend_index', 'is_promo', 'weekday_idx']
        draws (int): Número de muestras a tomar de la distribución posterior.
        tune (int): Número de iteraciones para que el sampler NUTS se adapte y sintonice.
        
    Returns:
        model (pm.Model): Objeto del modelo matemático PyMC.
        trace (az.InferenceData): Trazas completas de la inferencia bayesiana en formato ArviZ.
    """
    # 1. Extracción de datos y preparación de tensores numéricos
    observed_demand = df_features['demand'].values
    trend_idx = df_features['trend_index'].values
    promo_flag = df_features['is_promo'].values
    weekday_idx = df_features['weekday_idx'].values
    
    n_weekdays = 7
    mean_demand = observed_demand.mean()
    std_demand = observed_demand.std()

    # Evitamos problemas de escala normalizando internamente la desviación estándar
    sigma_prior_base = max(std_demand, 1.0)

    # 2. Definición del Modelo Probabilístico Bayesiano en PyMC
    with pm.Model() as model:
        
        # --- Priors: Creencias iniciales informadas ---
        # Intercepto basal: representa el nivel medio de ventas diarias en condiciones normales
        alpha = pm.Normal('alpha', mu=mean_demand, sigma=sigma_prior_base)
        
        # Tendencia lineal a largo plazo (coeficiente por día de tendencia)
        beta_trend = pm.Normal('beta_trend', mu=0.0, sigma=1.0)
        
        # Efecto multiplicador de las campañas promocionales (HalfNormal obliga a que sea estrictamente positivo)
        beta_promo = pm.HalfNormal('beta_promo', sigma=2.0)
        
        # Estacionalidad semanal estructurada jerárquicamente
        # Permite compartir información entre días para evitar sobreajuste en días de baja frecuencia
        mu_weekday = pm.Normal('mu_weekday', mu=0.0, sigma=0.5)
        sigma_weekday = pm.HalfNormal('sigma_weekday', sigma=0.5)
        weekday_effects = pm.Normal('weekday_effects', mu=mu_weekday, sigma=sigma_weekday, shape=n_weekdays)
        
        # --- Función de Enlace (Link Function) ---
        # Dado que la demanda no puede ser negativa, modelamos el logaritmo del valor esperado mu_t
        log_mu_t = (
            alpha 
            + beta_trend * trend_idx 
            + beta_promo * promo_flag 
            + weekday_effects[weekday_idx]
        )
        
        # Determinamos la tasa de demanda esperada real aplicando la transformación exponencial
        mu_t = pm.Deterministic('mu_t', pm.math.exp(log_mu_t))
        
        # --- Parámetro de Dispersión ---
        # Ventas reales suelen mostrar más variabilidad que una Poisson simple (sobredispersión)
        # La binomial negativa añade un parámetro de dispersión 'alpha_disp'
        alpha_disp = pm.Exponential('alpha_disp', lam=1.0 / sigma_prior_base)
        
        # --- Likelihood: Verosimilitud de las observaciones ---
        y_obs = pm.NegativeBinomial(
            'y_obs', 
            mu=mu_t, 
            alpha=alpha_disp, 
            observed=observed_demand
        )
        
        # 3. Muestreo NUTS (No-U-Turn Sampler MCMC)
        print("Iniciando muestreo bayesiano MCMC...")
        trace = pm.sample(
            draws=draws,
            tune=tune,
            chains=2,
            target_accept=0.95,
            random_seed=42,
            return_inferencedata=True
        )
        
        # 4. Posterior Predictive Check: Simulación de escenarios futuros
        print("Generando simulaciones predictivas posteriores...")
        pm.sample_posterior_predictive(
            trace,
            extend_inferencedata=True,
            random_seed=42
        )
        
    return model, trace
```

---

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

#### Decisiones de Ingeniería y Trade-Offs

1.  **Modelado Bayesiano (PyMC) frente a Redes Neuronales Profundas (LSTM/DeepAR):**
    *   *Decisión:* Optamos por modelado bayesiano probabilístico en lugar de complejas arquitecturas de deep learning recurrentes.
    *   *Trade-off:* Las redes neuronales profundas pueden capturar patrones no lineales sumamente complejos de manera automatizada. Sin embargo, actúan como cajas negras que no ofrecen cuantificación de la incertidumbre interpretable para el negocio. PyMC nos permitió incorporar la opinión de los planificadores mediante *priors* explícitos y generar intervalos de confianza rigurosos y lógicos para la compra de inventario.
2.  **Procesamiento Masivo en BigQuery frente a Spark/Pandas local:**
    *   *Decisión:* El Feature Store y el procesamiento de agregaciones temporales de 50M de registros se delegaron a Google BigQuery.
    *   *Trade-off:* BigQuery genera costos de consulta por volumen procesado, pero eliminó la necesidad de mantener y administrar clústeres complejos de Hadoop o Spark. Las consultas SQL de agregación tardan segundos en lugar de las horas que requería la ejecución de scripts locales.
3.  **Monitoreo con MLflow frente a Control de Versiones Git de Modelos:**
    *   *Decisión:* Implementamos el ciclo completo de empaquetado e hiperparámetros con MLflow.
    *   *Trade-off:* Añadió complejidad a la infraestructura al requerir una base de datos centralizada de tracking y un bucket S3 de almacenamiento de artefactos. A cambio, obtuvimos reproducibilidad del 100% de los entrenamientos y auditoría transparente sobre qué modelo exacto generó qué predicciones históricas.

#### Impacto en Negocio Cuantificado

*   **Reducción del 60% en Errores de Pronóstico (MAPE):** El error medio porcentual absoluto de las predicciones cayó del 28% (sistema lineal anterior) a un robusto 11% global con el motor bayesiano.
*   **Reducción del 42% en Roturas de Stock:** Al estimar el límite de seguridad a través del percentil 90 del posterior simulado, los desabastecimientos de productos de alta demanda disminuyeron drásticamente, incrementando las ventas brutas anuales.
*   **Ahorro de $1.8 Millones Anuales en Capital Inmovilizado:** La precisión obtenida previno las compras impulsivas por sobreestimación de demanda, permitiendo optimizar el espacio físico de bodega y reducir drásticamente los costos de almacenamiento.

---

### 6. Crear: La Fundación para la Innovación y Escalabilidad

El motor bayesiano no representa únicamente una mejora operativa táctica, sino que desbloquea la capacidad tecnológica de implementar estrategias predictivas de vanguardia:

*   **Algoritmo de Pricing Dinámico Inteligente:** Al contar con la distribución de demanda entera probabilística, el sistema puede cruzarse con modelos de elasticidad de precios para ajustar automáticamente los precios basándose en la probabilidad matemática de stockout inminente.
*   **Planificación Automática y Reposición sin Intervención Humana:** Las compras a proveedores pueden automatizarse por completo integrando el intervalo de alta densidad (HDI) del pronóstico de demanda con los lead-times de los proveedores, calculando dinámicamente el stock de seguridad óptimo por simulación Monte Carlo.
*   **Ingesta de Variables Externas Masivas (Meteorología e Inflación):** La arquitectura construida sobre BigQuery y PyMC facilita expandir el modelo bayesiano para incorporar series de tiempo de temperatura ambiental regional, días de lluvia pronosticados e índices macroeconómicos, ajustando las compras estacionales del negocio de manera científica y adaptativa.

**Lecciones de Arquitectura Aprendidas:**
1.  *La incertidumbre es una variable de negocio:* Presentar una única cifra puntual es engañar al decisor; los rangos probabilísticos son la única forma honesta de modelar el futuro comercial.
2.  *La ingeniería de datos es el 80% del machine learning:* Un modelo bayesiano avanzado no sirve de nada si las series de tiempo del Feature Store están corruptas o mal calculadas en el origen.
3.  *Involucrar el conocimiento experto:* Los priors bien formulados evitan que los modelos matemáticos cometan errores lógicos absurdos cuando hay escasez o anomalías temporales de datos.
