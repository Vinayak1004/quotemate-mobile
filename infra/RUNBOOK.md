# Runbook

Operational reference for QuoteMate production.

## Topology

```
       Cloudflare ──► Route 53
             │
   ┌─────────┴──────────┐
   ▼                    ▼
ALB (api)            ALB (web)
   │                    │
   ▼                    ▼
ECS Fargate          ECS Fargate
  api task            web task        ◄─── pdf-worker (internal)
   │
   ├──► RDS Postgres 16 (Multi-AZ in prod)
   ├──► ElastiCache Redis 7 (transit + at-rest enc.)
   ├──► S3 (files, PDFs)
   └──► SES (transactional email)
```

## Bootstrap a new environment

```bash
cd infra/terraform
terraform init
terraform workspace new staging   # or prod
terraform apply -var env=staging
```

Outputs to copy into GitHub repo secrets:

| Output | Secret name |
|---|---|
| `ecr_api_url` (host only) | `ECR_REGISTRY` |
| (IAM role with ECR push + ECS update permissions) | `AWS_DEPLOY_ROLE_ARN` |

Push the initial SSM parameters under `/quotemate/<env>/`:

```bash
aws ssm put-parameter --name /quotemate/staging/JWT_ACCESS_SECRET \
  --value "$(openssl rand -base64 48)" --type SecureString
# … repeat for every variable in .env.production.example
```

## Deploys

`main` → staging automatically via GitHub Actions (`deploy.yml`).
`prod` → manual `workflow_dispatch` with `environment: prod`.

Each deploy:

1. Builds + pushes 3 images to ECR with the short SHA + `latest`.
2. Runs `prisma migrate deploy` as a one-off ECS task.
3. `update-service --force-new-deployment` on api/web/pdf-worker.
4. Waits for all three services to reach `services-stable`.

## Rollback

```bash
# Find the previous task definition revision
aws ecs describe-services --cluster quotemate-prod-cluster \
  --services quotemate-prod-api \
  --query 'services[0].deployments[*].taskDefinition'

# Pin to the previous revision
aws ecs update-service --cluster quotemate-prod-cluster \
  --service quotemate-prod-api \
  --task-definition quotemate-prod-api:<previous-revision>
```

Stripe webhook secret rotation has zero downtime: add the new secret to SSM,
force deploy, then revoke the old one in the Stripe dashboard.

## Incident playbook

| Symptom | First action |
|---|---|
| 5xx spike on `/v1/*` | CloudWatch → ECS service events; recent deploy? roll back. |
| Auth flapping | Check Redis health (refresh-token reuse detection panics if it can't read). |
| PDFs failing | `pdf-worker` task logs; OOM → bump memory in task definition. |
| AI 503 | OpenAI status; check rate limit headers in usage logs. |
| Billing webhook failing | Stripe dashboard → events → resend. Verify `STRIPE_WEBHOOK_SECRET` matches the endpoint. |
| Migrations blocked | `prisma migrate status`; advisory-lock left over → terminate the rogue session in RDS. |

## Backups & DR

- RDS automated backups: 14-day retention, point-in-time recovery enabled.
- S3 versioning: enabled on `files` bucket; lifecycle policy archives non-current versions after 30 days.
- Disaster recovery: full re-apply of `infra/terraform` + restore RDS snapshot + replay S3 bucket. Target RTO 4h, RPO 5min (PITR).

## Daily checks (automated, see Phase 10 reminders)

- Overdue invoice sweep — hourly cron in `RemindersScheduler`.
- Payment reminders — every 6h, rate-limited 1/day per invoice via `InvoiceEvent`.
- AiUsage aggregates — exposed at `/v1/ai/usage` per org.
