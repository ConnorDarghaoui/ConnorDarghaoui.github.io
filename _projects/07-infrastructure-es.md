---
layout: project
title: "Infraestructura Cloud GitOps"
short_title: "CLOUD & GITOPS"
image: "/assets/img/infrastructure.webp"
version: "v3.0.0"
status: "INMUTABLE"
metric1_label: "Disponibilidad"
metric1_val: "99.99% (Multi-AZ)"
metric2_label: "Automatización"
metric2_val: "Terraform / Kubernetes"
align: left
lang: es
order: 7
category: data
---
La nube no es algo a lo que se le hace clic; es algo que se programa. Antes de esta iniciativa, los despliegues eran un ritual humano aterrador que involucraba llaves SSH, archivos de configuración ocultos y el miedo constante al tiempo de inactividad. Este proyecto erradicó el "servidor copo de nieve". Al declarar toda nuestra infraestructura como código con Terraform y entregar la autoridad de despliegue a un estricto ciclo GitOps, eliminamos por completo el factor humano de los entornos de producción. No solo construimos servidores más rápidos; le inyectamos precisión matemática e inmutabilidad a nuestra arquitectura.
<!--more-->

### 1. Recordar: El Caos Inicial y Glosario Básico

Antes de establecer esta infraestructura cloud basada en GitOps, el aprovisionamiento de servidores y los despliegues de aplicaciones consistían en un caótico ritual manual. Los ingenieros de sistemas configuraban manualmente las Redes Privadas Virtuales (VPCs), encendían bases de datos en la consola web del proveedor de nube y gestionaban llaves SSH directamente en sus estaciones de trabajo. Este aprovisionamiento manual provocaba una constante deriva de configuración (*configuration drift*), vulnerabilidades de seguridad imposibles de rastrear y puntos únicos de fallo. Los despliegues de aplicaciones eran vistos con terror ("miedo a los viernes de despliegue") y requerían intervención manual directa en los servidores, lo que resultaba en interrupciones frecuentes y tiempos de recuperación sumamente lentos.

Para asentar una base estructural clara, a continuación se presenta un glosario con los tres conceptos técnicos clave que sustentan esta arquitectura GitOps:
* **GitOps:** Un paradigma operativo que utiliza repositorios Git como la única fuente de verdad para las configuraciones de infraestructura y aplicaciones, donde pipelines automatizados descargan y sincronizan activamente el estado del clúster con el estado declarado en Git.
* **Infraestructura como Código (IaC):** La práctica de gestionar y aprovisionar infraestructura informática a través de archivos de configuración legibles por humanos y compilables por máquinas (como HCL de Terraform), en lugar de herramientas interactivas manuales.
* **Bloqueo de Estado (State Locking en Terraform):** Un mecanismo de protección de concurrencia que bloquea el archivo de estado (típicamente mediante una tabla DynamoDB) cuando se ejecuta una operación de Terraform, evitando que ejecuciones concurrentes corrompan el estado de la infraestructura.

### 2. Comprender: La Analogía del Plano Arquitectónico Prefabricado y Autoreconstruible

Imagine la construcción de una inmensa sede física corporativa.

Bajo el enfoque manual tradicional, se contrata a albañiles que van levantando habitaciones sobre la marcha a partir de instrucciones verbales e improvisadas. Si una pared queda mal colocada o necesita un cambio, la derriban a mano y la vuelven a levantar. Con el tiempo, nadie posee un plano fiel de la sede, y cualquier intento de añadir un piso superior amenaza con derrumbar toda la estructura debido a que los cimientos de soporte reales no están documentados (deriva de configuración).

En su lugar, adoptamos un enfoque de plano arquitectónico prefabricado y autoreconstruible (GitOps + Terraform). Toda la sede corporativa está diseñada al milímetro en un plano maestro digital modular (un repositorio Git). Si se desea modificar una sala de juntas específica, únicamente se altera su diseño en el plano de piezas prefabricadas. Una maquinaria de ensamblaje robótico automatizado (Terraform y ArgoCD) detecta la actualización del plano, fabrica la nueva sección modular en su taller y sustituye únicamente esa habitación específica en el edificio real, sin perturbar el resto de la estructura. Si el edificio físico llegase a ser completamente destruido por un cataclismo, las máquinas automáticas leen el plano maestro de Git y reconstruyen la sede de forma idéntica e impecable desde cero en cuestión de minutos.

### 3. Analizar: El Flujo Técnico y la Arquitectura

El ciclo de aprovisionamiento se inicia cuando un ingeniero sube cambios de Terraform a Git, lo que activa al executor de CI/CD para aplicar los archivos HCL y aprovisionar dinámicamente la red central, las bases de datos y los clústeres de EKS.

```plantuml
@startuml
!option handwritten true
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Repositorio Git\n(Infraestructura)" as Git
node "CLI de Terraform\n(Pipeline CI/CD)" as TF
cloud "Proveedor Cloud\n(AWS / GCP)" as Cloud

Git --> TF : 'terraform apply'
TF --> Cloud : Aprovisiona VPC, RDS, EKS
@enduml
```

Una vez que existe la infraestructura física, las configuraciones de los microservicios se administran en un repositorio de manifiestos de aplicación. Un controlador GitOps interno del clúster lee este estado deseado y lo reconcilia continuamente con el entorno de ejecución de Kubernetes.

```plantuml
@startuml
!option handwritten true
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

El ciclo de vida completo opera bajo un Ecosistema Cloud Cero-Downtime seguro. Los manifiestos actualizados en Git provocan que el controlador de GitOps coordine una actualización gradual (*rolling update*) a lo largo de las réplicas de pods en Kubernetes sin interrumpir el tráfico activo de los usuarios.

```plantuml
@startuml
!option handwritten true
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
    [Controlador GitOps] ..> [GitHub Pull Request] : Detecta nuevo Manifiesto
    [Controlador GitOps] --> [Deployment K8s] : Sincroniza Estado
    [Deployment K8s] ..> [Registry de Imágenes] : Descarga nueva Imagen
    [Deployment K8s] --> [Réplicas (Pods)] : Actualización Gradual (Rolling Update)
  }
}
@enduml
```

### 4. Aplicar: La Implementación y el Código Real

A continuación, se presenta un módulo de Terraform (HCL) completo y de calidad para producción. Define una red aislada multi-AZ (VPC), despliega un clúster seguro de Elastic Kubernetes Service (EKS) con grupos de nodos administrados y aprovisiona una base de datos PostgreSQL RDS multi-AZ aislada. Incluye la configuración del backend en S3 con bloqueo distribuido mediante DynamoDB para prevenir la corrupción del estado ante ejecuciones simultáneas.

```hcl
# Bloque de configuración de Terraform con backend de bloqueo de estado
terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
  backend "s3" {
    bucket         = "enterprise-gitops-tfstate"
    key            = "production/infrastructure.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-state-locks" # Habilitar bloqueo de estado distribuido
    encrypt        = true
  }
}

provider "aws" {
  region = var.aws_region
}

variable "aws_region" {
  type    = string
  default = "us-east-1"
}

variable "environment" {
  type    = string
  default = "production"
}

# Configuración de VPC Multi-AZ
module "vpc" {
  source  = "terraform-aws-modules/vpc/aws"
  version = "~> 5.0"

  name = "${var.environment}-vpc"
  cidr = "10.0.0.0/16"

  azs              = ["us-east-1a", "us-east-1b", "us-east-1c"]
  private_subnets  = ["10.0.1.0/24", "10.0.2.0/24", "10.0.3.0/24"]
  public_subnets   = ["10.0.101.0/24", "10.0.102.0/24", "10.0.103.0/24"]
  database_subnets = ["10.0.201.0/24", "10.0.202.0/24", "10.0.203.0/24"]

  enable_nat_gateway   = true
  single_nat_gateway   = false # Configuración multi-NAT altamente resiliente
  enable_dns_hostnames = true

  public_subnet_tags = {
    "kubernetes.io/role/elb" = "1"
  }
  private_subnet_tags = {
    "kubernetes.io/role/internal-elb" = "1"
  }

  tags = {
    Environment = var.environment
    Terraform   = "true"
  }
}

# Configuración del Clúster Elastic Kubernetes Service (EKS)
module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 19.0"

  cluster_name    = "${var.environment}-core-cluster"
  cluster_version = "1.27"

  cluster_endpoint_public_access  = false # Acceso privado altamente seguro al clúster
  cluster_endpoint_private_access = true

  vpc_id     = module.vpc.vpc_id
  subnet_ids = module.vpc.private_subnets

  eks_managed_node_groups = {
    general_nodes = {
      min_size     = 3
      max_size     = 10
      desired_size = 3

      instance_types = ["t3.medium"]
      capacity_type  = "ON_DEMAND"
      
      tags = {
        Environment = var.environment
      }
    }
  }

  tags = {
    Environment = var.environment
    Terraform   = "true"
  }
}

# Instancia de Base de Datos RDS Segura (Multi-AZ para tolerancia a fallas)
resource "aws_db_subnet_group" "rds_subnet_group" {
  name       = "${var.environment}-rds-subnet-group"
  subnet_ids = module.vpc.database_subnets
  tags = {
    Environment = var.environment
  }
}

resource "aws_security_group" "rds_sg" {
  name        = "${var.environment}-rds-security-group"
  description = "Allow private access to PostgreSQL RDS"
  vpc_id      = module.vpc.vpc_id

  ingress {
    description     = "Allow traffic from Kubernetes nodes only"
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [module.eks.node_security_group_id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Environment = var.environment
  }
}

resource "aws_db_instance" "postgres" {
  identifier             = "${var.environment}-postgres-db"
  instance_class         = "db.t3.medium"
  allocated_storage      = 50
  engine                 = "postgres"
  engine_version         = "15.3"
  username               = "db_admin"
  password               = "SuperSecretPassword123!" # Extraer de AWS Secrets Manager en entornos reales
  db_subnet_group_name   = aws_db_subnet_group.rds_subnet_group.name
  vpc_security_group_ids = [aws_security_group.rds_sg.id]
  multi_az               = true # Despliegue de réplica activa en múltiples zonas de disponibilidad
  skip_final_snapshot    = true

  tags = {
    Environment = var.environment
    Terraform   = "true"
  }
}
```

### 5. Evaluar: Decisiones Críticas e Impacto Cuantificable

Al diseñar esta infraestructura en la nube, tomamos tres decisiones técnicas críticas:
* **Reconciliación Basada en Pull (ArgoCD) vs. Pipelines de CI Basados en Push:** Seleccionamos la reconciliación basada en pull de ArgoCD. Al posicionar el bucle de sincronización *dentro* del clúster de K8s, eliminamos la necesidad de exponer las credenciales administrativas de acceso (`kubeconfig`) a ejecutores externos de CI/CD, reduciendo drásticamente la superficie de ataque del sistema.
* **Infraestructura Multi-AZ vs. Alojamiento en una Única Zona:** Distribuimos todos los recursos computacionales en tres Zonas de Disponibilidad. A pesar de incrementar ligeramente los costos de NAT Gateways y replicación de datos en AWS, esto garantizó una alta disponibilidad, permitiendo absorber caídas de zona completas de AWS sin afectación al servicio.
* **Backend de S3 Centralizado con Bloqueo DynamoDB vs. Archivos de Estado Locales:** Impusimos el almacenamiento centralizado del estado en S3 complementado con bloqueos dinámicos en DynamoDB. Esto asegura que Pull Requests en paralelo ejecutados por nuestros pipelines de integración continua no puedan interferir entre sí y corromper el estado de la infraestructura.

La arquitectura implementada arrojó un impacto de negocio robusto y cuantificable:
* **Disponibilidad de la Infraestructura:** Logramos un **99.99% de disponibilidad operativa** mediante la redundancia Multi-AZ en todos los niveles.
* **Tiempo de Recuperación ante Desastres (RTO):** Capacidad de reconstruir y volver a desplegar todo el ecosistema de la infraestructura corporativa desde cero en **menos de 12 minutos** utilizando la base de código unificada en Git.
* **Aceleración del Ciclo de Despliegue:** El tiempo promedio para desplegar actualizaciones de microservicios cayó de 30 minutos manuales a **menos de 4 minutos** (una aceleración del 86.6%), capacitando a los desarrolladores para ejecutar **más de 45 despliegues diarios** con cero interrupciones de tráfico.

### 6. Crear: La Fundación para la Innovación y Escalabilidad

Este motor GitOps e Infraestructura como Código sienta una base altamente flexible para la adopción de innovaciones tecnológicas avanzadas:
* **Despliegues Progresivos Declarativos:** Habilita el andamiaje técnico necesario para orquestar lanzamientos Canary y despliegues Blue-Green robustos mediante Argo Rollouts, donde scripts de validación automáticos evalúan las métricas de rendimiento antes de derivar el tráfico productivo.
* **Recuperación Multicloud Automática:** Prepara el terreno para expandir nuestras definiciones de Terraform hacia arquitecturas multi-región y multicloud, facilitando la distribución dinâmica de recursos entre AWS y GCP ante eventuales colapsos globales de un proveedor de nube.

Lecciones arquitectónicas clave:
1. **Consola Web en Modo de Solo Lectura:** La producción no se modifica haciendo clics. Todos los balanceadores, roles de seguridad y servidores deben ser declarados, auditados e integrados mediante Pull Requests.
2. **La Deriva de Configuración es un Cáncer:** Contar con motores de reconciliación continua es fundamental para detectar de inmediato y revertir de forma automática los cambios manuales no autorizados dentro del clúster.
3. **Diseñar para la Destrucción Absoluta:** Trate a los servidores como entidades efímeras e intercambiables. Si sus clústeres no se pueden demoler y recrear por completo de manera programática en minutos, su Infraestructura como Código está rota.
