---
layout: project
title: "Infraestructura Cloud GitOps"
short_title: "Cloud & GitOps"
image: "/assets/img/diagrams/infrastructure.png"
status: "INMUTABLE"
metric1_label: "Disponibilidad"
metric1_val: "99.99% (Multi-AZ)"
metric2_label: "Automatización"
metric2_val: "Terraform / Kubernetes"
align: left
lang: es
order: 11
category: data
---
Toda la infraestructura declarada como código (Terraform) y reconciliada por un ciclo GitOps basado en pull (ArgoCD), para que producción nunca se modifique a mano. Los despliegues bajaron de un ritual manual de 30 minutos a menos de 4, el clúster se puede reconstruir desde cero en menos de 12 minutos, y la disponibilidad se mantiene en 99.99% en múltiples zonas.
<!--more-->

### Contexto

El aprovisionamiento era un ritual manual: los ingenieros creaban VPCs y bases de datos con clics en la consola y gestionaban llaves SSH en sus laptops. El resultado era deriva de configuración, brechas de seguridad imposibles de rastrear y "miedo a los viernes de despliegue" — los releases requerían trabajo manual en servidores, y la recuperación tras una falla era lenta porque nadie tenía una definición autoritativa de cómo debía verse producción.

### Enfoque

Dos repos Git, dos ciclos. Terraform aprovisiona la nube (red, base de datos, clúster); un controlador GitOps corriendo dentro del clúster reconcilia continuamente los manifiestos de aplicación contra el estado vivo.

**Aprovisionamiento:** un push al repo de infraestructura ejecuta `terraform apply` en CI.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Repositorio Git\n(Infraestructura)" as Git
node "CLI de Terraform\n(Pipeline CI/CD)" as TF
cloud "Proveedor Cloud\n(AWS / GCP)" as Cloud

Git --> TF : terraform apply
TF --> Cloud : Aprovisiona VPC, RDS, EKS
@enduml
```

**Reconciliación:** ArgoCD lee el estado deseado del repo de manifiestos y converge el clúster hacia él, de forma continua.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Repositorio Git\n(Manifiestos App)" as Repo
node "ArgoCD / Flux\n(Controlador GitOps)" as GitOps
node "Clúster Kubernetes" as K8s

Repo <-- GitOps : Lee estado deseado
GitOps --> K8s : Aplica estado actual
GitOps --> GitOps : Reconciliación continua
@enduml
```

**Extremo a extremo:** merge → CI construye y sube la imagen → el controlador detecta el cambio de manifiesto y lo despliega con cero downtime.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Ecosistema Cloud Cero-Downtime" {
  [Desarrollador / Arquitecto] --> [GitHub Pull Request]

  package "Integración Continua (CI)" {
    [GitHub Pull Request] --> [Pruebas Unitarias]
    [Pruebas Unitarias] --> [Construir Imagen Docker]
    [Construir Imagen Docker] --> [Registry de Imágenes]
  }

  package "Plano de Datos Kubernetes" {
    [Controlador GitOps] ..> [GitHub Pull Request] : Detecta nuevo manifiesto
    [Controlador GitOps] --> [Deployment K8s] : Sincroniza estado
    [Deployment K8s] ..> [Registry de Imágenes] : Descarga nueva imagen
    [Deployment K8s] --> [Réplicas (Pods)] : Rolling update
  }
}
@enduml
```

### Implementación

Las piezas que sostienen la config de Terraform son el backend remoto con state locking — para que dos ejecuciones de CI concurrentes no corrompan el estado — y el node group administrado con autoescalado. Los secretos vienen de AWS Secrets Manager, nunca del HCL:

```hcl
terraform {
  required_version = ">= 1.5.0"
  backend "s3" {
    bucket         = "enterprise-gitops-tfstate"
    key            = "production/infrastructure.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-state-locks"  # bloqueo de estado distribuido
    encrypt        = true
  }
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 19.0"

  cluster_name    = "production-core-cluster"
  cluster_version = "1.27"

  cluster_endpoint_public_access  = false  # solo endpoint privado
  cluster_endpoint_private_access = true

  vpc_id     = module.vpc.vpc_id           # VPC multi-AZ (3 zonas)
  subnet_ids = module.vpc.private_subnets

  eks_managed_node_groups = {
    general = {
      min_size       = 3
      max_size       = 10
      desired_size   = 3
      instance_types = ["t3.medium"]
    }
  }
}
```

### Decisiones de diseño

- **ArgoCD basado en pull en vez de pipelines push tipo Jenkins.** Correr el ciclo de reconciliación dentro del clúster significa que el CI externo nunca tiene credenciales de admin (`kubeconfig`) — una superficie de ataque mucho menor.
- **Multi-AZ en vez de una sola zona.** Mayor costo de NAT y replicación de BD, pero el sistema absorbe la caída de una zona completa sin caerse.
- **Estado remoto en S3 + locks en DynamoDB en vez de estado local.** Los pull requests concurrentes no pueden ejecutar applies solapados que corrompan el archivo de estado.

### Resultados

- **99.99% de disponibilidad** en los node groups multi-AZ.
- **Reconstrucción completa del clúster en menos de 12 minutos** (RTO de recuperación ante desastres) solo desde el código.
- **Tiempo de despliegue 30 min → menos de 4 min** (~87% más rápido), habilitando 45+ despliegues/día sin interrupción.

### Qué habilitó

La infraestructura declarativa es la base para despliegues progresivos — canary y blue-green vía Argo Rollouts con chequeos automáticos de métricas antes de mover tráfico — y para extender el HCL a topologías multi-región / multicloud para recuperación ante desastres entre proveedores.
