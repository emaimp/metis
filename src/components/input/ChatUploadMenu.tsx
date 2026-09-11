import { FileText, FolderOpen, Image as ImageIcon, Plus } from "lucide-react";

interface Props {
  disabled?: boolean;
  menuOpen: boolean;
  onToggle: () => void;
  onPickDocument: () => void;
  onPickImage: () => void;
  onPickFolder: () => void;
  menuRef: React.RefObject<HTMLDivElement | null>;
}

export default function ChatUploadMenu({
  disabled,
  menuOpen,
  onToggle,
  onPickDocument,
  onPickImage,
  onPickFolder,
  menuRef,
}: Props) {
  return (
    <div className="relative flex shrink-0 items-center gap-1.5" ref={menuRef}>
      <button
        type="button"
        onClick={onToggle}
        disabled={disabled}
        className="flex h-8 w-8 items-center justify-center rounded-none bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
        title="Upload file"
        aria-label="Upload file"
        aria-expanded={menuOpen}
        aria-haspopup="menu"
      >
        <Plus className="h-4 w-4" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute bottom-full left-0 mb-2 w-64 rounded-none border border-zinc-800 bg-zinc-900 p-1.5 shadow-xl"
        >
          <button
            type="button"
            role="menuitem"
            onClick={onPickDocument}
            className="flex w-full items-center gap-2.5 rounded-none px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
          >
            <FileText className="h-4 w-4" />
            Document
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={onPickImage}
            className="flex w-full items-center gap-2.5 rounded-none px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
          >
            <ImageIcon className="h-4 w-4" />
            Image
          </button>
          <div className="my-1 border-t border-zinc-800" />
          <button
            type="button"
            role="menuitem"
            onClick={onPickFolder}
            className="flex w-full items-center gap-2.5 rounded-none px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
          >
            <FolderOpen className="h-4 w-4" />
            <span>
              Folder <span className="text-xs font-normal text-zinc-500">(all supported files)</span>
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
