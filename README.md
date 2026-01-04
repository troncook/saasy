# EvidencePack — CMMC Export Pack MVP

Multi-tenant SaaS starter to generate CMMC export packs (scope, checklist, POA&M, ZIP export) for contractors and consultants. Stack: Next.js 14 (App Router), TypeScript, Tailwind + shadcn-style UI, Prisma + Postgres, NextAuth (credentials), Zod, Archiver, csv-stringify, optional GCS signed URLs.

## Quick start (local)

```bash
npm install
docker-compose up -d
npm run db:migrate
npm run db:seed
npm run dev
```

- App: http://localhost:3000  
- Seed user: `owner@example.com` / `Password123!`
- Local exports: streamed ZIP download when `GCS_BUCKET` is empty.

## Environment

See `.env.example`.

Required:
- `DATABASE_URL` (Postgres; Cloud SQL in prod)
- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL` (set to deployed Cloud Run URL in prod)
- `GCS_BUCKET` (optional; when set exports upload to GCS and return signed URL)
- `GOOGLE_CLOUD_PROJECT` (optional; used for GCS client)

For local GCS signed URLs, authenticate ADC: `gcloud auth application-default login`.

## Scripts

- `npm run dev` — start dev server
- `npm run build` / `npm start`
- `npm run lint`
- `npm run db:migrate` — prisma migrate dev
- `npm run db:seed` — load requirement library + sample org/user/projects
- `npm run db:reset` — reset database (destroys data)
- `npm run db:generate` — prisma client

## Features

- Multi-tenant: Org -> Users -> Clients -> Projects (assessments)
- Auth: credentials login/register, protected `/app` routes
- Projects: scope form, requirements checklist (CMMC L1 + sample L2), POA&M with 180-day countdown, optional evidence manifest
- Templates: clone project as template; create project from template
- Export: ZIP with `index.html`, `Scope.json`, `Requirements.csv`, `POAM.csv`, `SPRS_Submission_Worksheet.csv`
  - If `GCS_BUCKET` is set: upload ZIP to `exports/org_<orgId>/project_<projectId>/EvidencePack_<date>.zip` and return signed URL
  - Else: stream ZIP download
- Evidence (optional): signed PUT URL to GCS for uploads; manifest stored in DB and referenced in ZIP

## Data model (Prisma)

Org, User, Client, Project, Scope, Requirement, ProjectRequirement, PoamItem, EvidenceItem (+ enums Role, Framework, ProjectStatus, RequirementStatus, AssessorType).

Requirement library lives in `data/requirements/{cmmc_l1.json,cmmc_l2_sample.json}` and seeds via `npm run db:seed`.

## Deployment (Cloud Run + Cloud SQL + GCS)

1. Install gcloud CLI and authenticate.
2. Set `GOOGLE_CLOUD_PROJECT` and optionally `REGION` (default `us-central1`).
3. Run `infra/gcp_bootstrap.sh` (enables APIs, creates service account, Cloud SQL Postgres, bucket, secrets, and deploys Cloud Run from source).
4. After deploy, update Secret Manager/Cloud Run env `NEXTAUTH_URL` to the service URL.

Dockerfile is Cloud Run–ready (no custom web server). Cloud SQL connection added via `--add-cloudsql-instances`.

## Notes / guardrails

- Tenant isolation enforced on every query (orgId from session).
- When a requirement first becomes POA&M, `poamStartDate` is set; countdown is 180 days.
- Scoring: L1 = MET/total*100, L2 sample = MET/total*110.
- Evidence tab shows banner: “Upload sanitized evidence only.”
- If `GCS_BUCKET` not set, export still works via download; evidence uploads are disabled.

## Testing checklist

- Register org, login, create client and project, fill scope.
- Update requirement statuses (MET/NOT_MET/POAM), add POA&M items and observe countdown.
- Generate export (download locally, or signed URL when `GCS_BUCKET` set).
- Verify org isolation by inspecting queries that always include `orgId`.
