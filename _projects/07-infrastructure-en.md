---
layout: project
title: "GitOps Cloud Infrastructure"
short_title: "Cloud & GitOps"
image: "/assets/img/diagrams/infrastructure.png"
status: "IMMUTABLE"
metric1_label: "Uptime"
metric1_val: "99.99% (Multi-AZ)"
metric2_label: "Automation"
metric2_val: "Terraform / Kubernetes"
align: left
lang: en
order: 11
category: data
---
The entire infrastructure declared as code (Terraform) and reconciled by a pull-based GitOps loop (ArgoCD), so production is never changed by hand. Deploys dropped from a 30-minute manual ritual to under 4 minutes, the cluster can be rebuilt from scratch in under 12 minutes, and uptime holds at 99.99% across multiple availability zones.
<!--more-->

### Context

Provisioning was a manual ritual: engineers clicked VPCs and databases into existence in the console and managed SSH keys on their laptops. The result was configuration drift, untraceable security gaps, and "Deployment Friday" dread — releases needed hands-on server work, and recovery after a failure was slow because nobody had an authoritative definition of what production was supposed to look like.

### Approach

Two Git repos, two loops. Terraform provisions the cloud (network, database, cluster); a GitOps controller running inside the cluster continuously reconciles application manifests against the live state.

**Provisioning:** a push to the infrastructure repo runs `terraform apply` in CI.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Git Repository\n(Infrastructure)" as Git
node "Terraform CLI\n(CI/CD Pipeline)" as TF
cloud "Cloud Provider\n(AWS / GCP)" as Cloud

Git --> TF : terraform apply
TF --> Cloud : Provision VPC, RDS, EKS
@enduml
```

**Reconciliation:** ArgoCD pulls desired state from the manifests repo and converges the cluster to it, continuously.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam defaultFontName "Inter"

node "Git Repository\n(App Manifests)" as Repo
node "ArgoCD / Flux\n(GitOps Controller)" as GitOps
node "Kubernetes Cluster" as K8s

Repo <-- GitOps : Pulls desired state
GitOps --> K8s : Applies running state
GitOps --> GitOps : Continuous reconciliation
@enduml
```

**End-to-end:** merge → CI builds and pushes the image → the controller detects the manifest change and rolls it out with zero downtime.

```plantuml
@startuml
skinparam backgroundColor transparent
skinparam componentStyle rectangle

package "Zero-Downtime Cloud Ecosystem" {
  [Developer / Architect] --> [GitHub Pull Request]

  package "GitHub Actions (CI)" {
    [GitHub Pull Request] --> [Run Unit Tests]
    [Run Unit Tests] --> [Build Docker Image]
    [Build Docker Image] --> [Push to Registry]
  }

  package "Kubernetes Data Plane" {
    [GitOps Controller] ..> [GitHub Pull Request] : Detect manifest update
    [GitOps Controller] --> [K8s Deployment] : Sync state
    [K8s Deployment] ..> [Push to Registry] : Pull new image
    [K8s Deployment] --> [Pod Replicas] : Rolling update
  }
}
@enduml
```

### Implementation

The load-bearing pieces of the Terraform config are the remote backend with state locking — so two concurrent CI runs can't corrupt state — and the auto-scaling managed node group. Secrets come from AWS Secrets Manager, never the HCL:

```hcl
terraform {
  required_version = ">= 1.5.0"
  backend "s3" {
    bucket         = "enterprise-gitops-tfstate"
    key            = "production/infrastructure.tfstate"
    region         = "us-east-1"
    dynamodb_table = "terraform-state-locks"  # distributed state locking
    encrypt        = true
  }
}

module "eks" {
  source  = "terraform-aws-modules/eks/aws"
  version = "~> 19.0"

  cluster_name    = "production-core-cluster"
  cluster_version = "1.27"

  cluster_endpoint_public_access  = false  # private endpoint only
  cluster_endpoint_private_access = true

  vpc_id     = module.vpc.vpc_id           # multi-AZ VPC (3 zones)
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

### Trade-offs

- **ArgoCD pull-based over Jenkins push pipelines.** Running the reconciliation loop inside the cluster means external CI never holds cluster admin credentials (`kubeconfig`) — a much smaller attack surface.
- **Multi-AZ over single-AZ.** Higher NAT and DB-replication cost, but the system absorbs a full zone outage without going down.
- **Remote S3 state + DynamoDB locks over local state.** Concurrent pull requests can't run overlapping applies that corrupt the state file.

### Results

- **99.99% availability** across multi-AZ node groups.
- **Full-cluster rebuild in under 12 minutes** (disaster-recovery RTO) from the code alone.
- **Deploy time 30 min → under 4 min** (~87% faster), enabling 45+ deploys/day with no interruption.

### What it enabled

Declarative infra is the base for progressive delivery — canary and blue-green rollouts via Argo Rollouts with automated metric checks before traffic shifts — and for extending the HCL into multi-region / multi-cloud topologies for cross-provider disaster recovery.
