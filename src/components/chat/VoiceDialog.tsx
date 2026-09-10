import { useEffect } from "react";
import { X } from "lucide-react";
import type { VoiceCategory } from "../../services/chat";

interface Props {
  open: boolean;
  categories: VoiceCategory[];
  selections: Record<string, string>;
  onChange: (categoryId: string, value: string | null) => void;
  onClose: () => void;
  onClearAll: () => void;
}

export default function VoiceDialog({ open, categories, selections, onChange, onClose, onClearAll }: Props) {
  const pitchSelection = selections["pitch"] ?? null;
  const styleCategoryId = categories.find((c) => c.id === "style")?.id ?? "style";
  const styleEnabled = pitchSelection?.toLowerCase() === "moderate pitch";

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // Style only applies with moderate pitch — drop a stale style selection.
  useEffect(() => {
    if (open && !styleEnabled && selections[styleCategoryId]) {
      onChange(styleCategoryId, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pitchSelection]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden border border-zinc-700 bg-zinc-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-100">Voice Design</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4">
          {categories.length === 0 ? (
            <p className="text-sm text-zinc-500">No voices available — backend unreachable</p>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {categories.map((cat) => {
                const locked = cat.id === styleCategoryId && !styleEnabled;
                return (
                <div key={cat.id} className={`rounded border border-zinc-800 bg-zinc-950 p-3 ${locked ? "opacity-70" : ""}`}>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-sm font-medium text-zinc-200">{cat.label}</p>
                    {selections[cat.id] && !locked && (
                      <button
                        type="button"
                        onClick={() => onChange(cat.id, null)}
                        className="text-xs text-zinc-500 hover:text-zinc-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    {cat.attributes.map((attr) => (
                      <label key={attr} className={`flex items-center gap-2 text-sm ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                        <input
                          type="radio"
                          name={`voice-${cat.id}`}
                          checked={selections[cat.id] === attr}
                          onChange={() => onChange(cat.id, attr)}
                          disabled={locked}
                          className="h-3 w-3 shrink-0 cursor-pointer appearance-none rounded-none border border-zinc-500 bg-transparent checked:border-white checked:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                        />
                        <span className={`capitalize ${selections[cat.id] === attr ? "text-white" : "text-zinc-400"}`}>
                          {attr}
                          {locked && <span className="ml-1 text-zinc-500">(Requires moderate pitch)</span>}
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3">
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-zinc-400 hover:text-white"
          >
            Clear all
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
