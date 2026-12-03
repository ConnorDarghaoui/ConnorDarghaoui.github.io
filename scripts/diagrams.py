#!/usr/bin/env python3
"""Generate the project thumbnails as uniform cloud/C4-style architecture diagrams.

Each project declares:
  nodes:  id -> (col, row, kind, label, sublabel)   kind: svc | db | queue | actor | ext ; prefix label with * for the core
  edges:  (from, to, label, style)                  style: "" | "dashed" | "both" (arrows both ways)
  groups: (title, [node ids], padding)              dashed boundary (VPC, cluster, platform...)

Output: assets/img/diagrams/<name>.svg and a 1600x900 .png (needs rsvg-convert).
The PNG is what the site and og:image use. The viewBox is fitted to the content at 16:9,
so every thumbnail fills its frame the same way.

Usage: python3 scripts/diagrams.py
"""
import os
import subprocess
from xml.sax.saxutils import escape

OUT_W, OUT_H = 1600, 900
COL_STEP, ROW_STEP = 370, 175          # 140px channels leave room for edge labels
NODE_W = 230
H_SVC_1, H_SVC_2, H_DB, H_QUEUE, H_ACTOR = 84, 112, 124, 96, 120
SIZE_MAIN, SIZE_SUB, SIZE_EDGE, SIZE_GROUP = 28, 20, 18, 18
CHAR_W = 0.56                                    # average glyph width as a fraction of font size
INK, MUTED, LINE, BG, DOT, CORE_SUB = "#2d3435", "#6f797b", "#8f999b", "#ffffff", "#e8ebeb", "#d7dcdd"
FONT = "Inter, 'Noto Sans', system-ui, sans-serif"

PROJECTS = {
    "medallion": {
        "nodes": {
            "sap": (0, 0, "ext", "SAP", "ERP"),
            "svc": (0, 1, "svc", "Services", "microservices"),
            "kafka": (1, 0.5, "queue", "Kafka", "event bus"),
            "bronze": (2, 0.5, "db", "Bronze", "S3 / ADLS"),
            "spark": (3, 0.5, "svc", "Spark", "schema checks"),
            "silver": (4, -0.15, "db", "Silver", "cleaned"),
            "gold": (4, 1.15, "db", "*Gold", "business metrics"),
            "bi": (5, 1.15, "ext", "Tableau", "BI"),
        },
        "edges": [("sap", "kafka", "", ""), ("svc", "kafka", "", ""), ("kafka", "bronze", "raw", ""),
                  ("bronze", "spark", "", ""), ("spark", "silver", "", ""), ("silver", "gold", "dbt models", ""),
                  ("gold", "bi", "", "")],
        "groups": [("Snowflake", ["silver", "gold"], 26), ("Data platform", ["kafka", "bronze", "spark", "silver", "gold"], 58)],
    },
    "microservices": {
        "nodes": {
            "buyer": (0, 1, "actor", "Buyer", ""),
            "portal": (1, 1, "svc", "Portal", "Vue 3"),
            "kong": (2, 1, "svc", "*Kong", "strangler routing"),
            "orders": (3, 0, "svc", "Orders", "Quarkus"),
            "inventory": (3, 1, "svc", "Inventory", "Quarkus"),
            "mono": (3, 2.15, "svc", "Monolith", "Spring Boot"),
            "odb": (4, 0, "db", "Orders DB", ""),
            "idb": (4, 1, "db", "Stock DB", ""),
            "ldb": (4, 2.15, "db", "Legacy DB", ""),
        },
        "edges": [("buyer", "portal", "", ""), ("portal", "kong", "HTTPS", ""), ("kong", "orders", "", ""),
                  ("kong", "inventory", "", ""), ("kong", "mono", "", "dashed"),
                  ("orders", "odb", "", ""), ("inventory", "idb", "", ""), ("mono", "ldb", "", "")],
        "groups": [("New services", ["orders", "inventory", "odb", "idb"], 26), ("Legacy", ["mono", "ldb"], 26)],
    },
    "demand": {
        "nodes": {
            "erp": (0, 0, "db", "ERP", "transactions"),
            "crm": (0, 1, "db", "CRM", "sales"),
            "elt": (1, 0.5, "svc", "ELT jobs", ""),
            "bq": (2, 0.5, "db", "BigQuery", "feature store"),
            "pymc": (3, 0.5, "svc", "*PyMC model", "Bayesian forecast"),
            "mlflow": (4, 0, "svc", "MLflow", "runs + registry"),
            "report": (4, 1, "ext", "Reorder plan", "per SKU"),
        },
        "edges": [("erp", "elt", "", ""), ("crm", "elt", "", ""), ("elt", "bq", "~50M rows", ""),
                  ("bq", "pymc", "features", ""), ("pymc", "mlflow", "", ""), ("pymc", "report", "", "")],
        "groups": [("Google Cloud", ["elt", "bq", "pymc", "mlflow"], 30)],
    },
    "dashboards": {
        "nodes": {
            "files": (0, 0, "ext", "Excel / CSV", "legacy files"),
            "sql": (0, 1, "db", "Legacy SQL", ""),
            "airflow": (1, -0.75, "svc", "Airflow", "scheduler"),
            "etl": (1, 0.5, "svc", "*Python ETL", "dedupe + cast"),
            "pg": (2, 0.5, "db", "PostgreSQL", "staging + marts"),
            "tableau": (3, 0.5, "svc", "Tableau", "Server"),
            "ops": (4, 0.5, "actor", "Ops team", ""),
        },
        "edges": [("files", "etl", "", ""), ("sql", "etl", "", ""), ("airflow", "etl", "daily", "dashed"),
                  ("etl", "pg", "load", ""), ("pg", "tableau", "", ""), ("tableau", "ops", "", "")],
        "groups": [("Data stack", ["airflow", "etl", "pg"], 30)],
    },
    "llm-inventory": {
        "nodes": {
            "owner": (0, 0.5, "actor", "Store owner", ""),
            "tg": (1, 0.5, "ext", "Telegram", "Bot API"),
            "agent": (2, 0.5, "svc", "*NL2SQL agent", "LangChain"),
            "llm": (2, -0.75, "ext", "DeepSeek", "LLM API"),
            "vec": (2, 1.75, "db", "pgvector", "schema + examples"),
            "sales": (3, 0.5, "db", "Sales DB", "read-only"),
        },
        "edges": [("owner", "tg", "question", "both"), ("tg", "agent", "webhook", "both"), ("agent", "llm", "", "both"),
                  ("agent", "vec", "", ""), ("agent", "sales", "SELECT", "")],
        "groups": [("Bot backend", ["agent", "vec", "sales"], 30)],
    },
    "streaming": {
        "nodes": {
            "svc": (0, 0, "svc", "Services", ""),
            "iot": (0, 1, "ext", "IoT devices", ""),
            "kafka": (1, 0.5, "queue", "Kafka", "raw events"),
            "flink": (2, 0.5, "svc", "*Flink job", "stateful rules"),
            "state": (2, 1.75, "db", "RocksDB", "keyed state"),
            "alerts": (3, 0.5, "svc", "Alerting", "< 50 ms"),
            "dash": (3, 1.75, "ext", "Dashboard", "live"),
        },
        "edges": [("svc", "kafka", "", ""), ("iot", "kafka", "", ""), ("kafka", "flink", "", ""),
                  ("flink", "state", "", "both"), ("flink", "alerts", "anomalies", ""), ("flink", "dash", "", "")],
        "groups": [("Stream platform", ["kafka", "flink", "state"], 30)],
    },
    "infrastructure": {
        "nodes": {
            "eng": (0, 0.5, "actor", "Engineer", ""),
            "git": (1, 0.5, "ext", "Git repo", "IaC + manifests"),
            "tf": (2, 0.5, "svc", "Terraform", "CI pipeline"),
            "argo": (3, 1.75, "svc", "*ArgoCD", "GitOps sync"),
            "rds": (3, 0.5, "db", "RDS", "Multi-AZ"),
            "apps": (4, 1.75, "svc", "Workloads", "pods"),
        },
        "edges": [("eng", "git", "PR", ""), ("git", "tf", "on merge", ""), ("git", "argo", "", "dashed"),
                  ("tf", "rds", "provision", ""), ("argo", "apps", "sync", "")],
        "groups": [("EKS cluster", ["argo", "apps"], 26), ("AWS VPC", ["argo", "apps", "rds"], 58)],
    },
    "sre-observability": {
        "nodes": {
            "api": (0, 0, "svc", "API", ""),
            "workers": (0, 1, "svc", "Workers", ""),
            "etl": (0, 2, "svc", "ETL jobs", ""),
            "otel": (1, 1, "svc", "*OTel", "collector"),
            "prom": (2, 0.5, "db", "Prometheus", "metrics"),
            "loki": (2, 1.6, "db", "Loki", "logs"),
            "am": (3, 0.5, "svc", "Alertmanager", "SLO burn rate"),
            "pd": (4, 0.5, "ext", "PagerDuty", "on-call"),
        },
        "edges": [("api", "otel", "", ""), ("workers", "otel", "", ""), ("etl", "otel", "", ""),
                  ("otel", "prom", "", ""), ("otel", "loki", "", ""), ("prom", "am", "", ""), ("am", "pd", "page", "")],
        "groups": [("Services", ["api", "workers", "etl"], 26), ("Observability stack", ["otel", "prom", "loki", "am"], 30)],
    },
    "saas-multitenant": {
        "nodes": {
            "user": (0, 0.5, "actor", "Tenant user", ""),
            "web": (1, 0.5, "svc", "Web app", "React"),
            "api": (2, 0.5, "svc", "API", "JWT tenant ctx"),
            "pg": (3, 0.5, "db", "*PostgreSQL", "row-level security"),
            "billing": (3, 1.75, "svc", "Billing", "subscriptions"),
        },
        "edges": [("user", "web", "", ""), ("web", "api", "JWT", ""), ("api", "pg", "scoped SQL", ""), ("api", "billing", "", "")],
        "groups": [("Shared cluster · 120+ tenants", ["api", "pg", "billing"], 30)],
    },
    "ai-support": {
        "nodes": {
            "chat": (0, 0, "ext", "Chat", ""),
            "email": (0, 1, "ext", "Email", ""),
            "form": (0, 2, "ext", "Web form", ""),
            "ingest": (1, 1, "svc", "Ingestion", "unified tickets"),
            "rag": (2, 1, "svc", "*RAG service", "draft + citations"),
            "kb": (2, -0.25, "db", "Vector store", "help articles"),
            "ws": (3, 1, "svc", "Workspace", "React"),
            "agent": (4, 1, "actor", "Agent", "approves"),
        },
        "edges": [("chat", "ingest", "", ""), ("email", "ingest", "", ""), ("form", "ingest", "", ""),
                  ("ingest", "rag", "", ""), ("rag", "kb", "", "both"), ("rag", "ws", "draft", ""), ("ws", "agent", "", "both")],
        "groups": [("Support platform", ["ingest", "rag", "kb", "ws"], 30)],
    },
    "experimentation": {
        "nodes": {
            "pm": (0, 0.5, "actor", "Product team", ""),
            "console": (1, 0.5, "svc", "Console", "React"),
            "flags": (2, 0.5, "svc", "Flag service", "bucketing"),
            "sdk": (3, 0.5, "ext", "Client SDKs", "web + mobile"),
            "events": (3, 1.75, "queue", "Events", "exposures"),
            "ch": (4, 1.75, "db", "ClickHouse", "warehouse"),
            "stats": (4, 0.5, "svc", "*Stats engine", "Bayesian"),
        },
        "edges": [("pm", "console", "", ""), ("console", "flags", "publish", ""), ("flags", "sdk", "", ""),
                  ("sdk", "events", "track", ""), ("events", "ch", "", ""), ("ch", "stats", "", "")],
        "groups": [("Platform", ["console", "flags", "events", "ch", "stats"], 30)],
    },
    "tool-builder": {
        "nodes": {
            "ops": (0, 0, "actor", "Ops manager", ""),
            "staff": (0, 1.1, "actor", "Staff", ""),
            "builder": (1, 0, "svc", "*Builder", "drag and drop"),
            "renderer": (1, 1.1, "svc", "Renderer", "React"),
            "api": (2, 0.55, "svc", "API", "Node / Express"),
            "parser": (2, 1.8, "svc", "Logic parser", "expressions"),
            "pg": (3, 0.55, "db", "PostgreSQL", "JSONB schemas"),
        },
        "edges": [("ops", "builder", "", ""), ("staff", "renderer", "", ""), ("builder", "api", "", ""),
                  ("renderer", "api", "", ""), ("api", "parser", "", ""), ("api", "pg", "", "")],
        "groups": [("Web app", ["builder", "renderer"], 26), ("Backend", ["api", "parser", "pg"], 26)],
    },
    "collaboration": {
        "nodes": {
            "a": (0, 0, "actor", "User A", ""),
            "b": (0, 1.1, "actor", "User B", ""),
            "ya": (1, 0, "svc", "Editor", "Yjs client"),
            "yb": (1, 1.1, "svc", "Editor", "Yjs client"),
            "hub": (2, 0.55, "svc", "*Phoenix hub", "WebSockets"),
            "crdt": (3, 0.55, "db", "CRDT state", "in memory"),
        },
        "edges": [("a", "ya", "", ""), ("b", "yb", "", ""), ("ya", "hub", "", "both"), ("yb", "hub", "", "both"),
                  ("hub", "crdt", "merge", "both")],
        "groups": [("Elixir cluster", ["hub", "crdt"], 30)],
    },
}


def node_h(kind, sub):
    return {"db": H_DB, "queue": H_QUEUE, "actor": H_ACTOR}.get(kind, H_SVC_2 if sub else H_SVC_1)


def fits(text, size):
    return len(text) * size * CHAR_W <= NODE_W - 24


def boxes(spec):
    """id -> (x, y, w, h, kind, label, sub, core), centred on its grid cell."""
    out = {}
    for nid, (col, row, kind, label, sub) in spec["nodes"].items():
        h = node_h(kind, sub)
        cx, cy = col * COL_STEP, row * ROW_STEP
        out[nid] = (cx - NODE_W / 2, cy - h / 2, NODE_W, h, kind, label.lstrip("*"), sub, label.startswith("*"))
    return out


def check(name, spec):
    nodes = spec["nodes"]
    assert sum(n[3].startswith("*") for n in nodes.values()) == 1, (name, "needs exactly one core node")
    for nid, (_, _, kind, label, sub) in nodes.items():
        assert kind in ("svc", "db", "queue", "actor", "ext"), (name, nid)
        assert fits(label.lstrip("*"), SIZE_MAIN), (name, label, "too long")
        assert not sub or fits(sub, SIZE_SUB), (name, sub, "too long")
    for a, b, label, style in spec["edges"]:
        assert a in nodes and b in nodes and style in ("", "dashed", "both"), (name, a, b)
        assert nodes[b][0] >= nodes[a][0], (name, a, b, "edges must go left to right or vertical")
        straight = nodes[a][0] == nodes[b][0] or nodes[a][1] == nodes[b][1]
        assert straight or not label, (name, a, b, "only straight edges get labels; elbow labels collide with boundaries")
    for title, ids, _ in spec["groups"]:
        assert all(i in nodes for i in ids), (name, title)


def shape(x, y, w, h, kind, core):
    fill, stroke = (INK, INK) if core else (BG, INK)
    if kind == "db":
        ry = 14
        return (f'<path d="M{x} {y + ry}V{y + h - ry}A{w / 2} {ry} 0 0 0 {x + w} {y + h - ry}V{y + ry}" fill="{fill}" stroke="{stroke}" stroke-width="2.5"/>'
                f'<ellipse cx="{x + w / 2}" cy="{y + ry}" rx="{w / 2}" ry="{ry}" fill="{fill}" stroke="{stroke if not core else CORE_SUB}" stroke-width="2.5"/>')
    if kind == "queue":
        r = h / 2
        slots = "".join(f'<path d="M{x + w - 26 - i * 12} {y + 22}V{y + h - 22}" stroke="{LINE}" stroke-width="2"/>' for i in range(3))  # inside the round cap, clear of the label
        return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{fill}" stroke="{stroke}" stroke-width="2.5"/>{slots}'
    if kind == "actor":
        cx = x + w / 2
        return (f'<circle cx="{cx}" cy="{y + 18}" r="16" fill="{BG}" stroke="{INK}" stroke-width="2.5"/>'
                f'<path d="M{cx - 30} {y + 66}Q{cx - 30} {y + 40} {cx} {y + 40}Q{cx + 30} {y + 40} {cx + 30} {y + 66}" fill="{BG}" stroke="{INK}" stroke-width="2.5"/>')
    dash = ' stroke-dasharray="8 6"' if kind == "ext" else ""
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="12" fill="{fill}" stroke="{stroke}" stroke-width="2.5"{dash}/>'


def text_block(x, y, w, h, kind, label, sub, core):
    main_color = BG if core else INK
    sub_color = CORE_SUB if core else MUTED
    cx = x + w / 2
    if kind == "actor":
        top = y + 98
        out = f'<text x="{cx}" y="{top}" text-anchor="middle" font-size="{SIZE_MAIN}" font-weight="600" fill="{INK}">{escape(label)}</text>'
        if sub:
            out += f'<text x="{cx}" y="{top + 26}" text-anchor="middle" font-size="{SIZE_SUB}" fill="{MUTED}">{escape(sub)}</text>'
        return out
    mid = y + h / 2 + (8 if kind == "db" else 0)
    if not sub:
        return f'<text x="{cx}" y="{mid + 10}" text-anchor="middle" font-size="{SIZE_MAIN}" font-weight="600" fill="{main_color}">{escape(label)}</text>'
    return (f'<text x="{cx}" y="{mid - 4}" text-anchor="middle" font-size="{SIZE_MAIN}" font-weight="600" fill="{main_color}">{escape(label)}</text>'
            f'<text x="{cx}" y="{mid + 24}" text-anchor="middle" font-size="{SIZE_SUB}" fill="{sub_color}">{escape(sub)}</text>')


def edge(a, b, label, style, same_col):
    ax, ay, aw, ah = a[:4]
    bx, by, bw, bh = b[:4]
    dash = ' stroke-dasharray="9 7"' if style == "dashed" else ""
    start = ' marker-start="url(#arrow-start)"' if style == "both" else ""
    if same_col:  # vertical, top-to-bottom or bottom-to-top
        x = ax + aw / 2
        y1, y2 = (ay + ah, by) if by > ay else (ay, by + bh)
        y2 += -4 if by > ay else 4
        d = f"M{x} {y1}V{y2}"
        lx, ly, anchor = x + 12, (y1 + y2) / 2 + 6, "start"
    else:
        x1, y1 = ax + aw, ay + ah / 2
        x2, y2 = bx - 4, by + bh / 2
        if abs(y1 - y2) < 1:
            d = f"M{x1} {y1}H{x2}"
            lx = (x1 + x2) / 2
        else:
            elbow = x2 - (COL_STEP - NODE_W) / 2 + 4  # turn in the channel just before the target
            d = f"M{x1} {y1}H{elbow}V{y2}H{x2}"
            lx = (x1 + elbow) / 2
        ly, anchor = y1 - 10, "middle"
    out = f'<path d="{d}" stroke="{LINE}" stroke-width="2.5" fill="none"{dash}{start} marker-end="url(#arrow)"/>'
    if label:
        out += (f'<text x="{lx}" y="{ly}" text-anchor="{anchor}" font-size="{SIZE_EDGE}" fill="{MUTED}" '
                f'stroke="{BG}" stroke-width="6" paint-order="stroke">{escape(label)}</text>')
    return out


def render(spec):
    bx = boxes(spec)
    parts, extent = [], []
    for title, ids, pad in spec["groups"]:
        xs = [bx[i][0] for i in ids] + [bx[i][0] + bx[i][2] for i in ids]
        ys = [bx[i][1] for i in ids] + [bx[i][1] + bx[i][3] for i in ids]
        x0, y0, x1, y1 = min(xs) - pad, min(ys) - pad - 30, max(xs) + pad, max(ys) + pad
        extent.append((x0, y0, x1, y1))
        parts.append(f'<rect x="{x0}" y="{y0}" width="{x1 - x0}" height="{y1 - y0}" rx="18" fill="none" stroke="{LINE}" stroke-width="2" stroke-dasharray="10 8"/>'
                     f'<text x="{x0 + 18}" y="{y0 + 28}" font-size="{SIZE_GROUP}" font-weight="600" letter-spacing="2" fill="{MUTED}">{escape(title.upper())}</text>')
    cols = {nid: n[0] for nid, n in spec["nodes"].items()}
    for a, b, label, style in spec["edges"]:
        parts.append(edge(bx[a], bx[b], label, style, cols[a] == cols[b]))
    for x, y, w, h, kind, label, sub, core in bx.values():
        extent.append((x, y, x + w, y + h))
        parts.append(shape(x, y, w, h, kind, core) + text_block(x, y, w, h, kind, label, sub, core))

    # Fit a 16:9 viewBox around everything so each thumbnail fills its frame the same way
    margin = 56
    x0 = min(e[0] for e in extent) - margin
    y0 = min(e[1] for e in extent) - margin
    x1 = max(e[2] for e in extent) + margin
    y1 = max(e[3] for e in extent) + margin
    w, h = x1 - x0, y1 - y0
    if w / h < OUT_W / OUT_H:
        grow = h * OUT_W / OUT_H - w
        x0, w = x0 - grow / 2, w + grow
    else:
        grow = w * OUT_H / OUT_W - h
        y0, h = y0 - grow / 2, h + grow
    vb = f"{x0:.1f} {y0:.1f} {w:.1f} {h:.1f}"
    return "\n".join([
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" width="{OUT_W}" height="{OUT_H}" font-family="{FONT}">',
        "<defs>",
        f'<pattern id="dots" width="32" height="32" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.6" fill="{DOT}"/></pattern>',
        f'<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M0 0L10 5L0 10z" fill="{LINE}"/></marker>',
        f'<marker id="arrow-start" viewBox="0 0 10 10" refX="1" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M10 0L0 5L10 10z" fill="{LINE}"/></marker>',
        "</defs>",
        f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{BG}"/>',
        f'<rect x="{x0:.1f}" y="{y0:.1f}" width="{w:.1f}" height="{h:.1f}" fill="url(#dots)"/>',
        *parts,
        "</svg>",
    ])


def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    dest = os.path.join(root, "assets", "img", "diagrams")
    os.makedirs(dest, exist_ok=True)
    for name, spec in PROJECTS.items():
        check(name, spec)
        svg_path = os.path.join(dest, name + ".svg")
        with open(svg_path, "w") as f:
            f.write(render(spec))
        subprocess.run(["rsvg-convert", "-w", str(OUT_W), "-h", str(OUT_H), svg_path, "-o", svg_path[:-4] + ".png"], check=True)
        print("wrote", name)


if __name__ == "__main__":
    main()
