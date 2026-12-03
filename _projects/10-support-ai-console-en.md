---
layout: project
title: "AI Customer Support Console"
short_title: "Fullstack AI Support"
image: "/assets/img/diagrams/ai-support.png"
status: "DEPLOYED"
metric1_label: "First Response"
metric1_val: "-42% Time"
metric2_label: "Stack"
metric2_val: "FastAPI / React / RAG"
align: right
lang: en
order: 6
category: fullstack
---
A fullstack support console that unifies conversations, knowledge retrieval, and agent workflow in one surface. A RAG pipeline drafts grounded answers with citations; a human always approves before sending. First-response time dropped 42%, agents accept 78% of drafts as-is, and audited factual accuracy is 99.2%.
<!--more-->

### Context

Answering one ticket meant an agent juggling seven tabs — chat history, CRM, an escalation Slack channel, the Jira backlog, and three (often stale) doc repos. The result was slow, inconsistent replies and burnout, with a lot of answers copy-pasted from outdated templates held together by tribal memory.

The goal was to put the right context in front of the agent automatically, and let AI draft the reply — without ever letting it send unreviewed.

### Approach

Omnichannel intake feeds one ticket queue; a RAG engine drafts a grounded answer; the agent reviews and approves.

**Intake:** messages from every channel normalize into one prioritized queue in the React workspace.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

actor "Customer" as Customer
node "Omnichannel Ingestion" as Ingestion
node "Ticket Orchestrator" as Tickets
node "Agent Workspace\n(React)" as Workspace

Customer --> Ingestion : Chat / Email / Web Form
Ingestion --> Tickets : Unified ticket stream
Tickets --> Workspace : Prioritized queue
@enduml
```

**RAG with a human gate:** retrieve relevant docs, ground the LLM, propose an answer with citations — the agent approves before anything reaches the customer.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "User Question" as Q
node "Retriever\n(Vector Search)" as Retriever
node "LLM Answer Draft" as LLM
node "Agent Approval Gate" as Gate
node "Response API" as API

Q --> Retriever : Relevant docs + past tickets
Retriever --> LLM : Grounded context
LLM --> Gate : Proposed answer + citations
Gate --> API : Approved response
@enduml
```

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "AI Support Operations Console" {
  [Omnichannel Intake] --> [Ticketing Core]
  [Ticketing Core] --> [RAG Engine]
  [RAG Engine] --> [LLM Draft Responses]
  [LLM Draft Responses] --> [Agent Review]
  [Agent Review] --> [Customer Reply]
  [Ticketing Core] --> [SLA Dashboard]
  [SLA Dashboard] --> [Team Leads]
}
@enduml
```

### Implementation

An async FastAPI endpoint embeds the question, retrieves the top matches from Qdrant, and prompts GPT-4 with the retrieved context and a strict "answer only from this context, otherwise escalate" system instruction — returning the draft plus its sources and a confidence score from the retrieval similarity:

```python
@app.post("/api/rag/draft-response", response_model=AIProposedResponse)
async def generate_draft_response(ticket: TicketQuery):
    if not ticket.query_text.strip():
        raise HTTPException(400, "Empty ticket query.")

    query_vector = embedding_model.encode(ticket.query_text).tolist()  # all-MiniLM-L6-v2
    hits = vector_store.search(collection_name="support_kb", query_vector=query_vector, limit=3)

    sources = [SourceDocument(document_id=h.id, title=h.payload.get("title", "Article"),
                              snippet=h.payload.get("content", ""), score=h.score) for h in hits]
    context = "\n\n".join(f"[{s.title}]: {s.snippet}" for s in sources)

    system = ("Answer ONLY from the provided documentation. If it doesn't contain the answer, "
              "say so and tell the agent to escalate. Do not invent facts.")
    user = f"CONTEXT:\n{context}\n\nQUESTION:\n{ticket.query_text}\n\nDraft a polite, cited reply."

    resp = openai.ChatCompletion.create(
        model="gpt-4",
        messages=[{"role": "system", "content": system}, {"role": "user", "content": user}],
        temperature=0.3,  # low temperature keeps it grounded
        max_tokens=500,
    )
    confidence = sum(s.score for s in sources) / len(sources) if sources else 0.0
    return AIProposedResponse(proposed_draft=resp.choices[0].message.content,
                              confidence_score=round(confidence, 2), sources=sources)
```

### Trade-offs

- **Qdrant semantic search over Elasticsearch keyword search.** Customers use informal terms, not the manual's wording; embeddings match meaning, so synonyms and typos still find the right doc.
- **FastAPI over Django.** One ticket needs concurrent calls to Qdrant and OpenAI; async keeps the endpoint from blocking on network I/O.
- **Human-in-the-loop gate, always.** Slightly slower than full auto-send, but tone and accuracy are checked before anything reaches a customer.

### Results

- **First-response time: 28 min → 16 min** (−42%).
- **78% of AI drafts sent with zero or minor edits.**
- **99.2% factual accuracy** in manual audits, from strict grounding and system instructions.

### What it enabled

The same pipeline scales up carefully: zero-touch auto-reply for high-confidence tickets (retrieval score > 0.95) on secondary channels, and an RLHF loop that logs every agent edit as training data to keep improving the drafts.
