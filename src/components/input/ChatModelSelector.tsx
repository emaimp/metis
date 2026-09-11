import { ChevronDown } from "lucide-react";

interface Props {
  disabled?: boolean;
  models: string[];
  selectedModel: string;
  onModelChange?: (model: string) => void;
  modelMenuOpen: boolean;
  setModelMenuOpen: (open: boolean | ((prev: boolean) => boolean)) => void;
  modelRef: React.RefObject<HTMLDivElement | null>;
}

export default function ChatModelSelector({
  disabled,
  models,
  selectedModel,
  onModelChange,
  modelMenuOpen,
  setModelMenuOpen,
  modelRef,
}: Props) {
  return (
    <div className="relative flex shrink-0" ref={modelRef}>
      <button
        type="button"
        onClick={() => setModelMenuOpen((o) => !o)}
        disabled={disabled}
        className="flex h-8 max-w-[160px] items-center gap-1 border border-zinc-700 bg-transparent px-2 text-xs text-zinc-400 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
        aria-label="Select model"
        aria-expanded={modelMenuOpen}
        aria-haspopup="listbox"
        title={selectedModel || "Select model"}
      >
        <span className="truncate">{selectedModel || (models.length === 0 ? "No models" : "Auto")}</span>
        <ChevronDown className={`h-3 w-3 shrink-0 text-zinc-500 transition-transform ${modelMenuOpen ? "rotate-180" : ""}`} />
      </button>
      {modelMenuOpen && (
        <div
          role="listbox"
          className="absolute bottom-full right-0 mb-2 max-h-48 w-56 overflow-auto border border-zinc-800 bg-zinc-900 p-1 shadow-xl"
        >
          {models.length === 0 ? (
            <p className="px-3 py-2 text-xs text-zinc-500">No models available — Ollama unreachable</p>
          ) : (
            models.map((m) => (
              <button
                key={m}
                type="button"
                role="option"
                aria-selected={selectedModel === m}
                onClick={() => {
                  onModelChange?.(m);
                  setModelMenuOpen(false);
                }}
                className={`flex w-full items-center px-3 py-2 text-left text-xs hover:bg-zinc-800 ${
                  selectedModel === m ? "bg-zinc-800 text-white" : "text-zinc-300"
                }`}
              >
                <span className="truncate">{m}</span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
