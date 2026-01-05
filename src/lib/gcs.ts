import { Storage, GetSignedUrlConfig } from "@google-cloud/storage";

const gcsBucket = process.env.GCS_BUCKET;

let storageClient: Storage | null = null;

export function getStorage(): Storage | null {
  if (!gcsBucket) return null;
  if (!storageClient) {
    storageClient = new Storage({
      projectId: process.env.GOOGLE_CLOUD_PROJECT,
    });
  }
  return storageClient;
}

export function getBucketName() {
  return gcsBucket;
}

export async function uploadBufferToGCS(objectName: string, buffer: Buffer, contentType?: string) {
  const storage = getStorage();
  const bucketName = getBucketName();
  if (!storage || !bucketName) return null;

  const bucket = storage.bucket(bucketName);
  const file = bucket.file(objectName);
  await file.save(buffer, { resumable: false, contentType });
  return file;
}

export async function getSignedReadUrl(objectName: string, expiresInMinutes = 60) {
  const storage = getStorage();
  const bucketName = getBucketName();
  if (!storage || !bucketName) return null;
  const bucket = storage.bucket(bucketName);
  const file = bucket.file(objectName);
  const [url] = await file.getSignedUrl({
    action: "read",
    expires: Date.now() + expiresInMinutes * 60 * 1000,
  } satisfies GetSignedUrlConfig);
  return url;
}

export async function getSignedUploadUrl(objectName: string, contentType: string, expiresInMinutes = 15) {
  const storage = getStorage();
  const bucketName = getBucketName();
  if (!storage || !bucketName) return null;
  const bucket = storage.bucket(bucketName);
  const file = bucket.file(objectName);
  const [url] = await file.getSignedUrl({
    action: "write",
    expires: Date.now() + expiresInMinutes * 60 * 1000,
    contentType,
  } satisfies GetSignedUrlConfig);
  return url;
}

