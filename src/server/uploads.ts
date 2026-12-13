let bucket: R2Bucket | undefined;

export function initUploads(r2?: R2Bucket) {
  bucket = r2;
}

export async function putLogo(
  orgId: string,
  kind: "seller" | "client" | "brand",
  file: File,
): Promise<string> {
  if (!bucket) throw new Error("Object storage (UPLOADS) is not configured");
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "") || "png";
  const key = `${orgId}/${kind}-${crypto.randomUUID()}.${ext}`;
  const bytes = await file.arrayBuffer();
  await bucket.put(key, bytes, {
    httpMetadata: { contentType: file.type || "image/png" },
  });
  return key;
}

export async function getLogo(key: string): Promise<R2ObjectBody | null> {
  if (!bucket) return null;
  return bucket.get(key);
}

export function logoUrlForKey(key: string | null | undefined): string | null {
  if (!key) return null;
  return `/api/uploads/${encodeURIComponent(key)}`;
}

/**
 * Convert an R2-stored logo into a self-contained data URL for headless PDF
 * rendering and cross-app HTML renders (where relative /api/uploads/* URLs
 * would not be reachable without browser session cookies).
 */
export async function logoDataUrl(key: string | null | undefined): Promise<string | null> {
  if (!key || !bucket) return null;
  const obj = await bucket.get(key);
  if (!obj) return null;
  const bytes = new Uint8Array(await obj.arrayBuffer());
  // Guard against unexpectedly huge images in data URIs (2 MB cap)
  if (bytes.byteLength > 2 * 1024 * 1024) return null;
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  const mime = obj.httpMetadata?.contentType || "image/png";
  return `data:${mime};base64,${btoa(binary)}`;
}
