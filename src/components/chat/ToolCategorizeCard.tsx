import { Check, FolderOpen, X } from "lucide-react";

interface Props {
  oldName?: string;
  category: string;
  sentinel?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
  loading?: boolean;
}

// Card shown after @tool_categorize returns a category or uncategorized sentinel
export default function ToolCategorizeCard({ oldName, category, sentinel, onConfirm, onCancel, loading }: Props) {
  if (sentinel) {
    return (
      <div className="w-full rounded-xl border border-amber-900/50 bg-amber-950/30 p-3">
        <div className="flex items-start gap-2.5">
          <FolderOpen className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div className="flex-1">
            <p className="text-sm font-medium text-amber-200">Uncategorized</p>
            <p className="mt-1 text-xs leading-relaxed text-amber-200/70">
              The LLM returned <span className="font-mono text-amber-300">uncategorized</span>. The file will be moved to{" "}
              <span className="font-mono text-amber-300">uncategorized/</span> automatically.
            </p>
          </div>
        </div>
        <div className="mt-3 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700"
          >
            Dismiss
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" />
            {loading ? "Moving..." : "Move to uncategorized"}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full rounded-xl border border-zinc-800 bg-zinc-900 p-3">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300">
          <FolderOpen className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-zinc-200">
            <span className="text-zinc-500">{oldName ?? "file"}</span>
            <span className="mx-1.5 text-zinc-600">→</span>
            <span className="font-medium text-white">{category}/</span>
          </p>
          <p className="text-xs text-zinc-500">Tauri will move the file into the category folder</p>
        </div>
      </div>
      <div className="mt-3 flex justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-full border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-800 disabled:opacity-50"
        >
          <X className="h-3.5 w-3.5" />
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className="flex items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:opacity-50"
        >
          <Check className="h-3.5 w-3.5" />
          {loading ? "Moving..." : "Move"}
        </button>
      </div>
    </div>
  );
}
