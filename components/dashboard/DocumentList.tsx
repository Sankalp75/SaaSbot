"use client";

import { formatBytes } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";

export interface Doc {
  id: string;
  file_name: string;
  file_size: number;
  status: "pending" | "processing" | "ready" | "error";
  chunk_count: number | null;
  error_message: string | null;
  uploaded_at: string;
}

const badgeVariant = {
  pending: "warning",
  processing: "default",
  ready: "success",
  error: "error",
} as const;

export function DocumentList({
  docs,
  onDelete,
}: {
  docs: Doc[];
  onDelete: (id: string) => void;
}) {
  if (docs.length === 0) {
    return <p className="px-5 py-8 text-center text-sm text-muted">No documents yet.</p>;
  }

  return (
    <table className="w-full text-sm">
      <thead>
        <tr className="border-b border-border text-left text-xs uppercase text-muted">
          <th className="px-5 py-3 font-medium">Name</th>
          <th className="px-5 py-3 font-medium">Size</th>
          <th className="px-5 py-3 font-medium">Status</th>
          <th className="px-5 py-3 font-medium">Chunks</th>
          <th className="px-5 py-3 font-medium">Uploaded</th>
          <th className="px-5 py-3" />
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {docs.map((doc) => (
          <tr key={doc.id} className="hover:bg-background/50">
            <td className="max-w-64 truncate px-5 py-3 font-medium" title={doc.file_name}>
              {doc.file_name}
            </td>
            <td className="px-5 py-3 text-muted">{formatBytes(doc.file_size)}</td>
            <td className="px-5 py-3">
              <Badge variant={badgeVariant[doc.status]}>{doc.status}</Badge>
              {doc.error_message && (
                <p className="mt-1 max-w-48 truncate text-xs text-red-400" title={doc.error_message}>
                  {doc.error_message}
                </p>
              )}
            </td>
            <td className="px-5 py-3">{doc.chunk_count ?? "—"}</td>
            <td className="px-5 py-3 text-muted">
              {new Date(doc.uploaded_at).toLocaleDateString()}
            </td>
            <td className="px-5 py-3 text-right">
              <button
                onClick={() => onDelete(doc.id)}
                className="text-red-400 hover:text-red-300"
              >
                Delete
              </button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
