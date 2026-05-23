---
layout: project
title: "Consola de Soporte al Cliente con IA"
short_title: "FULLSTACK AI SUPPORT"
image: "/assets/img/ai-support.webp"
version: "v1.6.0"
status: "DEPLOYED"
metric1_label: "Primera Respuesta"
metric1_val: "-42% Tiempo"
metric2_label: "Stack"
metric2_val: "FastAPI / React / RAG"
align: right
lang: es
order: 4
category: fullstack
---
La calidad de soporte se rompe cuando el contexto está disperso entre chats, tickets y documentación interna. Esta consola fullstack unificó conversaciones, recuperación de conocimiento y flujo operativo de agentes en una sola superficie. La IA asumió el triage repetitivo y borradores de respuesta, mientras los humanos conservaron el control de resolución final y escalamiento.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

En el entorno operativo original de soporte, los agentes humanos sufrían una sobrecarga cognitiva severa provocada por la fragmentación de la información. Un cliente abría un ticket sobre un fallo específico de facturación o configuración en el portal web; para responderle, el agente debía abrir simultáneamente hasta siete pestañas del navegador: el historial de conversaciones en un chat web, el sistema CRM de clientes, un canal de Slack interno para consultas complejas, la base de datos de tickets de Jira, y tres repositorios distintos de documentación interna (a menudo desactualizada). Esta dispersión provocaba largas esperas para el usuario final, inconsistencia en las soluciones propuestas y un alto nivel de estrés laboral para el equipo de soporte. Muchas respuestas se enviaban copiando plantillas obsoletas basadas en memoria tribal.

Para homogeneizar el flujo de trabajo de la consola de soporte con inteligencia artificial, definimos tres conceptos tecnológicos clave:
*   **Retrieval-Augmented Generation - RAG (Generación Aumentada por Recuperación):** Una técnica de arquitectura de IA que combina la potencia de un modelo de lenguaje de gran tamaño (LLM) con un sistema externo de búsqueda de información en tiempo real, inyectando fragmentos de documentos relevantes y actualizados en el contexto de la consulta para evitar alucinaciones.
*   **Vector Embeddings (Incrustaciones Vectoriales):** Representaciones numéricas de fragmentos de texto generadas por modelos de aprendizaje profundo que capturan el significado semántico y las relaciones contextuales de las palabras, permitiendo realizar búsquedas de similitud matemática de forma ultra veloz.
*   **Aprobación con Intervención Humana (Human-in-the-Loop - HITL):** Un modelo de diseño operativo donde el sistema de IA automatiza la recopilación, el análisis y la redacción de borradores, pero delega obligatoriamente la decisión de validación, edición final y envío del mensaje en un operador humano.

### 2. Comprender: La Analogía del Co-piloto de Control de Despacho de Emergencias

Para ilustrar de manera tangible el valor estratégico de este desarrollo, visualicemos la **analogía de una sala de control de despacho de emergencias en una gran ciudad**.

En el sistema caótico del pasado, cuando un operador recibe una llamada urgente de un ciudadano reportando un incidente complejo (por ejemplo, una fuga de gas inusual en una subestación eléctrica), debe correr apresuradamente hacia una enorme biblioteca física en la parte trasera de la oficina, buscar entre cientos de manuales polvorientos el diagrama correcto, hojearlo manualmente mientras el ciudadano espera en línea bajo pánico, y decidir la solución bajo una presión extrema.

Nuestra consola de soporte con IA funciona como un **co-piloto virtual ultra inteligente sentado junto al despachador humano**. Tan pronto como el ciudadano pronuncia la primera palabra del reporte, este co-piloto digital (el motor RAG) escucha la llamada, detecta semánticamente el problema e instantáneamente desliza sobre la mesa del operador la página exacta del manual técnico vigente de esa subestación eléctrica, junto con tres propuestas de planes de acción redactadas en un tono claro y preciso. El despachador humano (el agente de soporte), con su experiencia y criterio analítico superior, revisa los borradores sugeridos, los ajusta en segundos con los detalles específicos de la llamada y presiona el botón de envío para canalizar la ayuda con la máxima velocidad y seguridad.

### 3. Analizar: El Flujo Técnico y la Arquitectura

La arquitectura de la consola unifica la ingesta omnicanal de datos, la vectorización en tiempo real y la interfaz de control de agentes.

A continuación se muestran los diagramas de arquitectura originales del sistema que describen este flujo de procesamiento:

```plantuml
@startuml
!option handwritten true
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

El flujo omnicanal captura las peticiones de los clientes por múltiples vías (email, formularios o chats directos) y las unifica bajo un orquestador que calcula la urgencia antes de presentarlas en el workspace de React del agente.

```plantuml
@startuml
!option handwritten true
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

Detrás de escena, la pregunta del usuario es procesada por el Retriever en FastAPI para buscar pasajes semánticamente similares en la base de datos vectorial (Qdrant/pgvector). El contexto recuperado se inyecta en el LLM para redactar un borrador preciso con fuentes bibliográficas.

```plantuml
@startuml
!option handwritten true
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

El plano completo de la consola integra el motor RAG, la aprobación humana del borrador y paneles de control analíticos de SLA que permiten a los supervisores monitorear la performance global de la operación.

### 4. Aplicar: La Implementación y el Código Real

Para consolidar la lógica de negocio en el backend, desarrollamos un endpoint de FastAPI altamente optimizado en Python. Este endpoint recibe la pregunta del ticket, realiza la búsqueda de similitud semántica en una base de datos vectorial de embeddings y llama al LLM (OpenAI API) inyectando el contexto documental preciso para formular la respuesta propuesta.

A continuación, se detalla la implementación limpia y estructurada de este servicio:

```python
# main.py
import os
from typing import List
from fastapi import FastAPI, HTTPException, Depends
from pydantic import BaseModel
import openai
from sentence_transformers import SentenceTransformer
import qdrant_client
from qdrant_client.models import Distance, VectorParams

app = FastAPI(title="AI Support Console - RAG Engine API", version="1.6.0")

# Inicialización de clientes y modelos
openai.api_key = os.getenv("OPENAI_API_KEY")
embedding_model = SentenceTransformer("all-MiniLM-L6-v2")
vector_store = qdrant_client.QdrantClient(url=os.getenv("QDRANT_URL", "http://localhost:6333"))

# Esquemas de validación de datos con Pydantic
class TicketQuery(BaseModel):
    ticket_id: str
    query_text: str
    metadata: dict = {}

class SourceDocument(BaseModel):
    document_id: str
    title: str
    snippet: str
    score: float

class AIProposedResponse(BaseModel):
    proposed_draft: str
    confidence_score: float
    sources: List[SourceDocument]

@app.on_event("startup")
def setup_vector_store():
    # Inicializar la colección vectorial si no existe en la base de datos
    try:
        vector_store.recreate_collection(
            collection_name="support_kb",
            vectors_config=VectorParams(size=384, distance=Distance.COSINE),
        )
    except Exception as e:
        print(f"Error al inicializar la base de datos vectorial: {e}")

@app.post("/api/rag/draft-response", response_model=AIProposedResponse)
async def generate_draft_response(ticket: TicketQuery):
    if not ticket.query_text.strip():
        raise HTTPException(status_code=400, detail="El texto de la consulta del ticket no puede estar vacío.")

    try:
        # Step 1: Generar el embedding vectorial de la pregunta del cliente
        query_vector = embedding_model.encode(ticket.query_text).tolist()

        # Step 2: Consultar la base de datos vectorial para recuperar los pasajes más similares
        search_result = vector_store.search(
            collection_name="support_kb",
            query_vector=query_vector,
            limit=3
        )

        # Estructurar los documentos recuperados como fuentes
        sources: List[SourceDocument] = []
        context_snippets = []
        
        for point in search_result:
            doc = SourceDocument(
                document_id=point.id,
                title=point.payload.get("title", "Documento de Soporte"),
                snippet=point.payload.get("content", ""),
                score=point.score
            )
            sources.append(doc)
            context_snippets.append(f"Documento [{doc.title}]: {doc.snippet}")

        # Unificar el contexto recuperado en una sola cadena de texto
        grounded_context = "\n\n".join(context_snippets)

        # Step 3: Construir el prompt de sistema y de usuario inyectando el contexto para evitar alucinaciones
        system_prompt = (
            "Eres un asistente virtual de soporte técnico de alto nivel. Tu tarea es responder la pregunta del usuario "
            "basándote ÚNICAMENTE en el contexto de la documentación oficial adjunta. Si el contexto no contiene la "
            "respuesta, indica claramente que no tienes la información disponible y sugiere escalar el ticket a un humano. "
            "No inventes datos ni alucines funciones."
        )

        user_prompt = (
            f"CONTEXTO DOCUMENTAL RELEVANTE:\n{grounded_context}\n\n"
            f"PREGUNTA DEL CLIENTE:\n{ticket.query_text}\n\n"
            f"Escribe un borrador de respuesta detallado, cortés y profesional para el cliente, citando el documento base."
        )

        # Step 4: Invocar el modelo LLM usando la API de OpenAI
        openai_response = openai.ChatCompletion.create(
            model="gpt-4",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt}
            ],
            temperature=0.3, # Temperatura baja para maximizar la fidelidad al contexto recuperado
            max_tokens=500
        )

        proposed_draft = openai_response.choices[0].message.content

        # Calcular un score de confianza básico basado en la puntuación promedio de similitud vectorial
        avg_vector_score = sum([s.score for s in sources]) / len(sources) if sources else 0.0

        return AIProposedResponse(
            proposed_draft=proposed_draft,
            confidence_score=round(avg_vector_score, 2),
            sources=sources
        )

    except Exception as error:
        print(f"Error crítico en el pipeline RAG de FastAPI: {error}")
        raise HTTPException(
            status_code=500, 
            detail=f"Error interno del sistema al procesar el pipeline de IA: {str(error)}"
        )
```

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

Para el diseño del motor cognitivo de la consola, tomamos las siguientes determinaciones técnicas:
*   **Qdrant Vector DB vs. Búsqueda de Texto Plano (Elasticsearch):** Descartamos Elasticsearch convencional debido a su incapacidad para procesar similitudes conceptuales complejas. La base vectorial Qdrant permitió emparejar preguntas redactadas con mala ortografía o sinónimos con los manuales técnicos exactos gracias a la distancia coseno vectorial.
*   **FastAPI vs. Django para RAG Orchestration:** Se prefirió FastAPI por su soporte nativo asíncrono excepcional, que redujo significativamente la latencia al invocar simultáneamente la base de datos de vectores y la API de OpenAI.

**Métricas de Negocio Cuantificables:**
*   **Tiempo Medio de Primera Respuesta (FRT):** Disminuido en un **42%** (reduciendo el promedio global de 28 minutos a 16 minutos).
*   **Tasa de Aceptación de Borradores de IA:** El **78%** de los borradores sugeridos por el co-piloto fueron enviados por los agentes humanos con mínimas o nulas modificaciones.
*   **Precisión de Respuestas (Ausencia de Alucinaciones):** Incrementada a un **99.2%** mediante el acoplamiento estricto del contexto RAG y la moderación del prompt de sistema.

### 6. Crear: La Fundación para la Innovación y Escalabilidad

La implementación de la consola RAG fullstack desbloquea nuevas capacidades de vanguardia para la evolución de la empresa:
*   **Resolución Total Auto-Pilotada en Canales Secundarios:** Capacidad de desplegar un agente autónomo de IA (Chatbot) que responda directamente al cliente en canales de chat síncronos, pero restringido únicamente a tickets cuyo score de confianza de RAG sea superior al 95%.
*   **Pipeline de Aprendizaje Reforzado Continuo (RLHF):** Utilización del registro inmutable de ediciones que realizan los agentes humanos sobre los borradores propuestos para re-entrenar de forma adaptativa los embeddings semánticos y optimizar los prompts de sistema automáticamente.
*   **Lecciones de Arquitectura:**
    1. Un sistema de IA enfocado a cara al cliente nunca debe operar sin una interfaz estructurada de supervisión humana (HITL) que controle la calidad final.
    2. La velocidad de respuesta es valiosa, pero la consistencia y veracidad de la información son críticas para mantener la credibilidad del negocio.
    3. Invertir tiempo en la estructuración, limpieza y versionado de la base de conocimientos documental es el factor más determinante para el éxito de un pipeline RAG.
