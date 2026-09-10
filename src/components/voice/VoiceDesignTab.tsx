import type { VoiceCategory } from "../../services/chat";

interface Props {
  categories: VoiceCategory[];
  selections: Record<string, string>;
  onChange: (categoryId: string, value: string | null) => void;
  styleCategoryId: string;
  styleEnabled: boolean;
}

export default function VoiceDesignTab({
  categories,
  selections,
  onChange,
  styleCategoryId,
  styleEnabled,
}: Props) {
  if (categories.length === 0) {
    return <p className="text-sm text-zinc-500">No voices available — backend unreachable</p>;
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {categories.map((cat) => {
        const locked = cat.id === styleCategoryId && !styleEnabled;
        return (
          <div
            key={cat.id}
            className={`rounded border border-zinc-800 bg-zinc-950 p-3 ${locked ? "opacity-70" : ""}`}
          >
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
                <label
                  key={attr}
                  className={`flex items-center gap-2 text-sm ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <input
                    type="radio"
                    name={`voice-${cat.id}`}
                    checked={selections[cat.id] === attr}
                    onChange={() => onChange(cat.id, attr)}
                    disabled={locked}
                    className="h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-none border border-zinc-500 bg-transparent checked:border-white checked:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  />
                  <span
                    className={`capitalize ${selections[cat.id] === attr ? "text-white" : "text-zinc-400"}`}
                  >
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
  );
}
