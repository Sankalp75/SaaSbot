"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { UploadCloud } from "lucide-react";
import { Card } from "@/components/ui/card";
import { DocumentList, type Doc } from "@/components/dashboard/DocumentList";

export default function DocumentsPage() {
  const { clientId } = useParams<{ clientId: string }>();
  const [docs, setDocs] = useState<Doc[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDocs = useCallback(async () => {
    const res = await fetch(`/api/documents?clientId=${clientId}`);
    if (res.ok) setDocs(await res.json());
  }, [clientId]);

  useEffect(() => {
    const ac = new AbortController();
    fetch(`/api/documents?clientId=${clientId}`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        if (!ac.signal.aborted) setDocs(data);
      });
    return () => ac.abort();
  }, [clientId]);

  // Poll every 3s while anything is pending/processing.
  useEffect(() => {
    const busy = docs.some((d) => d.status === "pending" || d.status === "processing");
    if (!busy) return;
    const timer = setInterval(fetchDocs, 3000);
    return () => clearInterval(timer);
  }, [docs, fetchDocs]);

  async function upload(files: File[]) {
    if (files.length === 0) return;
    setUploading(true);
    setError(null);

    for (const file of files) {
      const form = new FormData();
      form.append("file", file);
      form.append("clientId", clientId);

      const res = await fetch("/api/ingest", { method: "POST", body: form });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(`${file.name}: ${data.error ?? "Upload failed"}`);
      }
    }
    await fetchDocs();
    setUploading(false);
  }

  async function deleteDoc(id: string) {
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) setDocs((d) => d.filter((doc) => doc.id !== id));
  }

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: upload,
    accept: {
      "application/pdf": [".pdf"],
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
      "text/plain": [".txt"],
      "text/markdown": [".md"],
    },
    maxSize: 10 * 1024 * 1024,
    multiple: true,
  });

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 text-2xl font-semibold">Documents</h1>

      <div
        {...getRootProps()}
        className={`mb-6 flex cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed p-10 text-center transition-colors ${
          isDragActive ? "border-primary bg-primary/5" : "border-border hover:border-muted"
        }`}
      >
        <input {...getInputProps()} />
        <UploadCloud className="h-8 w-8 text-muted" />
        <p className="text-sm font-medium">
          {uploading ? "Processing…" : "Drag & drop files here, or click to browse"}
        </p>
        <p className="text-xs text-muted">PDF, DOCX, TXT, MD — max 10MB each</p>
      </div>
      {error && <p className="mb-4 text-sm text-red-400">{error}</p>}

      <Card>
        <DocumentList docs={docs} onDelete={deleteDoc} />
      </Card>
    </div>
  );
}
