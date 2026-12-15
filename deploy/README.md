# Deploying Ledgerline — ECR + Rancher flow

Rancher manages standard Kubernetes YAML; nothing here is Rancher-specific, so the same manifests work with kubectl, ArgoCD or any GitOps tool.

## 1. Build and push images to Amazon ECR

```bash
export AWS_ACCOUNT_ID=...
export AWS_REGION=us-east-1
export ECR_API=ledgerline-api
export ECR_WEB=ledgerline-web

bash deploy/ecr-push.sh          # builds both images, tags :sha and :latest, pushes to ECR
```

The script uses the AWS CLI credential chain (SSO, SSO session, or instance role) — never embedded keys.

## 2. Rancher deployment

1. Import the target cluster in Rancher; create the `ledgerline` namespace.
2. Apply `deploy/k8s/ledgerline.yaml` (or paste into Rancher's YAML editor).
3. Create secrets first (`ledgerline-api-secrets`): `DATABASE_URL`, `JWT_SECRET`, `S3_BUCKET`, `QUEUE_URL`, `QUEUE_ENABLED=true`. Manifests use `secretKeyRef` — no secret material is ever committed.
4. Workloads: `ledgerline-api` (2 replicas, HPA to 6 on 70% CPU) and `ledgerline-web` (2 replicas, nginx static).
5. Health: `/healthz` powers `livenessProbe` and `readinessProbe`.

## 3. IAM least privilege (per task role)

| Task | Permissions |
| --- | --- |
| `ledgerline-api` (producer) | `sqs:SendMessage` on the invoice-pdf queue; `s3:GetObject`/`s3:PutObject` on `ledgerline-invoices/*` |
| `ledgerline-api` (consumer side, same process) | `sqs:ReceiveMessage`, `sqs:DeleteMessage`, `sqs:ChangeMessageVisibility`; `s3:PutObject` + presigning scope on the invoices bucket |

Attach via IRSA (EKS) or Rancher cloud credentials — no long-lived keys in pods.

## 4. Release flow

- CI (`.github/workflows/ci.yml`) runs api + design-system + ember jobs on every push.
- Images are tagged with the commit SHA; deployments pin the SHA for one-tag rollbacks.
- Migrations: the API container runs `prisma migrate deploy` before serving (see `docker/Dockerfile.api`); for zero-downtime rollouts run migrations as a pre-deploy job instead.
