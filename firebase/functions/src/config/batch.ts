import type {
  DocumentReference,
  SetOptions,
  WriteBatch,
} from "firebase-admin/firestore";
import { db } from "./db";

const FIRESTORE_BATCH_LIMIT = 450;

export type BatchOp =
  | { type: "delete"; ref: DocumentReference }
  | {
      type: "set";
      ref: DocumentReference;
      data: Record<string, unknown>;
      options?: SetOptions;
    }
  | {
      type: "update";
      ref: DocumentReference;
      data: Record<string, unknown>;
    };

/**
 * Commits an arbitrary number of Firestore write operations across chunked
 * batches of <= 450 operations to stay safely below Firestore's 500-op limit.
 */
export async function commitChunkedBatch(ops: BatchOp[]): Promise<void> {
  if (ops.length === 0) {
    return;
  }

  for (let i = 0; i < ops.length; i += FIRESTORE_BATCH_LIMIT) {
    const chunk = ops.slice(i, i + FIRESTORE_BATCH_LIMIT);
    const batch: WriteBatch = db.batch();

    for (const op of chunk) {
      if (op.type === "delete") {
        batch.delete(op.ref);
      } else if (op.type === "set") {
        if (op.options) {
          batch.set(op.ref, op.data, op.options);
        } else {
          batch.set(op.ref, op.data);
        }
      } else {
        batch.update(op.ref, op.data);
      }
    }

    await batch.commit();
  }
}
