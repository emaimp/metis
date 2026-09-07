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
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const preview = Object.values(selections).join(", ");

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
              {categories.map((cat) => (
                <div key={cat.id} className="rounded border border-zinc-800 bg-zinc-950 p-3">
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-medium text-zinc-200">{cat.label}</p>
                    {selections[cat.id] && (
                      <button
                        type="button"
                        onClick={() => onChange(cat.id, null)}
                        className="text-[11px] text-zinc-500 hover:text-zinc-300"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col gap-1.5">
                    {cat.attributes.map((attr) => (
                      <label key={attr} className="flex cursor-pointer items-center gap-2 text-xs">
                        <input
                          type="radio"
                          name={`voice-${cat.id}`}
                          checked={selections[cat.id] === attr}
                          onChange={() => onChange(cat.id, attr)}
                          className="h-3 w-3 accent-white"
                        />
                        <span className={selections[cat.id] === attr ? "text-white" : "text-zinc-400"}>{attr}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {preview && (
            <div className="mt-4 rounded border border-zinc-800 bg-zinc-950 px-3 py-2">
              <p className="text-[11px] text-zinc-500">Preview voice</p>
              <p className="text-xs text-zinc-200">{preview}</p>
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
