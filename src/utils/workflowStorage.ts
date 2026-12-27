import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { storage } from "../firebase";
import { WorkflowAttachment } from "../types";

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_REGEX =
  /^(image\/.*|application\/pdf|text\/csv|application\/vnd\.ms-excel|application\/vnd\.openxmlformats-officedocument\..*)$/;

export async function uploadWorkflowAttachment(
  userId: string,
  file: File,
): Promise<WorkflowAttachment> {
  if (file.size >= MAX_BYTES) {
    throw new Error(
      "File exceeds the 10 MB limit. | حجم الملف يتجاوز الحد الأقصى 10 ميجابايت.",
    );
  }
  const contentType = file.type || "application/octet-stream";
  if (!ALLOWED_MIME_REGEX.test(contentType)) {
    throw new Error("Unsupported file type. Allowed: images, PDF, Excel, CSV.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 120);
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const storageRef = ref(
    storage,
    `workflow-attachments/${userId}/${id}_${safeName}`,
  );
  await uploadBytes(storageRef, file, { contentType });
  const url = await getDownloadURL(storageRef);

  return {
    id,
    name: file.name.slice(0, 180),
    url,
    contentType,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  };
}
