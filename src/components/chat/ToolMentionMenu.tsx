import { FileText, FolderOpen } from "lucide-react";
import { TOOL_DEFS } from "../../types/chat";

interface Props {
  query: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

export default function ToolMentionMenu({ query, onSelect }: Props) {
  // Only @tool_rename for now; filter by prefix
  const filtered = TOOL_DEFS.filter((t) => t.id.toLowerCase().startsWith(`@${query.toLowerCase()}`));

  if (filtered.length === 0) return null;

  return (
    <div
      role="listbox"
      className="absolute bottom-full left-0 mb-2 w-72 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-xl"
    >
      <p className="px-2 pb-1 text-[10px] font-medium uppercase tracking-wider text-zinc-500">
        Tools
      </p>
      {filtered.map((tool) => (
        <button
          key={tool.id}
          type="button"
          role="option"
          onClick={() => onSelect(tool.id)}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left hover:bg-zinc-800"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300">
            {tool.id === "@tool_categorize" ? <FolderOpen className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
          </span>
          <span className="flex flex-col">
            <span className="text-sm font-medium text-zinc-100">{tool.label}</span>
            <span className="text-xs text-zinc-400">{tool.description}</span>
          </span>
          {tool.requiresDocument && (
            <span className="ml-auto rounded-full bg-amber-950/50 px-2 py-0.5 text-[10px] text-amber-400">
              doc
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
