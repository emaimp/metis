import { useEffect, useRef, useState } from "react";
import { FileText, Image as ImageIcon, Plus, Send, X } from "lucide-react";

interface Props {
  onSend: (message: string, file: File | null, fileKind: "document" | "image" | null) => void;
  disabled?: boolean;
}

const DOC_ACCEPT = ".txt,.pdf,.docx";
const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.gif,.webp,.bmp";

export default function ChatInput({ onSend, disabled }: Props) {
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKind, setFileKind] = useState<"document" | "image" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const docInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const canSend = (value.trim().length > 0 || file !== null) && !disabled;

  // Close submenu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, kind: "document" | "image") => {
    const f = e.target.files?.[0] ?? null;
    // Reset input value so the same file can be selected again
    e.target.value = "";
    if (!f) return;

    // Only one attachment at a time — replace previous
    if (file) {
      setFile(f);
      setFileKind(kind);
      setError(null);
      setMenuOpen(false);
      return;
    }
    setFile(f);
    setFileKind(kind);
    setError(null);
    setMenuOpen(false);
  };

  const handleSend = () => {
    if (!canSend) return;
    // Backend requires a non-empty message, even with an attachment
    const msg = value.trim();
    if (!msg) {
      setError("Please type a message to send with the file");
      return;
    }
    onSend(msg, file, fileKind);
    setValue("");
    setFile(null);
    setFileKind(null);
    setError(null);
    setMenuOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 p-3 sm:p-4">
      <div className="mx-auto max-w-3xl">
        {/* Hidden file inputs */}
        <input
          ref={docInputRef}
          type="file"
          accept={DOC_ACCEPT}
          className="hidden"
          onChange={(e) => handleFileChange(e, "document")}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept={IMAGE_ACCEPT}
          className="hidden"
          onChange={(e) => handleFileChange(e, "image")}
        />

        {/* Attachment preview — single file only */}
        {file && (
          <div className="mb-2 flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2">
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
                setFile(null);
                setFileKind(null);
                setError(null);
              }}
              className="ml-2 shrink-0 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              aria-label="Remove file"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}

        <div className="flex items-end gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 px-3 py-2 shadow-sm focus-within:border-zinc-700">
          {/* Single upload button with submenu */}
          <div className="relative flex shrink-0" ref={menuRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              disabled={disabled}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
              title="Upload file"
              aria-label="Upload file"
              aria-expanded={menuOpen}
              aria-haspopup="menu"
            >
              <Plus className="h-4 w-4" />
            </button>

            {/* Submenu — documents / images */}
            {menuOpen && (
              <div
                role="menu"
                className="absolute bottom-full left-0 mb-2 w-48 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-xl"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => docInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <FileText className="h-4 w-4" />
                  Documents
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => imageInputRef.current?.click()}
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                >
                  <ImageIcon className="h-4 w-4" />
                  Images
                </button>
              </div>
            )}
          </div>

          <textarea
            rows={1}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={disabled ? "Sending..." : "Type a message... (Enter to send)"}
            disabled={disabled}
            className="max-h-32 flex-1 resize-none bg-transparent py-2 text-sm text-white placeholder:text-zinc-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            aria-label="Chat input"
          />

          <button
            type="button"
            onClick={handleSend}
            disabled={!canSend}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40 hover:bg-zinc-100"
            aria-label="Send message"
            title="Send (Enter)"
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-center text-[11px] text-zinc-500">
          {file ? "One file at a time • Message will be sent with the attachment" : "Press Enter to send • Shift+Enter for new line"}
        </p>
      </div>
    </div>
  );
}
