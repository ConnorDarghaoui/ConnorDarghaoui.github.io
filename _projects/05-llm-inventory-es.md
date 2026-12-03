---
layout: project
title: "Bot Telegram NL2SQL para Cadena de Herramientas"
short_title: "Bot Telegram NL2SQL"
image: "/assets/img/diagrams/llm-inventory.png"
status: "DESPLEGADO"
metric1_label: "Motor NL2SQL"
metric1_val: "DeepSeek / LangChain"
metric2_label: "Interfaz"
metric2_val: "API de Telegram"
align: left
lang: es
order: 12
category: fullstack
---
Un bot de Telegram que le permite a un dueño de negocio no técnico preguntar sobre ventas e inventario en lenguaje natural y recibir la respuesta en segundos. Un pipeline NL2SQL sobre DeepSeek traduce la pregunta a SQL, la ejecuta contra una réplica PostgreSQL de solo lectura tras guardrails estrictos, y responde en lenguaje natural. La precisión de consultas es 96.5%, y el tiempo de respuesta bajó de una cola de reportes de 48 horas a ~3 segundos.
<!--more-->

### Contexto

Los dueños y el personal no técnico estaban ciegos ante las ventas e inventario en vivo, salvo que le pidieran a un desarrollador un reporte SQL a medida — una vuelta de 48 horas que dejaba las decisiones corriendo sobre datos viejos. Los dashboards estáticos tampoco lo resolvían: nadie puede anticipar todas las preguntas, así que quedaban sin uso ("fatiga de dashboards").

El objetivo era permitir preguntar como se le pregunta a un colega, y recibir un número confiable de vuelta — sin escribir queries ni navegar dashboards.

### Enfoque

La pregunta del usuario se ancla con el contexto del esquema, se traduce a SQL y se valida antes de tocar la base de datos.

**Anclaje:** LangChain recupera el DDL relevante y unos pocos pares pregunta/SQL semánticamente similares desde pgvector, y los inyecta en el prompt.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Dueño de Cadena" as User
node "Bot de Telegram" as Telegram
node "Parser de Intención\n(LangChain + DeepSeek)" as Parser
database "Vector DB (pgvector)\n(Esquema y few-shot)" as Vector

User -> Telegram : "¿Ticket promedio hoy?"
Telegram -> Parser
Parser <--> Vector : Recupera esquema (DDL)\ny consultas similares
Parser -> Parser : Inyecta contexto
@enduml
```

**Guardrails:** un validador AST/regex rechaza todo lo que no sea de solo lectura antes de ejecutarlo contra una réplica.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "SQL Generado" as SQL
node "Validador AST" as Guardrail
database "Réplica de Solo Lectura\n(PostgreSQL)" as DB

SQL --> Guardrail
Guardrail --> Guardrail : Rechaza UPDATE/DROP/DELETE
Guardrail --> DB : Ejecuta consulta limpia
@enduml
```

**Enrutamiento híbrido:** las preguntas históricas van al camino NL2SQL; las predictivas ("pronóstico del próximo mes") se enrutan a módulos matemáticos deterministas en Python en lugar de confiarle la aritmética al LLM.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Pipeline Conversacional Híbrido" {
  [API de Telegram] --> [Backend FastAPI]
  [Backend FastAPI] --> [Enrutador de Intención]

  [Enrutador de Intención] --> [NL2SQL DeepSeek] : Consulta histórica
  [Enrutador de Intención] --> [Modelos Matemáticos (Python)] : Consulta predictiva

  [NL2SQL DeepSeek] --> [DB Solo Lectura]
  [Modelos Matemáticos (Python)] --> [DB Solo Lectura]

  [DB Solo Lectura] --> [Motor de Síntesis] : Datos crudos
  [Motor de Síntesis] --> [API de Telegram] : Respuesta formateada
}
@enduml
```

### Implementación

El núcleo del camino NL2SQL es el anclaje few-shot dinámico: una búsqueda por coseno en pgvector trae los ejemplos validados más cercanos, que entran en un prompt few-shot de LangChain junto al esquema, y DeepSeek (vía su API compatible con OpenAI) genera la consulta a temperatura 0:

```python
def get_similar_few_shots(question, session, limit=2):
    # Pares validados pregunta/SQL más cercanos por distancia coseno de embeddings
    emb = embed(question)
    rows = session.execute(
        select(SqlQueryExample)
        .order_by(SqlQueryExample.embedding.cosine_distance(emb))
        .limit(limit)
    ).scalars().all()
    return [{"question": r.question, "sql_query": r.sql_query} for r in rows]

def build_nl2sql_chain(question, schema_ddl, session):
    few_shots = get_similar_few_shots(question, session)

    prompt = FewShotPromptTemplate(
        examples=few_shots,
        example_prompt=PromptTemplate(
            input_variables=["question", "sql_query"],
            template="Question: {question}\nSQL: {sql_query}",
        ),
        prefix=("You are a PostgreSQL analyst. Return ONLY a valid read-only SQL "
                "query, no prose.\n\nSchema:\n" + schema_ddl),
        suffix="Question: {user_question}\nSQL:",
        input_variables=["user_question"],
    )

    llm = ChatOpenAI(
        openai_api_base="https://api.deepseek.com/v1",
        model_name="deepseek-chat",
        temperature=0.0,  # SQL determinista, sin creatividad
    )
    return (prompt | llm | StrOutputParser()).invoke({"user_question": question})
```

### Decisiones de diseño

- **DeepSeek en vez de modelos cerrados (GPT-4).** Redujo el costo de API en >90% con calidad de SQL comparable.
- **Recuperación semántica del esquema en vez de volcar el esquema completo.** Inyectar solo el DDL y los ejemplos relevantes ahorra tokens y evita que el modelo se pierda en contexto que no necesita.
- **Enrutamiento matemático determinista en vez de cálculo generativo.** Los LLM son poco confiables con la aritmética, así que los pronósticos van a Python (Pandas/statsmodels); el LLM solo traduce lenguaje a SQL.

### Resultados

- **Tiempo de respuesta: cola de 48 horas → ~3.2 segundos.**
- **15+ horas/semana de desarrollo recuperadas** de escribir reportes ad-hoc.
- **96.5% de precisión** en consultas complejas, por el anclaje de esquema más la recuperación few-shot.

### Qué habilitó

El mismo pipeline de anclaje se extiende naturalmente: entrada por voz vía audios de Telegram (Whisper → NL2SQL) para BI manos libres, y chequeos programados en segundo plano que alertan proactivamente a los gerentes cuando el stock baja del umbral de reabastecimiento.
