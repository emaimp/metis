import { useEffect, useRef, useState } from "react";
import { Bot, ChevronDown, FileText, FolderOpen, Image as ImageIcon, Mic, Plus, Send, Volume2, VolumeX, X } from "lucide-react";
import { fileFromPath, listSupportedFiles, pickDirectoryViaDialog, pickDocumentViaDialog, pickImageViaDialog } from "../../services/fs";
import { TOOL_DEFS } from "../../types/chat";
import ToolMentionMenu from "./ToolMentionMenu";

interface Props {
  onSend: (
    message: string,
    file: File | null,
    fileKind: "document" | "image" | null,
    filePath?: string | null
  ) => void;
  onBulkSend?: (message: string, paths: string[], dir: string) => void;
  disabled?: boolean;
  models?: string[];
  selectedModel?: string;
  onModelChange?: (model: string) => void;
  isTtsEnabled?: boolean;
  onTtsToggle?: () => void;
  voiceLabel?: string;
  voiceFull?: string;
  onVoiceOpen?: () => void;
}

const DOC_ACCEPT = ".txt,.pdf,.docx";
const IMAGE_ACCEPT = ".png,.jpg,.jpeg,.gif,.webp,.bmp";

export default function ChatInput({
  onSend,
  onBulkSend,
  disabled,
  models = [],
  selectedModel = "",
  onModelChange,
  isTtsEnabled = false,
  onTtsToggle,
  voiceLabel = "default",
  voiceFull = "default",
  onVoiceOpen,
}: Props) {
  const [value, setValue] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileKind, setFileKind] = useState<"document" | "image" | null>(null);
  const [filePath, setFilePath] = useState<string | null>(null);
  const [bulkPaths, setBulkPaths] = useState<string[]>([]);
  const [bulkDir, setBulkDir] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [mentionOpen, setMentionOpen] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [mentionStart, setMentionStart] = useState<number | null>(null);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);

  const docInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const mentionRef = useRef<HTMLDivElement>(null);
  const modelRef = useRef<HTMLDivElement>(null);

  const hasBulk = bulkPaths.length > 0;
  const canSend = (value.trim().length > 0 || file !== null || hasBulk) && !disabled;

  // Close submenus when clicking outside
  useEffect(() => {
    if (!menuOpen && !mentionOpen && !modelMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) return;
      if (mentionRef.current && mentionRef.current.contains(e.target as Node)) return;
      if (modelRef.current && modelRef.current.contains(e.target as Node)) return;
      setMenuOpen(false);
      setMentionOpen(false);
      setModelMenuOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [menuOpen, mentionOpen, modelMenuOpen]);

  // Detect @ mention isolated at the start (to avoid emails)
  // Trigger only when the trimmed text before cursor starts with "@"
  const detectMention = (text: string, cursorPos: number) => {
    const beforeCursor = text.slice(0, cursorPos);
    const trimmed = beforeCursor.trimStart();
    if (!trimmed.startsWith("@")) {
      setMentionOpen(false);
      return;
    }
    // Extract token after @ up to cursor (stop at space)
    const atIndex = beforeCursor.lastIndexOf("@");
    // Ensure @ is isolated at the start: only whitespace before it (or at position 0 after trim)
    const beforeAt = beforeCursor.slice(0, atIndex);
    if (beforeAt.trim().length !== 0) {
      setMentionOpen(false);
      return;
    }
    const query = beforeCursor.slice(atIndex + 1);
    // If query contains space, the token ended
    if (query.includes(" ")) {
      setMentionOpen(false);
      return;
    }
    // Show menu if query is prefix of any tool (tool_rename, tool_categorize)
    const matchesAnyTool =
      query.length === 0 || TOOL_DEFS.some((t) => t.id.slice(1).toLowerCase().startsWith(query.toLowerCase()));
    if (matchesAnyTool) {
      setMentionOpen(true);
      setMentionQuery(query);
      setMentionStart(atIndex);
    } else {
      setMentionOpen(false);
    }
  };

  // Auto-resize textarea to fit content up to 5 lines — with scrollbar
  const resizeTextarea = () => {
    const el = textareaRef.current;
    const hl = highlightRef.current;
    if (!el) return;
    el.style.height = "auto";
    // 5 lines * 20px (leading-5) + 16px vertical padding (py-2) = ~116px
    const maxH = 116;
    const h = Math.min(el.scrollHeight, maxH);
    el.style.height = `${h}px`;
    el.style.overflowY = el.scrollHeight > maxH ? "auto" : "hidden";
    if (hl) {
      hl.style.height = `${h}px`;
      hl.scrollTop = el.scrollTop;
    }
  };

  useEffect(() => {
    resizeTextarea();
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newVal = e.target.value;
    setValue(newVal);
    detectMention(newVal, e.target.selectionStart);
    // resize on next paint after value update
    requestAnimationFrame(resizeTextarea);
  };

  const handleSelectMention = (id: string) => {
    if (mentionStart === null || !textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart;
    const before = value.slice(0, mentionStart);
    const after = value.slice(cursorPos);
    // Preserve text before and after cursor, replace @query with @tool_rename + space
    const newValue = `${before}${id} ${after}`;
    setValue(newValue);
    setMentionOpen(false);
    setMentionQuery("");
    // Move cursor after inserted tool + space
    requestAnimationFrame(() => {
      if (textareaRef.current) {
        const newPos = before.length + id.length + 1;
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(newPos, newPos);
      }
    });
  };

  const clearBulk = () => {
    setBulkPaths([]);
    setBulkDir(null);
  };

  const clearSingle = () => {
    setFile(null);
    setFileKind(null);
    setFilePath(null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>, kind: "document" | "image") => {
    const f = e.target.files?.[0] ?? null;
    // Reset input value so the same file can be selected again
    e.target.value = "";
    if (!f) return;

    // Single file replaces bulk
    clearBulk();
    setFile(f);
    setFileKind(kind);
    setFilePath(null);
    setError(null);
    setMenuOpen(false);
  };

  // Native Tauri dialog for documents/images (gives real path for rename)
  const handlePickDocumentNative = async () => {
    try {
      const picked = await pickDocumentViaDialog();
      if (!picked) return;
      const f = await fileFromPath(picked.path);
      clearBulk();
      setFile(f);
      setFileKind("document");
      setFilePath(picked.path);
      setError(null);
      setMenuOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pick document");
    }
  };

  const handlePickImageNative = async () => {
    try {
      const picked = await pickImageViaDialog();
      if (!picked) return;
      const f = await fileFromPath(picked.path);
      clearBulk();
      setFile(f);
      setFileKind("image");
      setFilePath(picked.path);
      setError(null);
      setMenuOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pick image");
    }
  };

  const handlePickFolderNative = async () => {
    try {
      const dir = await pickDirectoryViaDialog();
      if (!dir) return;
      const paths = await listSupportedFiles(dir);
      if (paths.length === 0) {
        setError(`No supported files (.txt, .pdf, .docx, images) found in ${dir}`);
        return;
      }
      clearSingle();
      setBulkPaths(paths);
      setBulkDir(dir);
      setError(null);
      setMenuOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to read directory");
    }
  };

  const handleSend = () => {
    if (!canSend) return;
    // Backend requires a non-empty message, even with an attachment
    const msg = value.trim();
    if (!msg) {
      setError("Please type a message to send with the file");
      return;
    }
    if (hasBulk && bulkDir) {
      if (!onBulkSend) {
        setError("Bulk not supported");
        return;
      }
      onBulkSend(msg, bulkPaths, bulkDir);
      setValue("");
      clearSingle();
      clearBulk();
      setError(null);
      setMenuOpen(false);
      setMentionOpen(false);
      return;
    }
    onSend(msg, file, fileKind, filePath);
    setValue("");
    clearSingle();
    clearBulk();
    setError(null);
    setMenuOpen(false);
    setMentionOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (mentionOpen) {
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        const q = mentionQuery.toLowerCase();
        const matched = TOOL_DEFS.find((t) => t.id.slice(1).toLowerCase().startsWith(q)) ?? TOOL_DEFS[0];
        handleSelectMention(matched.id);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionOpen(false);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleSelect = () => {
    // Also detect on cursor move (arrow keys, click)
    const el = textareaRef.current;
    if (!el) return;
    detectMention(el.value, el.selectionStart);
  };

  const handleScroll = () => {
    if (highlightRef.current && textareaRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  const renderHighlight = (text: string) => {
    if (!text) return null;
    // Highlight any @word with pink, keep rest white; whitespace preserved via pre-wrap
    const parts = text.split(/(@[A-Za-z0-9_]*)/g);
    return parts.map((part, i) =>
      part.startsWith("@") && part.length > 0 ? (
        <span key={i} className="text-pink-400">
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  };

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 p-3 sm:p-4">
      <div className="mx-auto max-w-3xl">
        {/* Hidden file inputs (fallback for web) */}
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

        {error && <p className="mb-2 text-xs text-red-400">{error}</p>}

        {/* Input + extensions (tools + attachment) */}
        <div className="relative">
          {/* Extensions — stacked above input, input top border always visible */}
          {(mentionOpen || (hasBulk && bulkDir) || (file && !hasBulk)) && (
            <div ref={mentionOpen ? mentionRef : undefined} className="absolute bottom-full left-0 right-0 mb-2 flex flex-col">
              {mentionOpen && (
                <div className={(hasBulk && bulkDir) || (file && !hasBulk) ? "[&>div]:rounded-none [&>div]:border-b-0" : ""}>
                  <ToolMentionMenu query={mentionQuery} onSelect={handleSelectMention} onClose={() => setMentionOpen(false)} />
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
                      clearBulk();
                      setError(null);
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
                      clearSingle();
                      setError(null);
                    }}
                    className="ml-2 shrink-0 rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                    aria-label="Remove file"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : null}
              {/* Permanent divider between input and file/tools — always visible */}
              <div className="border-x border-zinc-700 bg-zinc-900">
                <div className="mx-2 border-t border-zinc-800" />
              </div>
            </div>
          )}

          <div
            className={`relative flex flex-col border bg-zinc-900 px-3 py-2 shadow-sm focus-within:border-zinc-600 ${
              mentionOpen || (hasBulk && bulkDir) || (file && !hasBulk) ? "rounded-none border-zinc-700" : "rounded-none border-zinc-800"
            }`}
          >
            {/* Text input — isolated full width on top */}
            <div className="relative flex-1">
              {/* Highlight backdrop — shows same text with pink @ */}
              <div
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words bg-transparent px-0 py-2 text-sm leading-5 text-white"
                style={{ height: "auto", maxHeight: 116 }}
              >
                {value ? (
                  <>
                    {renderHighlight(value)}
                    {/* Ensure trailing newline keeps height */}
                    <br />
                  </>
                ) : null}
              </div>
              <textarea
                ref={textareaRef}
                rows={1}
                value={value}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                onSelect={handleSelect}
                onClick={handleSelect}
                onScroll={handleScroll}
                placeholder={disabled ? "Sending..." : "Type a message... (Enter to send, @ for tools)"}
                disabled={disabled}
                className="w-full resize-none overflow-auto bg-transparent py-2 text-sm leading-5 text-transparent caret-white placeholder:text-zinc-500 selection:bg-zinc-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
                style={{ height: "auto", maxHeight: 116 }}
                aria-label="Chat input"
                spellCheck={false}
              />
            </div>

            {/* Bottom toolbar — interaction only (no input in middle) */}
            <div className="flex items-center justify-between pt-2">
              <div className="relative flex shrink-0 items-center gap-1.5" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  disabled={disabled}
                  className="flex h-8 w-8 items-center justify-center rounded-none bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
                  title="Upload file"
                  aria-label="Upload file"
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <Plus className="h-4 w-4" />
                </button>
                <div
                  role="group"
                  aria-label="Agent voice"
                  className="flex h-8 items-center overflow-hidden rounded-none border border-zinc-700 bg-transparent"
                >
                  <span className="flex h-full items-center bg-zinc-700 px-2.5 text-zinc-200" aria-hidden="true">
                    <Bot className="h-4 w-4 shrink-0" />
                  </span>
                  <div className="h-full w-px shrink-0 bg-zinc-700" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={onTtsToggle}
                    disabled={disabled}
                    className={`flex h-full items-center px-2.5 transition-colors disabled:opacity-30 ${
                      isTtsEnabled ? "bg-white text-zinc-900 hover:bg-zinc-100" : "bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white"
                    }`}
                    aria-label={isTtsEnabled ? "Disable agent voice" : "Enable agent voice"}
                    aria-pressed={isTtsEnabled}
                    title={isTtsEnabled ? "Audio ON — replies include audio" : "Audio OFF — players locked"}
                  >
                    {isTtsEnabled ? <Volume2 className="h-3.5 w-3.5 shrink-0" /> : <VolumeX className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                  {isTtsEnabled && (
                    <>
                      <div className="h-full w-px shrink-0 bg-zinc-700" aria-hidden="true" />
                      <button
                        type="button"
                        onClick={onVoiceOpen}
                        disabled={disabled}
                        className="flex h-full items-center gap-1 px-2.5 text-xs text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
                        aria-label="Voice settings"
                        title={voiceFull}
                      >
                        <Mic className="h-3.5 w-3.5 shrink-0" />
                        <span className="max-w-[80px] truncate">{voiceLabel}</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Submenu — Documents+Images together, Folder separate */}
                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute bottom-full left-0 mb-2 w-64 rounded-xl border border-zinc-800 bg-zinc-900 p-1.5 shadow-xl"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handlePickDocumentNative}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                    >
                      <FileText className="h-4 w-4" />
                      Document
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handlePickImageNative}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                    >
                      <ImageIcon className="h-4 w-4" />
                      Image
                    </button>
                    <div className="my-1 border-t border-zinc-800" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={handlePickFolderNative}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-zinc-200 hover:bg-zinc-800"
                    >
                      <FolderOpen className="h-4 w-4" />
                      <span>
                        Folder <span className="text-xs font-normal text-zinc-500">(all supported files)</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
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

                <button
                  type="button"
                  onClick={handleSend}
                  disabled={!canSend}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label="Send message"
                  title="Send (Enter)"
                >
                  <Send className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-2 text-center text-[11px] text-zinc-500">
          {hasBulk
            ? `${bulkPaths.length} files selected • tool will run on each file`
            : file
              ? "One file • Message will be sent with the attachment"
              : "Press Enter to send • Shift+Enter for new line • Type @ for tools"}
        </p>
      </div>
    </div>
  );
}
