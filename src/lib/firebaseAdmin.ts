import { getApps, initializeApp, cert } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

type ServiceAccount = {
  project_id?: string;
  client_email?: string;
  private_key?: string;
};

function loadServiceAccount(): { projectId: string; clientEmail: string; privateKey: string } {
  const raw = process.env.FIREBASE_ADMIN_JSON;
  if (!raw) {
    throw new Error("FIREBASE_ADMIN_JSON is missing. Provide the full service account JSON via Secret Manager.");
  }

  let parsed: ServiceAccount;
  try {
    parsed = JSON.parse(raw) as ServiceAccount;
  } catch (err) {
    throw new Error(`FIREBASE_ADMIN_JSON is not valid JSON: ${(err as Error).message}`);
  }

  const projectId = process.env.FIREBASE_PROJECT_ID || parsed.project_id;
  const clientEmail = parsed.client_email;
  const privateKey = parsed.private_key?.replace(/\\n/g, "\n");

  if (!projectId) throw new Error("Firebase Admin: projectId missing (set FIREBASE_PROJECT_ID or ensure project_id in the JSON).");
  if (!clientEmail) throw new Error("Firebase Admin: client_email missing in FIREBASE_ADMIN_JSON.");
  if (!privateKey || !privateKey.includes("BEGIN PRIVATE KEY")) {
    throw new Error("Firebase Admin: private_key missing or malformed in FIREBASE_ADMIN_JSON.");
  }

  return { projectId, clientEmail, privateKey };
}

let appAuth: ReturnType<typeof getAuth> | null = null;

export function getFirebaseAdminAuth() {
  if (appAuth) return appAuth;

  const { projectId, clientEmail, privateKey } = loadServiceAccount();

  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          credential: cert({
            projectId,
            clientEmail,
            privateKey,
          }),
          projectId,
        });

  appAuth = getAuth(app);
  return appAuth;
}

