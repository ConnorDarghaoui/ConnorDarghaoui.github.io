---
layout: project
title: "Telegram NL2SQL Bot for Hardware Retail"
short_title: "NL2SQL Telegram Bot"
image: "/assets/img/diagrams/llm-inventory.png"
status: "DEPLOYED"
metric1_label: "NL2SQL Engine"
metric1_val: "DeepSeek / LangChain"
metric2_label: "Interface"
metric2_val: "Telegram API"
align: left
lang: en
order: 12
category: fullstack
---
A Telegram bot that lets a non-technical business owner ask about sales and inventory in plain language and get an answer in seconds. A DeepSeek-powered NL2SQL pipeline translates the question to SQL, runs it against a read-only PostgreSQL replica behind strict guardrails, and replies in natural language. Query accuracy is 96.5%, and time-to-answer dropped from a 48-hour report queue to ~3 seconds.
<!--more-->

### Context

Owners and non-technical staff were blind to live sales and inventory unless they asked a developer for a custom SQL report — a 48-hour round trip that left decisions running on stale data. Static BI dashboards didn't fix it either: nobody can anticipate every question, so the dashboards went unused ("dashboard fatigue").

The goal was to let someone ask a question the way they'd ask a colleague, and get a trustworthy number back — without writing queries or navigating dashboards.

### Approach

The user's question is grounded with schema context, translated to SQL, and validated before it ever touches the database.

**Grounding:** LangChain retrieves the relevant DDL and a few semantically similar question/SQL pairs from pgvector, and injects them into the prompt.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Store Owner" as User
node "Telegram Bot" as Telegram
node "Intent Parser\n(LangChain + DeepSeek)" as Parser
database "Vector DB (pgvector)\n(Schema & few-shot)" as Vector

User -> Telegram : "Average ticket today?"
Telegram -> Parser
Parser <--> Vector : Retrieve schema (DDL)\n& similar queries
Parser -> Parser : Inject context
@enduml
```

**Guardrails:** an AST/regex validator rejects anything that isn't read-only before execution against a replica.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Generated SQL" as SQL
node "AST Validator" as Guardrail
database "Read-Only Replica\n(PostgreSQL)" as DB

SQL --> Guardrail
Guardrail --> Guardrail : Reject UPDATE/DROP/DELETE
Guardrail --> DB : Execute clean query
@enduml
```

**Hybrid routing:** historical questions go to the NL2SQL path; predictive ones ("next month's forecast") route to deterministic Python math modules instead of trusting the LLM to do arithmetic.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Hybrid Conversational Pipeline" {
  [Telegram API] --> [FastAPI Backend]
  [FastAPI Backend] --> [Intent Router]

  [Intent Router] --> [DeepSeek NL2SQL] : Historical query
  [Intent Router] --> [Python Math Models] : Predictive query

  [DeepSeek NL2SQL] --> [Read-Only Database]
  [Python Math Models] --> [Read-Only Database]

  [Read-Only Database] --> [Synthesis Engine] : Raw data
  [Synthesis Engine] --> [Telegram API] : Formatted answer
}
@enduml
```

### Implementation

The core of the NL2SQL path is dynamic few-shot grounding: a pgvector cosine search pulls the closest validated examples, which go into a LangChain few-shot prompt alongside the schema, and DeepSeek (via its OpenAI-compatible API) generates the query at temperature 0:

```python
def get_similar_few_shots(question, session, limit=2):
    # Nearest validated question/SQL pairs by embedding cosine distance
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
        temperature=0.0,  # deterministic SQL, no creativity
    )
    return (prompt | llm | StrOutputParser()).invoke({"user_question": question})
```

### Trade-offs

- **DeepSeek over closed models (GPT-4).** Cut API cost by >90% at comparable SQL quality.
- **Semantic schema retrieval over dumping the whole schema.** Injecting only the relevant DDL and examples saves tokens and keeps the model from getting lost in context it doesn't need.
- **Deterministic math routing over generative calculation.** LLMs are unreliable at arithmetic, so forecasts go to Python (Pandas/statsmodels); the LLM only ever translates language to SQL.

### Results

- **Time-to-answer: 48-hour queue → ~3.2 seconds.**
- **15+ developer hours/week reclaimed** from writing ad-hoc reports.
- **96.5% query accuracy** on complex questions, from schema grounding plus few-shot retrieval.

### What it enabled

The same grounding pipeline extends naturally: voice input via Telegram audio (Whisper → NL2SQL) for hands-free BI, and scheduled background checks that proactively alert managers when stock drops below reorder thresholds.
