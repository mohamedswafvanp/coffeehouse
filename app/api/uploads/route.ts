import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { put } from "@vercel/blob";
import { NextResponse } from "next/server";
import { withAuth } from "@/lib/api";

export const runtime = "nodejs";

const allowed = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
  ["application/pdf", "pdf"],
]);

export const POST = withAuth(["ADMIN"], async (request) => {
  const formData = await request.formData();
  const file = formData.get("receipt");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No receipt file supplied" }, { status: 400 });
  }
  const extension = allowed.get(file.type);
  if (!extension) {
    return NextResponse.json({ error: "Use a JPG, PNG, WEBP or PDF file" }, { status: 400 });
  }
  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Receipt must be 4 MB or smaller" }, { status: 400 });
  }

  const filename = `receipts/${randomUUID()}.${extension}`;
  const bytes = Buffer.from(await file.arrayBuffer());

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await put(filename, bytes, {
      access: "public",
      contentType: file.type,
      addRandomSuffix: false,
    });
    return NextResponse.json({ receiptPath: blob.url });
  }

  if (process.env.VERCEL) {
    return NextResponse.json(
      { error: "Receipt storage is not configured (BLOB_READ_WRITE_TOKEN is missing)" },
      { status: 500 },
    );
  }

  const directory = path.join(process.cwd(), "public", "receipts");
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, path.basename(filename)), bytes);
  return NextResponse.json({ receiptPath: `/${filename}` });
});
