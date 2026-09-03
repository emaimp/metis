import { Check, FolderOpen, Loader2, X, AlertTriangle } from "lucide-react";
import type { BulkRenameItem } from "../../types/chat";

interface Props {
  items: BulkRenameItem[];
  dir: string;
  phase: "proposing" | "preview" | "applying" | "done";
  progress?: { current: number; total: number };
  onApplyAll?: () => void;
  onCancel?: () => void;
  applying?: boolean;
}

export default function BulkCategorizePreview({ items, dir, phase, progress, onApplyAll, onCancel, applying }: Props) {
  const proposedCount = items.filter((i) => i.status === "proposed").length;
  const unassignedCount = items.filter((i) => i.status === "unassigned").length;
  const failedCount = items.filter((i) => i.status === "failed").length;
  const movedCount = items.filter((i) => i.status === "moved").length;

  const canApply = phase === "preview" && (proposedCount > 0 || unassignedCount > 0) && !applying;
  const isProposing = phase === "proposing";
  const isApplying = phase === "applying" || applying;

  return (
    <div className="rounded-2xl border border-zinc-700 bg-zinc-900 overflow-hidden">
      {/* Header */}
      <div className="border-b border-zinc-800 bg-zinc-900 px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-white flex items-center gap-2">
              <FolderOpen className="h-4 w-4 text-zinc-400" />
              Bulk categorize — {items.length} files
              {isProposing && <Loader2 className="h-4 w-4 animate-spin text-zinc-400" />}
            </p>
            <p className="text-[11px] text-zinc-500 truncate" title={dir}>
              {dir}
            </p>
          </div>
          <span className="text-xs text-zinc-400 shrink-0">
            {proposedCount} proposed {unassignedCount > 0 && `• ${unassignedCount} uncategorized`} {failedCount > 0 && `• ${failedCount} failed`} {movedCount > 0 && `• ${movedCount} moved`}
          </span>
        </div>
        {progress && (
          <div className="mt-2">
            <div className="h-1.5 rounded-full bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-white transition-all"
                style={{ width: `${(progress.current / Math.max(1, progress.total)) * 100}%` }}
              />
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">
              {isProposing ? `Analyzing ${progress.current}/${progress.total}...` : isApplying ? `Moving ${progress.current}/${progress.total}...` : `${progress.current}/${progress.total}`}
            </p>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="max-h-80 overflow-y-auto">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-zinc-800 text-zinc-400 text-[11px] uppercase">
            <tr>
              <th className="px-3 py-2 font-medium">Original</th>
              <th className="px-3 py-2 font-medium">Category</th>
              <th className="px-3 py-2 font-medium w-24">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-800">
            {items.map((item) => (
              <tr key={item.oldPath} className="hover:bg-zinc-800/50">
                <td className="px-3 py-2 max-w-[180px] truncate text-zinc-300" title={item.oldName}>
                  {item.oldName}
                </td>
                <td className="px-3 py-2 max-w-[180px] truncate" title={item.category ?? item.error}>
                  {item.status === "proposed" && item.category ? (
                    <span className="text-white">{item.category}/</span>
                  ) : item.status === "unassigned" ? (
                    <span className="text-amber-400 flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3" /> uncategorized
                    </span>
                  ) : item.status === "failed" ? (
                    <span className="text-red-400" title={item.error}>
                      {item.error?.slice(0, 60) ?? "failed"}
                    </span>
                  ) : item.status === "moved" ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <Check className="h-3 w-3" /> {item.category}/
                    </span>
                  ) : item.status === "renamed" ? (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <Check className="h-3 w-3" /> {item.category}/
                    </span>
                  ) : (
                    <span className="text-zinc-500">—</span>
                  )}
                </td>
                <td className="px-3 py-2">
                  {item.status === "proposed" && <span className="inline-flex rounded-full bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">ready</span>}
                  {item.status === "unassigned" && <span className="inline-flex rounded-full bg-amber-950 px-2 py-0.5 text-[11px] text-amber-300">auto</span>}
                  {item.status === "failed" && <span className="inline-flex rounded-full bg-red-950 px-2 py-0.5 text-[11px] text-red-300">error</span>}
                  {(item.status === "moved" || item.status === "renamed") && <span className="inline-flex rounded-full bg-emerald-950 px-2 py-0.5 text-[11px] text-emerald-300">done</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Actions — only in preview */}
      {phase === "preview" && (
        <div className="flex items-center justify-end gap-2 border-t border-zinc-800 bg-zinc-900 px-4 py-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isApplying}
            className="inline-flex items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800 px-4 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700 disabled:opacity-50"
          >
            <X className="h-3.5 w-3.5" />
            Cancel
          </button>
          <button
            type="button"
            onClick={onApplyAll}
            disabled={!canApply}
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-40"
          >
            {isApplying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
            Apply All ({proposedCount + unassignedCount})
          </button>
        </div>
      )}

      {phase === "done" && (
        <div className="border-t border-zinc-800 bg-zinc-900 px-4 py-2 text-center text-xs text-zinc-500">
          {movedCount} moved • {unassignedCount} uncategorized • {failedCount} failed
        </div>
      )}
    </div>
  );
}
