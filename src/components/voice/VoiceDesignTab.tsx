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

  const genderCat = categories.find((c) => c.id === "gender");
  const ageCat = categories.find((c) => c.id === "age");
  const pitchCat = categories.find((c) => c.id === "pitch");
  const styleCat = categories.find((c) => c.id === styleCategoryId);

  const otherCats = categories.filter(
    (c) => !["gender", "age", "pitch", styleCategoryId].includes(c.id)
  );

  const renderRadioList = (cat: VoiceCategory, locked = false) => (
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
          <span className={`capitalize ${selections[cat.id] === attr ? "text-white" : "text-zinc-400"}`}>
            {attr}
            {locked && <span className="ml-1 text-zinc-500">(Requires moderate pitch)</span>}
          </span>
        </label>
      ))}
    </div>
  );

  return (
    <div className="flex flex-col gap-4">
      {genderCat && (
        <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-zinc-200">{genderCat.label}</p>
            {selections[genderCat.id] && (
              <button
                type="button"
                onClick={() => onChange(genderCat.id, null)}
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Clear
              </button>
            )}
          </div>
          <div className="flex gap-2">
            {genderCat.attributes.map((attr) => {
              const selected = selections[genderCat.id] === attr;
              return (
                <button
                  key={attr}
                  type="button"
                  onClick={() => onChange(genderCat.id, attr)}
                  className={`flex-1 rounded-none border px-3 py-2 text-sm capitalize transition-colors ${
                    selected
                      ? "border-white bg-white text-zinc-900"
                      : "border-zinc-700 bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-white"
                  }`}
                  aria-pressed={selected}
                >
                  {attr}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {(ageCat || pitchCat) && (
        <div className="grid gap-4 sm:grid-cols-2">
          {ageCat && (
            <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-200">{ageCat.label}</p>
                {selections[ageCat.id] && (
                  <button
                    type="button"
                    onClick={() => onChange(ageCat.id, null)}
                    className="text-xs text-zinc-500 hover:text-zinc-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              {renderRadioList(ageCat)}
            </div>
          )}
          {pitchCat && (
            <div className="rounded border border-zinc-800 bg-zinc-950 p-3">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-sm font-medium text-zinc-200">{pitchCat.label}</p>
                {selections[pitchCat.id] && (
                  <button
                    type="button"
                    onClick={() => onChange(pitchCat.id, null)}
                    className="text-xs text-zinc-500 hover:text-zinc-300"
                  >
                    Clear
                  </button>
                )}
              </div>
              {renderRadioList(pitchCat)}
            </div>
          )}
        </div>
      )}

      {styleCat && (
        <div className={`rounded border border-zinc-800 bg-zinc-950 p-3 ${!styleEnabled ? "opacity-70" : ""}`}>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-zinc-200">{styleCat.label}</p>
            {selections[styleCat.id] && styleEnabled && (
              <button
                type="button"
                onClick={() => onChange(styleCat.id, null)}
                className="text-xs text-zinc-500 hover:text-zinc-300"
              >
                Clear
              </button>
            )}
          </div>
          {renderRadioList(styleCat, !styleEnabled)}
        </div>
      )}

      {otherCats.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {otherCats.map((cat) => {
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
                {renderRadioList(cat, locked)}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
