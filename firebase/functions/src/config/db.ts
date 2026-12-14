import { getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

const isStaging =
  process.env.GCLOUD_PROJECT === "datacollectionportal-staging" ||
  process.env.FIREBASE_CONFIG?.includes("datacollectionportal-staging");

export const DATABASE_ID =
  process.env.FIRESTORE_DATABASE_ID ||
  (isStaging ? "(default)" : "datacollectionportal");

if (getApps().length === 0) {
  initializeApp();
}

export const db =
  DATABASE_ID === "(default)" ? getFirestore() : getFirestore(DATABASE_ID);
