---
layout: project
title: "Consola de Soporte al Cliente con IA"
short_title: "Fullstack AI Support"
image: "/assets/img/diagrams/ai-support.png"
status: "DEPLOYED"
metric1_label: "Primera Respuesta"
metric1_val: "-42% Tiempo"
metric2_label: "Stack"
metric2_val: "FastAPI / React / RAG"
align: right
lang: es
order: 6
category: fullstack
---
Una consola de soporte fullstack que unifica conversaciones, recuperación de conocimiento y flujo del agente en una sola superficie. Un pipeline RAG redacta respuestas aterrizadas con citas; un humano siempre aprueba antes de enviar. El tiempo de primera respuesta bajó 42%, los agentes aceptan el 78% de los borradores tal cual, y la precisión auditada es 99.2%.
<!--more-->

### Contexto

Responder un ticket implicaba que un agente hiciera malabares con siete pestañas — historial de chat, CRM, un canal de Slack de escalamiento, el backlog de Jira y tres repos de documentación (a menudo desactualizados). El resultado eran respuestas lentas e inconsistentes y burnout, con muchas contestaciones copiadas de plantillas viejas sostenidas por memoria tribal.

El objetivo era poner el contexto correcto frente al agente automáticamente, y dejar que la IA redacte la respuesta — sin permitirle nunca enviar sin revisión.

### Enfoque

La ingesta omnicanal alimenta una sola cola de tickets; un motor RAG redacta una respuesta aterrizada; el agente revisa y aprueba.

**Ingesta:** los mensajes de todos los canales se normalizan en una única cola priorizada en el workspace de React.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Cliente" as Customer
node "Ingesta Omnicanal" as Ingestion
node "Orquestador de Tickets" as Tickets
node "Workspace de Agente\n(React)" as Workspace

Customer --> Ingestion : Chat / Email / Formulario
Ingestion --> Tickets : Flujo unificado de tickets
Tickets --> Workspace : Cola priorizada
@enduml
```

**RAG con puerta humana:** recuperar docs relevantes, aterrizar el LLM, proponer una respuesta con citas — el agente aprueba antes de que algo llegue al cliente.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Pregunta del Usuario" as Q
node "Retriever\n(Búsqueda Vectorial)" as Retriever
node "Borrador de Respuesta LLM" as LLM
node "Puerta de Aprobación del Agente" as Gate
node "Response API" as API

Q --> Retriever : Docs relevantes + tickets previos
Retriever --> LLM : Contexto aterrizado
LLM --> Gate : Respuesta propuesta + citas
Gate --> API : Respuesta aprobada
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Consola Operativa de Soporte con IA" {
  [Ingesta Omnicanal] --> [Core de Ticketing]
  [Core de Ticketing] --> [Motor RAG]
  [Motor RAG] --> [Borradores LLM]
  [Borradores LLM] --> [Revisión de Agente]
  [Revisión de Agente] --> [Respuesta al Cliente]
  [Core de Ticketing] --> [Dashboard SLA]
  [Dashboard SLA] --> [Líderes de Soporte]
}
@enduml
```

### Implementación

Un endpoint async de FastAPI genera el embedding de la pregunta, recupera las mejores coincidencias de Qdrant y le pasa a GPT-4 el contexto recuperado con una instrucción de sistema estricta ("responde solo desde este contexto, si no, escala" ) — devolviendo el borrador con sus fuentes y un score de confianza calculado desde la similitud de recuperación:

```python
@app.post("/api/rag/draft-response", response_model=AIProposedResponse)
async def generate_draft_response(ticket: TicketQuery):
    if not ticket.query_text.strip():
        raise HTTPException(400, "Consulta de ticket vacía.")

    query_vector = embedding_model.encode(ticket.query_text).tolist()  # all-MiniLM-L6-v2
    hits = vector_store.search(collection_name="support_kb", query_vector=query_vector, limit=3)

    sources = [SourceDocument(document_id=h.id, title=h.payload.get("title", "Documento"),
                              snippet=h.payload.get("content", ""), score=h.score) for h in hits]
    context = "\n\n".join(f"[{s.title}]: {s.snippet}" for s in sources)

    system = ("Responde SOLO desde la documentación provista. Si no contiene la respuesta, "
              "dilo e indica al agente que escale. No inventes datos.")
    user = f"CONTEXTO:\n{context}\n\nPREGUNTA:\n{ticket.query_text}\n\nRedacta una respuesta cortés y citada."

    resp = openai.ChatCompletion.create(
        model="gpt-4",
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.3,  # temperatura baja para mantenerlo aterrizado
        max_tokens=500,
    )
    confidence = sum(s.score for s in sources) / len(sources) if sources else 0.0
    return AIProposedResponse(proposed_draft=resp.choices[0].message.content,
                              confidence_score=round(confidence, 2), sources=sources)
```

### Decisiones de diseño

- **Búsqueda semántica con Qdrant en vez de keywords con Elasticsearch.** Los clientes usan términos informales, no el vocabulario del manual; los embeddings emparejan significado, así que sinónimos y typos igual encuentran el doc correcto.
- **FastAPI en vez de Django.** Un ticket necesita llamadas concurrentes a Qdrant y OpenAI; async evita que el endpoint se bloquee en I/O de red.
- **Puerta human-in-the-loop, siempre.** Un poco más lento que el envío automático, pero el tono y la precisión se revisan antes de que algo llegue al cliente.

### Resultados

- **Tiempo de primera respuesta: 28 min → 16 min** (−42%).
- **78% de los borradores de IA enviados con ediciones nulas o mínimas.**
- **99.2% de precisión factual** en auditorías manuales, por el anclaje estricto y las instrucciones de sistema.

### Qué habilitó

El mismo pipeline escala con cuidado: auto-respuesta sin intervención para tickets de alta confianza (score de recuperación > 0.95) en canales secundarios, y un bucle RLHF que registra cada edición del agente como datos de entrenamiento para seguir mejorando los borradores.
