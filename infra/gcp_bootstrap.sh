#!/usr/bin/env bash
set -euo pipefail

if [ -z "${GOOGLE_CLOUD_PROJECT:-}" ]; then
  echo "Set GOOGLE_CLOUD_PROJECT env var." >&2
  exit 1
fi

APP_NAME="evidencepack"
REGION="${REGION:-us-central1}"
SQL_INSTANCE="${APP_NAME}-sql"
DB_NAME="evidencepack"
DB_USER="appuser"
DB_PASS="$(openssl rand -hex 16)"
BUCKET="${APP_NAME}-${GOOGLE_CLOUD_PROJECT}"

echo "Enabling APIs..."
gcloud services enable run.googleapis.com sqladmin.googleapis.com secretmanager.googleapis.com storage.googleapis.com artifactregistry.googleapis.com --project "$GOOGLE_CLOUD_PROJECT"

echo "Creating service account..."
gcloud iam service-accounts create "${APP_NAME}-sa" --display-name "${APP_NAME} service account" --project "$GOOGLE_CLOUD_PROJECT" || true || true || true
SA_EMAIL="${APP_NAME}-sa@${GOOGLE_CLOUD_PROJECT}.iam.gserviceaccount.com"

echo "Creating Cloud SQL Postgres instance..."
gcloud sql instances create "$SQL_INSTANCE" --database-version=POSTGRES_16 --tier=db-custom-1-3840 --region="$REGION" --project "$GOOGLE_CLOUD_PROJECT" --storage-auto-increase --storage-size=10GB || true
gcloud sql databases create "$DB_NAME" --instance="$SQL_INSTANCE" --project "$GOOGLE_CLOUD_PROJECT" || true
gcloud sql users create "$DB_USER" --instance="$SQL_INSTANCE" --password="$DB_PASS" --project "$GOOGLE_CLOUD_PROJECT" || true

CONN_NAME="$(gcloud sql instances describe "$SQL_INSTANCE" --format='value(connectionName)' --project "$GOOGLE_CLOUD_PROJECT")"
DATABASE_URL="postgresql://${DB_USER}:${DB_PASS}@/${DB_NAME}?host=/cloudsql/${CONN_NAME}"

echo "Creating storage bucket..."
gcloud storage buckets create "gs://${BUCKET}" --project "$GOOGLE_CLOUD_PROJECT" --location="$REGION" || true

echo "Granting service account roles..."
gcloud projects add-iam-policy-binding "$GOOGLE_CLOUD_PROJECT" --member="serviceAccount:${SA_EMAIL}" --role="roles/cloudsql.client"
gcloud projects add-iam-policy-binding "$GOOGLE_CLOUD_PROJECT" --member="serviceAccount:${SA_EMAIL}" --role="roles/storage.admin"
gcloud projects add-iam-policy-binding "$GOOGLE_CLOUD_PROJECT" --member="serviceAccount:${SA_EMAIL}" --role="roles/secretmanager.secretAccessor"

echo "Storing secrets..."
echo -n "$DATABASE_URL" | gcloud secrets create DATABASE_URL --data-file=- --project "$GOOGLE_CLOUD_PROJECT" || gcloud secrets versions add DATABASE_URL --data-file=<(echo -n "$DATABASE_URL") --project "$GOOGLE_CLOUD_PROJECT"
NEXTAUTH_SECRET="$(openssl rand -hex 32)"
echo -n "$NEXTAUTH_SECRET" | gcloud secrets create NEXTAUTH_SECRET --data-file=- --project "$GOOGLE_CLOUD_PROJECT" || gcloud secrets versions add NEXTAUTH_SECRET --data-file=<(echo -n "$NEXTAUTH_SECRET") --project "$GOOGLE_CLOUD_PROJECT"

echo "Deploying to Cloud Run..."
gcloud run deploy "$APP_NAME" \
  --source . \
  --region "$REGION" \
  --project "$GOOGLE_CLOUD_PROJECT" \
  --service-account "$SA_EMAIL" \
  --set-secrets DATABASE_URL=DATABASE_URL:latest,NEXTAUTH_SECRET=NEXTAUTH_SECRET:latest \
  --set-env-vars NEXTAUTH_URL="",GCS_BUCKET="$BUCKET",GOOGLE_CLOUD_PROJECT="$GOOGLE_CLOUD_PROJECT" \
  --add-cloudsql-instances "$CONN_NAME" \
  --allow-unauthenticated

echo "Done. Update NEXTAUTH_URL with deployed URL."

