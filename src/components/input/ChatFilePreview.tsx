import { FileText, FolderOpen, Image as ImageIcon, X } from "lucide-react";
import ToolMentionMenu from "../chat/ToolMentionMenu";

interface Props {
  file: File | null;
  fileKind: "document" | "image" | null;
  bulkPaths: string[];
  bulkDir: string | null;
  hasBulk: boolean;
  mentionOpen: boolean;
  mentionQuery: string;
  mentionRef: React.RefObject<HTMLDivElement | null>;
  onSelectMention: (id: string) => void;
  onCloseMention: () => void;
  onClearBulk: () => void;
  onClearSingle: () => void;
  onClearError: () => void;
}

export default function ChatFilePreview({
  file,
  fileKind,
  bulkPaths,
  bulkDir,
  hasBulk,
  mentionOpen,
  mentionQuery,
  mentionRef,
  onSelectMention,
  onCloseMention,
  onClearBulk,
  onClearSingle,
  onClearError,
}: Props) {
  if (!mentionOpen && !(hasBulk && bulkDir) && !(file && !hasBulk)) return null;

  return (
    <div ref={mentionOpen ? mentionRef : undefined} className="absolute bottom-full left-0 right-0 mb-2 flex flex-col">
      {mentionOpen && (
        <div className={(hasBulk && bulkDir) || (file && !hasBulk) ? "[&>div]:rounded-none [&>div]:border-b-0" : ""}>
          <ToolMentionMenu query={mentionQuery} onSelect={onSelectMention} onClose={onCloseMention} />
        </div>
      )}
      {mentionOpen && ((hasBulk && bulkDir) || (file && !hasBulk)) && (
        <div className="border-x border-zinc-700 bg-zinc-900">
          <div className="mx-2 border-t border-zinc-800" />
        </div>
      )}
      {hasBulk && bulkDir ? (
        <div
          className={`flex items-center justify-between border bg-zinc-900 px-3 py-2 ${
            mentionOpen ? "rounded-none border-zinc-700 border-t-0" : "rounded-none border-zinc-700"
          }`}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300">
              <FolderOpen className="h-4 w-4" />
            </span>
            <span className="truncate text-xs text-zinc-200">
              {bulkPaths.length} files — {bulkDir.split(/[/\\]/).pop() ?? bulkDir}
            </span>
            <span className="shrink-0 text-[11px] text-zinc-500">bulk</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClearBulk();
              onClearError();
            }}
            className="ml-2 shrink-0 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Remove bulk"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : file && !hasBulk ? (
        <div
          className={`flex items-center justify-between border bg-zinc-900 px-3 py-2 ${
            mentionOpen ? "rounded-none border-zinc-700 border-t-0" : "rounded-none border-zinc-700"
          }`}
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-zinc-300">
              {fileKind === "image" ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
            </span>
            <span className="truncate text-xs text-zinc-200">{file.name}</span>
            <span className="shrink-0 text-[11px] text-zinc-500">
              ({(file.size / 1024).toFixed(1)} KB • {fileKind})
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClearSingle();
              onClearError();
            }}
            className="ml-2 shrink-0 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Remove file"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}
      <div className="border-x border-zinc-700 bg-zinc-900">
        <div className="mx-2 border-t border-zinc-800" />
      </div>
    </div>
  );
}
