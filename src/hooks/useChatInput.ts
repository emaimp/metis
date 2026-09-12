import { useEffect, useRef, useState } from "react";
import { fileFromPath, listSupportedFiles, pickDirectoryViaDialog, pickDocumentViaDialog, pickImageViaDialog } from "../services/fs";
import { TOOL_DEFS } from "../types/chat";

interface UseChatInputOptions {
  disabled?: boolean;
  selectedModel?: string;
  onSend: (
    message: string,
    file: File | null,
    fileKind: "document" | "image" | null,
    filePath?: string | null
  ) => void;
  onBulkSend?: (message: string, paths: string[], dir: string) => void;
}

export function useChatInput({ disabled, selectedModel, onSend, onBulkSend }: UseChatInputOptions) {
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
  const hasModel = !!selectedModel?.trim();
  const canSend = (value.trim().length > 0 || file !== null || hasBulk) && hasModel && !disabled;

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

  const detectMention = (text: string, cursorPos: number) => {
    const beforeCursor = text.slice(0, cursorPos);
    const trimmed = beforeCursor.trimStart();
    if (!trimmed.startsWith("@")) {
      setMentionOpen(false);
      return;
    }
    const atIndex = beforeCursor.lastIndexOf("@");
    const beforeAt = beforeCursor.slice(0, atIndex);
    if (beforeAt.trim().length !== 0) {
      setMentionOpen(false);
      return;
    }
    const query = beforeCursor.slice(atIndex + 1);
    if (query.includes(" ")) {
      setMentionOpen(false);
      return;
    }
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

  const resizeTextarea = () => {
    const el = textareaRef.current;
    const hl = highlightRef.current;
    if (!el) return;
    el.style.height = "auto";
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
    requestAnimationFrame(resizeTextarea);
  };

  const handleSelectMention = (id: string) => {
    if (mentionStart === null || !textareaRef.current) return;
    const cursorPos = textareaRef.current.selectionStart;
    const before = value.slice(0, mentionStart);
    const after = value.slice(cursorPos);
    const newValue = `${before}${id} ${after}`;
    setValue(newValue);
    setMentionOpen(false);
    setMentionQuery("");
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
    e.target.value = "";
    if (!f) return;
    clearBulk();
    setFile(f);
    setFileKind(kind);
    setFilePath(null);
    setError(null);
    setMenuOpen(false);
  };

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
    if (!selectedModel?.trim()) {
      setError("Select a model to send");
      return;
    }
    if (!canSend) return;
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
    const el = textareaRef.current;
    if (!el) return;
    detectMention(el.value, el.selectionStart);
  };

  const handleScroll = () => {
    if (highlightRef.current && textareaRef.current) {
      highlightRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  };

  return {
    value,
    setValue,
    file,
    fileKind,
    filePath,
    bulkPaths,
    bulkDir,
    error,
    setError,
    menuOpen,
    setMenuOpen,
    mentionOpen,
    setMentionOpen,
    mentionQuery,
    mentionStart,
    modelMenuOpen,
    setModelMenuOpen,
    docInputRef,
    imageInputRef,
    menuRef,
    textareaRef,
    highlightRef,
    mentionRef,
    modelRef,
    hasBulk,
    canSend,
    clearBulk,
    clearSingle,
    handleChange,
    handleSelectMention,
    handleFileChange,
    handlePickDocumentNative,
    handlePickImageNative,
    handlePickFolderNative,
    handleSend,
    handleKeyDown,
    handleSelect,
    handleScroll,
    detectMention,
  };
}
