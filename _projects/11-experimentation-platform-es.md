---
layout: project
title: "Plataforma Fullstack de Experimentación"
short_title: "A/B TESTING PLATFORM"
image: "/assets/img/experimentation.webp"
version: "v1.9.0"
status: "OPTIMIZADO"
metric1_label: "Experimentos"
metric1_val: "85+ / Trimestre"
metric2_label: "Engine"
metric2_val: "Feature Flags / Bayesian Stats"
align: left
lang: es
order: 13
category: analytics
---
Las decisiones de producto fallan cuando no se puede experimentar de forma segura y escalable. Esta plataforma incorporó un stack end-to-end de experimentación: entrega por feature flags, asignación determinística de usuarios, trazabilidad de eventos y análisis estadístico sólido en un flujo fullstack único. El equipo pasó de releases por opinión a decisiones respaldadas por evidencia.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

Antes de concebir e implementar esta plataforma, el proceso de lanzar nuevas características era un ejercicio de pura intuición. Los experimentos se realizaban de forma manual, duplicando lógicas condicionales en el frontend y el backend de forma caótica. Esto provocaba un rendimiento lento en la web, un "flickering" visual notable en la interfaz de usuario, y severos problemas de desbalance de ratio de muestra (Sample Ratio Mismatch - SRM) que invalidaban los datos. La recopilación de telemetría dependía de procesos manuales offline en hojas de cálculo aisladas, creando silos propensos al error donde era imposible correlacionar la exposición al experimento con la conversión del usuario final de manera confiable.

Para cimentar una comprensión común dentro de los equipos técnicos y de producto, establecimos el siguiente glosario fundamental:

1. **Feature Flag (Bandera de Característica):** Un interruptor condicional lógico evaluado en tiempo de ejecución que permite habilitar, deshabilitar o redirigir bloques de código específicos para ciertos usuarios sin requerir un nuevo despliegue ni interrumpir la disponibilidad de la plataforma.
2. **Deterministic Bucketing (Asignación Determinística):** El proceso algorítmico que garantiza que un usuario particular sea asignado siempre a la misma variante (Control, Tratamiento A, Tratamiento B) mediante la aplicación de una función hash unidireccional (como SHA-256) sobre la concatenación del ID del usuario y el ID del experimento, sin guardar estado mutable.
3. **Bayesian A/B Testing (Pruebas A/B Bayesianas):** Un enfoque estadístico alternativo a la prueba de hipótesis clásica (frecuentista), centrado en calcular la probabilidad real acumulada de que una variante supere a otra, incorporando información previa (priors) y actualizándose continuamente a medida que fluyen nuevos datos.

---

### 2. Comprender: La Analogía del Ensayo Clínico Farmacéutico

Para explicar de forma accesible este complejo motor a stakeholders no técnicos, recurrimos a la analogía de un **ensayo clínico farmacéutico de alta precisión**. 

En lugar de recetar un medicamento nuevo y experimental a toda la población a ciegas (lo que equivaldría a lanzar una nueva funcionalidad sin validar en producción), un laboratorio médico riguroso selecciona un grupo de control perfectamente aleatorio y homogéneo que recibe un placebo idéntico en apariencia (Variante A), mientras que un grupo de tratamiento recibe el compuesto activo experimental (Variante B). 

Durante el ensayo, los científicos monitorean estrictamente no solo la recuperación del paciente (KPI Principal, como conversión o retención), sino también la aparición de efectos secundarios adversos (Métricas Guardrail, como latencia o tasas de error de API). Nuestra plataforma actúa como este laboratorio científico de vanguardia: asegura que la asignación sea doble ciego mediante el hash determinístico del ID del usuario en el SDK cliente (el placebo y el fármaco lucen idénticos y no hay llamadas de red adicionales), y procesa los datos en tiempo real bajo un marco estadístico robusto para garantizar que la superioridad del tratamiento no sea un mero efecto del azar antes de autorizar su prescripción masiva.

---

### 3. Analizar: El Flujo Técnico y la Arquitectura

El flujo técnico y la arquitectura distribuyen la evaluación de variantes en el cliente de forma stateless, mientras el análisis analítico y el motor estadístico procesan los eventos de forma centralizada y escalable.

El flujo de decisiones y control de las variantes sigue una topología bien definida:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Equipo de Producto" as Team
node "Consola de Experimentos\n(React)" as Console
node "API de Feature Flags" as Flags
node "SDKs Cliente" as SDK

Team --> Console : Configura variantes
Console --> Flags : Publica experimento
Flags --> SDK : Evaluación runtime
@enduml
```

El plano de control centraliza la configuración, el split de tráfico, las reglas de targeting y las ventanas de rollout con trazabilidad y auditoría completas.

En tiempo de ejecución, el procesamiento de eventos y la computación de las estadísticas operan bajo una estructura de tubería distribuida:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Request de Usuario" as Req
node "Motor de Bucketing" as Bucket
node "Colector de Eventos" as Events
node "Motor Estadístico\n(Bayesiano + Frecuentista)" as Stats
node "Dashboard de Decisión" as Dash

Req --> Bucket : Variante determinística
Bucket --> Events : Evento de exposición
Events --> Stats : Flujos KPI
Stats --> Dash : Lift + confianza + guardrails
@enduml
```

Si un guardrail operativo (por ejemplo, un aumento en la tasa de errores del servidor o un repunte de latencia en la pasarela de pago) se degrada más allá del umbral tolerado, el sistema interrumpe automáticamente la exposición para proteger la experiencia del usuario y avisa a los ingenieros.

La topología del sistema completo unifica la entrega del código y el bucle analítico cerrado de decisión:

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Sistema de Entrega de Experimentación" {
  [Consola de Experimentos] --> [API de Gestión de Flags]
  [API de Gestión de Flags] --> [Evaluador SDK]
  [Evaluador SDK] --> [Eventos de Exposición + Resultado]
  [Eventos de Exposición + Resultado] --> [Data Warehouse Analítico]
  [Data Warehouse Analítico] --> [Motor Estadístico]
  [Motor Estadístico] --> [Dashboard de Decisión]
  [Dashboard de Decisión] --> [Auto Rollout / Auto Stop]
}
@enduml
```

---

### 4. Aplicar: La Implementación y el Código Real

A continuación, se detalla la implementación técnica en Python. Esta incluye la función de **bucketing determinista** basada en SHA-256 con un factor de aleatorización (sal) para garantizar asignaciones no correlacionadas entre experimentos, y el **motor de simulación bayesiana de Monte Carlo** para calcular la probabilidad exacta de que una variante supere a la otra basándose en distribuciones posteriores conjugadas Beta-Binomiales.

```python
import hashlib
import numpy as np
from typing import Dict, Tuple, Optional

class ExperimentationEngine:
    """
    Motor fullstack para la asignación determinística de variantes
    y análisis estadístico bayesiano de experimentos en tiempo real.
    """
    def __init__(self, salt: str):
        self.salt = salt

    def get_user_bucket(self, user_id: str, experiment_id: str) -> int:
        """
        Determina un bucket del 0 al 9999 para un usuario de forma determinista usando SHA-256.
        Asegura que la asignación sea estable y esté uniformemente distribuida.
        """
        hash_input = f"{self.salt}:{experiment_id}:{user_id}".encode('utf-8')
        hash_digest = hashlib.sha256(hash_input).hexdigest()
        # Tomar los primeros 8 caracteres hexadecimales para obtener un entero de 32 bits estable
        hash_int = int(hash_digest[:8], 16)
        return hash_int % 10000

    def evaluate_variant(
        self, 
        user_id: str, 
        experiment_id: str, 
        traffic_split: Dict[str, Tuple[int, int]]
    ) -> str:
        """
        Evalúa y retorna la variante asignada para el usuario de acuerdo a los rangos definidos.
        Ejemplo traffic_split: {"control": (0, 5000), "treatment": (5000, 10000)}
        """
        bucket = self.get_user_bucket(user_id, experiment_id)
        for variant_name, (low, high) in traffic_split.items():
            if low <= bucket < high:
                return variant_name
        return "control"  # Variante por defecto (fallback)

def run_bayesian_evaluation(
    impressions_a: int, conversions_a: int,
    impressions_b: int, conversions_b: int,
    num_samples: int = 100000,
    prior_alpha: float = 1.0,
    prior_beta: float = 1.0
) -> Tuple[float, float, Tuple[float, float]]:
    """
    Calcula la probabilidad bayesiana de que la Variante B supere a la Variante A.
    Utiliza el muestreo Monte Carlo a partir de distribuciones de probabilidad Beta.
    
    Retorna:
        - Probabilidad acumulada de superioridad de B sobre A (P(B > A)).
        - Lift promedio esperado (diferencia porcentual de la tasa de conversión).
        - Intervalo de credibilidad bayesiana del 95% para el Lift.
    """
    # Computar las distribuciones Beta a posteriori basadas en los éxitos y fracasos observados
    alpha_posterior_a = prior_alpha + conversions_a
    beta_posterior_a = prior_beta + (impressions_a - conversions_a)
    
    alpha_posterior_b = prior_alpha + conversions_b
    beta_posterior_b = prior_beta + (impressions_b - conversions_b)
    
    # Generar muestras aleatorias a partir de las funciones de densidad probabilística Beta
    samples_a = np.random.beta(alpha_posterior_a, beta_posterior_a, num_samples)
    samples_b = np.random.beta(alpha_posterior_b, beta_posterior_b, num_samples)
    
    # Calcular la fracción de simulaciones donde el ratio de B supera al de A
    prob_b_better_than_a = float(np.mean(samples_b > samples_a))
    
    # Calcular el Lift relativo: (B - A) / A
    lift_samples = (samples_b - samples_a) / samples_a
    mean_lift = float(np.mean(lift_samples))
    
    # Derivar los límites del intervalo de credibilidad al 95%
    ci_lower = float(np.percentile(lift_samples, 2.5))
    ci_upper = float(np.percentile(lift_samples, 97.5))
    
    return prob_b_better_than_a, mean_lift, (ci_lower, ci_upper)

# Ejemplo de uso práctico:
if __name__ == "__main__":
    engine = ExperimentationEngine(salt="prod_salt_2026")
    
    # 1. Asignar variante de forma determinista para un usuario en runtime
    user_id = "user_893214"
    experiment_id = "exp_payment_v2"
    split = {"control": (0, 5000), "treatment": (5000, 10000)}
    assigned = engine.evaluate_variant(user_id, experiment_id, split)
    print(f"Usuario {user_id} asignado a: {assigned}")
    
    # 2. Evaluar resultados de conversión en un dashboard analítico
    prob, lift, ci = run_bayesian_evaluation(
        impressions_a=15000, conversions_a=1200,  # CR_A = ~8.0%
        impressions_b=15050, conversions_b=1350   # CR_B = ~8.97%
    )
    print(f"Probabilidad de que Treatment > Control: {prob * 100:.2f}%")
    print(f"Lift esperado: {lift * 100:.2f}%")
    print(f"Intervalo de credibilidad 95%: [{ci[0]*100:.2f}%, {ci[1]*100:.2f}%]")
```

---

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

Durante el diseño e implementación de la plataforma, el equipo de ingeniería evaluó y tomó decisiones estructurales críticas de arquitectura frente a diversas alternativas:

* **Estadística Bayesiana vs. Frecuentista (p-values):** Se prefirió el modelado bayesiano de Monte Carlo por encima de las pruebas frecuentistas tradicionales de T de Student o Chi-cuadrado. La estadística clásica es propensa a malas interpretaciones del valor-p por parte de stakeholders no técnicos y sufre enormemente del "peeking problem" (el error de monitorear los datos continuamente buscando significancia antes de tiempo). Con el motor bayesiano, los Product Managers interpretan directamente la métrica real de probabilidad de éxito, disminuyendo la toma de decisiones erróneas por fatiga o sesgo.
* **Evaluación descentralizada en SDKs Cliente vs. Llamada API centralizada:** Descartamos realizar una petición HTTP sincrónica al servidor para resolver la variante en tiempo real, ya que esto agregaba hasta 150ms de latencia en el camino crítico de renderizado. En su lugar, distribuimos esquemas de reglas y realizamos la asignación determinística en memoria en el SDK del cliente en menos de 1ms, eliminando el parpadeo de pantalla.
* **ClickHouse como Data Warehouse vs. PostgreSQL Tradicional:** Para el análisis y agregación en tiempo real de los flujos de eventos de exposición, optamos por una base de datos columnar ClickHouse. Esto permitió computar métricas agregadas complejas sobre miles de millones de filas en menos de 200ms, algo prohibitivo para un motor de base de datos relacional tradicional bajo cargas intensas.

**Impacto de Negocio Cuantificable:**

* **Reducción del 45% en la duración media de los experimentos:** La posibilidad de aplicar reglas de parada tempranas basadas en intervalos de credibilidad bayesianos recortó los ciclos de decisión de 14 a menos de 8 días en promedio.
* **Parpadeo visual (Flickering) reducido a 0ms:** El bucketing determinista del lado del cliente eliminó los retrasos visuales por completo, preservando la conversión nativa de la interfaz.
* **Reducción del 38% en lanzamientos fallidos de producto:** La integración estricta de alertas automáticas para anomalías de distribución de tráfico (SRM) y degradación de métricas de guardrail evitó el despliegue generalizado de características nocivas para el negocio.

---

### 6. Crear: La Fundación para la Innovación y Escalabilidad

Al unificar la entrega controlada del código y la estadística analítica rigurosa en un único flujo de trabajo fullstack, sentamos las bases para la próxima generación de innovación en automatización de productos:

1. **Optimización con Multi-Armed Bandits (MAB):** La infraestructura permite cambiar el reparto estático de tráfico A/B por algoritmos de aprendizaje reforzado adaptativos en tiempo real, maximizando de forma autónoma el rendimiento comercial de variantes durante eventos de alta demanda.
2. **Personalización predictiva basada en ML:** El motor determinístico es la base para inyectar modelos de Machine Learning en el targeting, permitiendo adaptar experiencias de usuario personalizadas según comportamientos dinámicos analizados previamente en el data warehouse analítico.

**Lecciones de arquitectura para el futuro:**

* **La fiabilidad de los datos comienza en el SDK:** El rastreo preciso del evento de exposición del usuario en el instante exacto en que experimenta la funcionalidad es la única garantía de datos no contaminados.
* **Monitorea la salud de la muestra proactivamente:** La alerta automática de Sample Ratio Mismatch (SRM) es obligatoria; si la distribución real del tráfico difiere de la planeada en más de una fracción porcentual insignificante, el análisis estadístico posterior carece de valor científico.
* **Las métricas operacionales importan tanto como las de negocio:** Una variante que incrementa la conversión un 2% pero aumenta la latencia de carga en un 25% destruye el valor de marca a largo plazo; las métricas guardrail deben ser ciudadanas de primera clase en cualquier herramienta de toma de decisiones.
