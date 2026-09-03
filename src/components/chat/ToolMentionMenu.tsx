import { FileText, FolderOpen } from "lucide-react";
import { TOOL_DEFS } from "../../types/chat";

interface Props {
  query: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

const TOOL_HINT: Record<string, string> = {
  "@tool_rename": "rename file",
  "@tool_categorize": "categorize file",
};

export default function ToolMentionMenu({ query, onSelect }: Props) {
  const filtered = TOOL_DEFS.filter((t) => t.id.toLowerCase().startsWith(`@${query.toLowerCase()}`));

  if (filtered.length === 0) return null;

  return (
    <div
      role="listbox"
      className="w-full rounded-t-2xl border border-zinc-700 bg-zinc-900 p-1.5"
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
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-pink-950 text-pink-400">
            {tool.id === "@tool_categorize" ? <FolderOpen className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-pink-400">{tool.label}</span>
            <span className="text-xs font-normal text-zinc-500">({TOOL_HINT[tool.id] ?? tool.description})</span>
          </span>
        </button>
      ))}
    </div>
  );
}
