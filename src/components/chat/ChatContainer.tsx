import { useEffect, useRef, useState } from "react";
import type { BulkRenameItem, ChatMeta, Message, ServerMessage } from "../../types/chat";
import { getModels } from "../../services/chat";
import { createChat, deleteMessageAudio, getAttachmentUrl, getAudioUrl, getChat, requestMessageAudio, sendChatMessage, sendChatMessageStream } from "../../services/chats";
import { VoiceDialog } from "../voice";
import { useVoiceProfiles } from "../../hooks/useVoiceProfiles";
import {
  categorizeFile,
  fileFromPath,
  getExistingCategoriesCsv,
  getExistingFilesCsv,
  renameFile,
} from "../../services/fs";
import { ChatInput } from "../input";
import ChatMessages from "./ChatMessages";

// Helper to format current time as HH:MM
function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return nowTime();
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function serverToUi(m: ServerMessage): Message {
  const attachments = m.attachments?.map((a) => {
    const ext = getExtension(a.filename);
    return {
      name: a.filename,
      type: (isImageExt(ext) ? "image" : "document") as "document" | "image",
      url: getAttachmentUrl(m.chat_id, a.id),
    };
  });
  return {
    id: m.id,
    role: m.role,
    content: m.content,
    timestamp: formatTime(m.created_at),
    durationMs: m.response_time_ms ?? undefined,
    status: "sent",
    attachments: attachments?.length ? attachments : undefined,
    serverChatId: m.chat_id,
    audioId: m.audio?.id ?? null,
  };
}
function getDirFromPath(path: string): string {
  const sep = path.includes("\\") ? "\\" : "/";
  const idx = path.lastIndexOf(sep);
  if (idx >= 0) return path.slice(0, idx);
  return "";
}

const IMAGE_EXTS = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp"]);

function isImageExt(ext: string): boolean {
  return IMAGE_EXTS.has(ext.toLowerCase());
}

interface Props {
  onLoadingChange?: (loading: boolean) => void;
  activeChatId: string | null;
  onChatCreated?: (chat: ChatMeta) => void;
  onChatUpdated?: (chat: ChatMeta) => void;
}

export default function ChatContainer({ onLoadingChange, activeChatId, onChatCreated, onChatUpdated }: Props) {
  // Start empty — welcome placeholder is shown until the first message is sent
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState("");
  const [isTtsEnabled, setIsTtsEnabled] = useState(false);
  const {
    voices,
    voiceSelections,
    voiceProfiles,
    selectedProfileId,
    activeProfile,
    voiceForSend,
    voiceLabel,
    voiceFull,
    handleDesignChange,
    handleProfileSelect,
    handleProfilesChanged,
    clearAllVoices,
  } = useVoiceProfiles();
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [audioPlayingId, setAudioPlayingId] = useState<string | null>(null);
  const [audioCache, setAudioCache] = useState<Record<string, string>>({});
  const [audioLoadingId, setAudioLoadingId] = useState<string | null>(null);
  const cachedUrlsRef = useRef<Set<string>>(new Set());
  // Chats auto-created by an in-flight send render from local state; skip refetch
  const justCreatedRef = useRef<Set<string>>(new Set());
  const activeChatIdRef = useRef<string | null>(activeChatId);
  // Streaming (POST .../messages/stream): abort + bubble id for Stop button
  const abortRef = useRef<AbortController | null>(null);
  // Chat that owns the in-flight stream — guards the abort-on-switch effect
  // against aborting a stream whose own auto-created chat just got selected.
  const streamChatIdRef = useRef<string | null>(null);
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const streamTextRef = useRef<string>("");

  useEffect(() => {
    activeChatIdRef.current = activeChatId;
  }, [activeChatId]);

  // Load active LLM models once (GET /models)
  useEffect(() => {
    let cancelled = false;
    getModels()
      .then((list) => {
        if (cancelled) return;
        setModels(list);
        if (list.length > 0) setSelectedModel((prev) => prev || list[0]);
      })
      .catch(() => {
        if (!cancelled) setModels([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Load active chat history; clears when no chat is selected
  useEffect(() => {
    if (!activeChatId) {
      setMessages([]);
      return;
    }
    if (justCreatedRef.current.has(activeChatId)) {
      justCreatedRef.current.delete(activeChatId);
      return;
    }
    let cancelled = false;
    setMessages([]);
    setHistoryLoading(true);
    getChat(activeChatId)
      .then((detail) => {
        if (cancelled) return;
        setMessages(detail.messages.map(serverToUi));
      })
      .catch((e) => {
        if (cancelled) return;
        const detail = e instanceof Error ? e.message : "Unknown error";
        setMessages([
          {
            id: `s-${Date.now()}`,
            role: "system",
            content: detail,
            timestamp: nowTime(),
            status: "error",
          },
        ]);
      })
      .finally(() => {
        if (!cancelled) setHistoryLoading(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChatId]);

  // Revoke cached URLs once when the container unmounts
  useEffect(() => {
    const cached = cachedUrlsRef.current;
    return () => {
      abortRef.current?.abort();
      cached.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Navigating AWAY mid-stream aborts it (server compensates: nothing persisted).
  // Scoped by streamChatIdRef: selecting the auto-created chat of the stream
  // itself (first message) must NOT abort — that was bug "Streaming stopped"
  // on every first reply.
  useEffect(() => {
    if (abortRef.current && streamChatIdRef.current !== activeChatId) {
      abortRef.current.abort();
      abortRef.current = null;
      streamChatIdRef.current = null;
      setStreamingId(null);
      streamTextRef.current = "";
    }
  }, [activeChatId]);

  function base64ToUrl(base64: string, mimeType?: string): string | null {
    try {
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const blob = new Blob([bytes], { type: mimeType ?? "audio/wav" });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }

  const cacheAudioUrl = (messageId: string, url: string) => {
    cachedUrlsRef.current.add(url);
    setAudioCache((prev) => (prev[messageId] === url ? prev : { ...prev, [messageId]: url }));
  };

  // Notify parent (App/Sidebar) about loading status
  const setLoading = (value: boolean) => {
    setIsLoading(value);
    onLoadingChange?.(value);
  };

  const handleStop = () => {
    abortRef.current?.abort();
  };

  const handleSend = async (
    text: string,
    file: File | null,
    fileKind: "document" | "image" | null,
    filePath?: string | null
  ) => {
    if (!selectedModel.trim()) {
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: "system",
          content: "Select a model to send",
          timestamp: nowTime(),
          status: "error",
        },
      ]);
      return;
    }
    const isRename = text.includes("@tool_rename");
    const isCategorize = text.includes("@tool_categorize");

    // Client validation: tools require an attachment (document or image)
    if ((isRename || isCategorize) && !file) {
      const tool = isCategorize ? "@tool_categorize" : "@tool_rename";
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: `Mention ${tool} requires a file attachment. Please attach a document (.txt, .pdf, .docx) or image (.png, .jpg, .jpeg, .gif, .webp, .bmp) via the + button.`,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
      return;
    }

    // Optimistic user bubble with local preview; replaced by the persisted pair
    const previewUrl = fileKind === "image" && file ? URL.createObjectURL(file) : undefined;
    const optimisticId = `u-${Date.now()}`;
    const userMsg: Message = {
      id: optimisticId,
      role: "user",
      content: text,
      timestamp: nowTime(),
      status: "sent",
      attachments: file && fileKind ? [{ name: file.name, type: fileKind, previewUrl, path: filePath ?? undefined }] : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const isFreeChat = !isRename && !isCategorize;
      let existingFiles: string | undefined;
      let existingCategories: string | undefined;
      if (!isFreeChat && file) {
        const ext = getExtension(file.name);
        const dir = filePath ? getDirFromPath(filePath) : "";
        if (dir) {
          if (isRename) existingFiles = await getExistingFilesCsv(dir, ext);
          if (isCategorize) existingCategories = await getExistingCategoriesCsv(dir);
        }
      }

      let chatId = activeChatId;
      if (!chatId) {
        const created = await createChat();
        justCreatedRef.current.add(created.id);
        onChatCreated?.(created);
        chatId = created.id;
      }
      const viewChatId = chatId;

      const profileId = selectedProfileId;
      const voice = voiceForSend;

      // Free chat → SSE streaming (POST .../messages/stream).
      // Tools stay on the blocking endpoint (stream rejects @tool_* with 400).
      if (isFreeChat) {
        const streamId = `a-stream-${Date.now()}`;
        streamTextRef.current = "";
        const controller = new AbortController();
        abortRef.current = controller;
        streamChatIdRef.current = viewChatId;
        setStreamingId(streamId);
        setMessages((prev) => [
          ...prev,
          {
            id: streamId,
            role: "assistant",
            content: "",
            timestamp: nowTime(),
            status: "sending",
          },
        ]);
        try {
          const done = await sendChatMessageStream(
            {
              chatId,
              message: text,
              model: selectedModel,
              document: fileKind === "document" ? file : null,
              image: fileKind === "image" ? file : null,
              tts: isTtsEnabled ? true : undefined,
              voice: profileId || !voice ? undefined : voice,
              voiceProfileId: profileId ?? undefined,
            },
            {
              onDelta: (chunk) => {
                if (activeChatIdRef.current !== viewChatId) return;
                streamTextRef.current += chunk;
                const full = streamTextRef.current;
                setMessages((prev) =>
                  prev.map((m) => (m.id === streamId ? { ...m, content: full } : m))
                );
              },
            },
            controller.signal
          );
          onChatUpdated?.(done.chat);
          if (activeChatIdRef.current !== viewChatId) return;

          const serverUser = serverToUi(done.user_message);
          if (file && fileKind) {
            serverUser.attachments = [{ name: file.name, type: fileKind, previewUrl, path: filePath ?? undefined }];
          }
          const assistantMsg = serverToUi(done.assistant_message);
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== optimisticId && m.id !== streamId),
            serverUser,
            assistantMsg,
          ]);
          if (done.audio_base64) {
            const url = base64ToUrl(done.audio_base64, done.mime_type ?? undefined);
            if (url) {
              cacheAudioUrl(assistantMsg.id, url);
              setAudioPlayingId(assistantMsg.id);
            }
          }
          if (done.tts_error) {
            setMessages((prev) => [
              ...prev,
              {
                id: `s-${Date.now()}`,
                role: "system",
                content: `TTS failed: ${done.tts_error} — regenerate it from the message.`,
                timestamp: nowTime(),
                status: "error",
              },
            ]);
          }
        } catch (e) {
          if (controller.signal.aborted || (e instanceof DOMException && e.name === "AbortError")) {
            if (activeChatIdRef.current !== viewChatId) return;
            setMessages((prev) => [
              ...prev.filter((m) => m.id !== streamId),
              {
                id: `s-${Date.now()}`,
                role: "system",
                content: "Streaming stopped — nothing was saved",
                timestamp: nowTime(),
                status: "sent",
              },
            ]);
            return;
          }
          if (activeChatIdRef.current !== viewChatId) return;
          const detail = e instanceof Error ? e.message : "Unknown error";
          setMessages((prev) => [
            ...prev.filter((m) => m.id !== streamId),
            {
              id: `s-${Date.now()}`,
              role: "system",
              content: detail,
              timestamp: nowTime(),
              status: "error",
            },
          ]);
        } finally {
          abortRef.current = null;
          streamChatIdRef.current = null;
          setStreamingId(null);
        }
        return;
      }

      const result = await sendChatMessage({
        chatId,
        message: text,
        model: selectedModel,
        document: fileKind === "document" ? file : null,
        image: fileKind === "image" ? file : null,
        tts: undefined,
        voice: profileId || !voice ? undefined : voice,
        voiceProfileId: profileId ?? undefined,
        existingFiles,
        existingCategories,
      });
      onChatUpdated?.(result.chat);
      if (activeChatIdRef.current !== viewChatId) return;

      const serverUser = serverToUi(result.user_message);
      if (file && fileKind) {
        serverUser.attachments = [{ name: file.name, type: fileKind, previewUrl, path: filePath ?? undefined }];
      }

      if (result.kind === "free") {
        const assistantMsg = serverToUi(result.assistant_message);
        setMessages((prev) => [...prev.filter((m) => m.id !== optimisticId), serverUser, assistantMsg]);
        // Autoplay in its own bubble — TTS ignored for tools
        if (result.audio_base64) {
          const url = base64ToUrl(result.audio_base64, result.mime_type ?? undefined);
          if (url) {
            cacheAudioUrl(assistantMsg.id, url);
            setAudioPlayingId(assistantMsg.id);
          }
        }
      } else if (result.kind === "rename") {
        const isSentinel = result.new_name === "unassigned";
        const extension = file ? getExtension(file.name) : undefined;
        const assistantMsg: Message = {
          ...serverToUi(result.assistant_message),
          content: isSentinel
            ? "Analysis completed — not enough information to propose a name."
            : `Proposed new name: ${result.new_name}${extension ? `.${extension}` : ""}`,
          toolMeta: {
            kind: "rename",
            oldPath: filePath ?? undefined,
            oldName: file?.name,
            newName: result.new_name,
            extension,
            sentinel: isSentinel,
          },
        };
        setMessages((prev) => [...prev.filter((m) => m.id !== optimisticId), serverUser, assistantMsg]);
      } else if (result.kind === "categorize") {
        const isSentinel = result.category === "uncategorized";
        const assistantMsg: Message = {
          ...serverToUi(result.assistant_message),
          content: isSentinel
            ? "Analysis completed — file will be moved to uncategorized/"
            : `Proposed category: ${result.category}/`,
          toolMeta: {
            kind: "categorize",
            oldPath: filePath ?? undefined,
            oldName: file?.name,
            category: result.category,
            sentinel: isSentinel,
          },
        };
        setMessages((prev) => [...prev.filter((m) => m.id !== optimisticId), serverUser, assistantMsg]);
      } else {
        const assistantMsg: Message = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: "Empty response from server",
          timestamp: nowTime(),
          status: "sent",
        };
        setMessages((prev) => [...prev, assistantMsg]);
      }
    } catch (e) {
      if (activeChatIdRef.current !== activeChatId) return;
      const detail = e instanceof Error ? e.message : "Unknown error";
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: detail,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
    } finally {
      setLoading(false);
    }
  };

  // Bulk: same instruction applied sequentially to each file
  const handleBulkSend = async (text: string, paths: string[], dir: string) => {
    if (!selectedModel.trim()) {
      setMessages((prev) => [
        ...prev,
        {
          id: `s-${Date.now()}`,
          role: "system",
          content: "Select a model to send",
          timestamp: nowTime(),
          status: "error",
        },
      ]);
      return;
    }
    const isRename = text.includes("@tool_rename");
    const isCategorize = text.includes("@tool_categorize");
    if (!isRename && !isCategorize) {
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Bulk selection requires @tool_rename or @tool_categorize. Type a tool mention with an instruction (e.g. @tool_rename usa formato fecha_nombre).",
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
      return;
    }

    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: nowTime(),
      status: "sent",
      attachments: [{ name: `${paths.length} files — ${dir.split(/[/\\]/).pop() ?? dir}`, type: "document" }],
    };
    setMessages((prev) => [...prev, userMsg]);

    const bulkId = `b-${Date.now()}`;
    const isBulkCategorize = isCategorize;
    const bulkKind = isBulkCategorize ? ("bulk_categorize" as const) : ("bulk_rename" as const);

    const initialItems: BulkRenameItem[] = paths.map((p) => {
      const name = p.split(/[/\\]/).pop() ?? p;
      return { oldPath: p, oldName: name, extension: getExtension(name), status: "failed" as const, error: "pending" };
    });

    const bulkMsg: Message = {
      id: bulkId,
      role: "assistant",
      content: `Analyzing ${paths.length} files with ${isBulkCategorize ? "@tool_categorize" : "@tool_rename"}...`,
      timestamp: nowTime(),
      status: "sent",
      toolMeta: {
        kind: bulkKind,
        dir,
        instruction: text,
        items: initialItems,
        phase: "proposing",
        progress: { current: 0, total: paths.length },
      } as Message["toolMeta"],
    };
    setMessages((prev) => [...prev, bulkMsg]);
    setLoading(true);

    let bulkChatId = activeChatId;
    if (!bulkChatId) {
      try {
        const created = await createChat();
        justCreatedRef.current.add(created.id);
        onChatCreated?.(created);
        bulkChatId = created.id;
      } catch (e) {
        const detail = e instanceof Error ? e.message : "Unknown error";
        const systemMsg: Message = {
          id: `s-${Date.now()}`,
          role: "system",
          content: detail,
          timestamp: nowTime(),
          status: "error",
        };
        setMessages((prev) => [...prev, systemMsg]);
        setLoading(false);
        return;
      }
    }

    const results: BulkRenameItem[] = [];
    const bulkViewChatId = bulkChatId;

    for (let i = 0; i < paths.length; i++) {
      const path = paths[i];
      const name = path.split(/[/\\]/).pop() ?? path;
      const ext = getExtension(name);
      const fileDir = getDirFromPath(path) || dir;

      if (activeChatIdRef.current === bulkViewChatId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === bulkId && m.toolMeta?.kind === bulkKind
              ? { ...m, toolMeta: { ...m.toolMeta, progress: { current: i, total: paths.length } } as Message["toolMeta"] }
              : m
          )
        );
      }

      try {
        const file = await fileFromPath(path);
        const isImg = isImageExt(ext);
        let existingFiles: string | undefined;
        let existingCategories: string | undefined;
        if (isBulkCategorize) {
          existingCategories = fileDir ? await getExistingCategoriesCsv(fileDir) : undefined;
        } else {
          existingFiles = fileDir ? await getExistingFilesCsv(fileDir, ext) : undefined;
        }
        const result = await sendChatMessage({
          chatId: bulkChatId,
          message: text,
          model: selectedModel,
          document: isImg ? null : file,
          image: isImg ? file : null,
          existingFiles,
          existingCategories,
        });
        onChatUpdated?.(result.chat);

        if (isBulkCategorize) {
          if (result.kind === "categorize") {
            const isSentinel = result.category === "uncategorized";
            results.push({
              oldPath: path,
              oldName: name,
              extension: ext,
              category: result.category,
              status: isSentinel ? "unassigned" : "proposed",
            });
          } else {
            results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: "Unexpected response (no category)" });
          }
        } else {
          if (result.kind === "rename") {
            if (result.new_name === "unassigned") {
              results.push({ oldPath: path, oldName: name, extension: ext, status: "unassigned" });
            } else {
              results.push({ oldPath: path, oldName: name, extension: ext, newName: result.new_name, status: "proposed" });
            }
          } else {
            results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: "Unexpected response (no new_name)" });
          }
        }
      } catch (e) {
        const detail = e instanceof Error ? e.message : String(e);
        results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: detail });
      }

      const snapshot = [...results];
      const displayItems: BulkRenameItem[] = paths.map((p, idx) => {
        if (idx < snapshot.length) return snapshot[idx];
        const n = p.split(/[/\\]/).pop() ?? p;
        return { oldPath: p, oldName: n, extension: getExtension(n), status: "failed" as const, error: "pending" };
      });
      if (activeChatIdRef.current === bulkViewChatId) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === bulkId && m.toolMeta?.kind === bulkKind
              ? { ...m, toolMeta: { ...m.toolMeta, items: displayItems, progress: { current: i + 1, total: paths.length } } as Message["toolMeta"] }
              : m
          )
        );
      }
    }

    const proposedCount = results.filter((r) => r.status === "proposed").length;
    const content = isBulkCategorize
      ? `Proposed ${proposedCount + results.filter((r) => r.status === "unassigned").length}/${paths.length} categories — review and Apply All`
      : `Proposed ${proposedCount}/${paths.length} renames — review and Apply All`;
    if (activeChatIdRef.current !== bulkViewChatId) {
      setLoading(false);
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === bulkId && m.toolMeta?.kind === bulkKind
          ? {
              ...m,
              content,
              toolMeta: { ...m.toolMeta, items: results, phase: "preview" as const, progress: { current: paths.length, total: paths.length } } as Message["toolMeta"],
            }
          : m
      )
    );
    setLoading(false);
  };

  const handleRenameConfirm = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.kind !== "rename" || target.toolMeta.sentinel) return;
    const { oldPath, newName } = target.toolMeta;
    if (!oldPath) {
      const errMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Cannot rename: file was picked without a real path. Please re-pick via the system dialog (Documents → pick).",
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, errMsg]);
      return;
    }
    if (!newName) return;
    setRenamingId(messageId);
    try {
      const newPath = await renameFile(oldPath, newName);
      const successMsg: Message = {
        id: `s-${Date.now()}`,
        role: "assistant",
        content: `File renamed successfully → ${newPath.split(/[/\\]/).pop()}`,
        timestamp: nowTime(),
        status: "sent",
      };
      setMessages((prev) => [...prev, successMsg]);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      const errMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: `Failed to rename: ${detail}`,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setRenamingId(null);
    }
  };

  const handleRenameCancel = (messageId: string) => {
    const infoMsg: Message = {
      id: `s-${Date.now()}`,
      role: "system",
      content: "Rename cancelled.",
      timestamp: nowTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, infoMsg]);
    void messageId;
  };

  const handleCategorizeConfirm = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.kind !== "categorize") return;
    const { oldPath, category } = target.toolMeta;
    if (!oldPath || !category) {
      const errMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Cannot categorize: missing path or category.",
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, errMsg]);
      return;
    }
    setRenamingId(messageId);
    try {
      const newPath = await categorizeFile(oldPath, category);
      const successMsg: Message = {
        id: `s-${Date.now()}`,
        role: "assistant",
        content: `File moved successfully → ${category}/${newPath.split(/[/\\]/).pop()}`,
        timestamp: nowTime(),
        status: "sent",
      };
      setMessages((prev) => [...prev, successMsg]);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      const errMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: `Failed to categorize: ${detail}`,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, errMsg]);
    } finally {
      setRenamingId(null);
    }
  };

  const handleCategorizeCancel = (messageId: string) => {
    const infoMsg: Message = {
      id: `s-${Date.now()}`,
      role: "system",
      content: "Categorize cancelled.",
      timestamp: nowTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, infoMsg]);
    void messageId;
  };

  const handleBulkApply = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.kind !== "bulk_rename") return;
    if (target.toolMeta.phase === "applying" || target.toolMeta.phase === "done") return;

    const toRename = target.toolMeta.items.filter((i) => i.status === "proposed" && i.newName);
    if (toRename.length === 0) return;

    setRenamingId(messageId);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.toolMeta?.kind === "bulk_rename"
          ? { ...m, toolMeta: { ...m.toolMeta, phase: "applying" as const, progress: { current: 0, total: toRename.length } } }
          : m
      )
    );

    let renamed = 0;
    const updatedItems = [...target.toolMeta.items];

    for (let i = 0; i < updatedItems.length; i++) {
      const item = updatedItems[i];
      if (item.status !== "proposed" || !item.newName) continue;
      try {
        await renameFile(item.oldPath, item.newName);
        updatedItems[i] = { ...item, status: "renamed" as const };
        renamed++;
      } catch (e) {
        const detail = e instanceof Error ? e.message : String(e);
        updatedItems[i] = { ...item, status: "failed" as const, error: detail };
      }
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.toolMeta?.kind === "bulk_rename"
            ? {
                ...m,
                toolMeta: { ...m.toolMeta, items: [...updatedItems], progress: { current: i + 1, total: toRename.length } },
              }
            : m
        )
      );
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.toolMeta?.kind === "bulk_rename"
          ? {
              ...m,
              content: `Bulk done — ${renamed}/${toRename.length} renamed`,
              toolMeta: { ...m.toolMeta, items: [...updatedItems], phase: "done" as const },
            }
          : m
      )
    );
    setRenamingId(null);

    const summary: Message = {
      id: `s-${Date.now()}`,
      role: "assistant",
      content: `Bulk rename completed — ${renamed}/${toRename.length} files renamed successfully.`,
      timestamp: nowTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, summary]);
  };

  const handleBulkCategorizeApply = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.kind !== "bulk_categorize") return;
    if (target.toolMeta.phase === "applying" || target.toolMeta.phase === "done") return;

    const toMove = target.toolMeta.items.filter((i) => (i.status === "proposed" || i.status === "unassigned") && i.category);
    if (toMove.length === 0) return;

    setRenamingId(messageId);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.toolMeta?.kind === "bulk_categorize"
          ? { ...m, toolMeta: { ...m.toolMeta, phase: "applying" as const, progress: { current: 0, total: toMove.length } } }
          : m
      )
    );

    let moved = 0;
    const updatedItems = [...target.toolMeta.items];
    let movedIndex = 0;

    for (let i = 0; i < updatedItems.length; i++) {
      const item = updatedItems[i];
      if (!(item.status === "proposed" || item.status === "unassigned") || !item.category) continue;
      try {
        await categorizeFile(item.oldPath, item.category);
        updatedItems[i] = { ...item, status: "moved" as const };
        moved++;
      } catch (e) {
        const detail = e instanceof Error ? e.message : String(e);
        updatedItems[i] = { ...item, status: "failed" as const, error: detail };
      }
      movedIndex++;
      setMessages((prev) =>
        prev.map((m) =>
          m.id === messageId && m.toolMeta?.kind === "bulk_categorize"
            ? {
                ...m,
                toolMeta: { ...m.toolMeta, items: [...updatedItems], progress: { current: movedIndex, total: toMove.length } },
              }
            : m
        )
      );
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.toolMeta?.kind === "bulk_categorize"
          ? {
              ...m,
              content: `Bulk done — ${moved}/${toMove.length} moved`,
              toolMeta: { ...m.toolMeta, items: [...updatedItems], phase: "done" as const },
            }
          : m
      )
    );
    setRenamingId(null);

    const summary: Message = {
      id: `s-${Date.now()}`,
      role: "assistant",
      content: `Bulk categorize completed — ${moved}/${toMove.length} files moved successfully.`,
      timestamp: nowTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, summary]);
  };

  const handleBulkCancel = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId &&
        (m.toolMeta?.kind === "bulk_rename" || m.toolMeta?.kind === "bulk_categorize") &&
        m.toolMeta.phase === "preview"
          ? { ...m, content: "Bulk cancelled.", toolMeta: { ...m.toolMeta, phase: "done" as const } }
          : m
      )
    );
    const infoMsg: Message = {
      id: `s-${Date.now()}`,
      role: "system",
      content: "Bulk cancelled.",
      timestamp: nowTime(),
      status: "sent",
    };
    setMessages((prev) => [...prev, infoMsg]);
  };

  const playMessageAudio = async (msg: Message) => {
    const cached = audioCache[msg.id];
    if (cached) {
      setAudioPlayingId(msg.id);
      return;
    }
    if (!msg.serverChatId || !msg.audioId) return;
    setAudioLoadingId(msg.id);
    try {
      const res = await fetch(getAudioUrl(msg.serverChatId, msg.audioId));
      if (!res.ok) throw new Error(`Error ${res.status}`);
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      cacheAudioUrl(msg.id, url);
      if (activeChatIdRef.current !== msg.serverChatId) return;
      setAudioPlayingId(msg.id);
    } catch (e) {
      const detail = e instanceof Error ? e.message : "Unknown error";
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: detail,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
    } finally {
      setAudioLoadingId(null);
    }
  };

  const pauseMessageAudio = () => {
    setAudioPlayingId(null);
  };

  const handleAudioEnded = (msg: Message) => {
    setAudioPlayingId((prev) => (prev === msg.id ? null : prev));
  };

  const generateMessageAudio = async (msg: Message) => {
    if (!msg.serverChatId) return;
    setAudioLoadingId(msg.id);
    try {
      const voice = voiceForSend;
      const result = await requestMessageAudio(
        msg.serverChatId,
        msg.id,
        selectedProfileId ? undefined : voice || undefined,
        selectedProfileId ?? undefined
      );
      const url = base64ToUrl(result.audio_base64, result.mime_type);
      if (!url) throw new Error("Unexpected server response");
      cacheAudioUrl(msg.id, url);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, audioId: result.audio.id } : m))
      );
      setAudioPlayingId(msg.id);
    } catch (e) {
      const detail = e instanceof Error ? e.message : "Unknown error";
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: detail,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
    } finally {
      setAudioLoadingId(null);
    }
  };

  const regenerateMessageAudio = async (msg: Message) => {
    if (!msg.serverChatId) return;
    setAudioPlayingId((prev) => (prev === msg.id ? null : prev));
    setAudioLoadingId(msg.id);
    try {
      if (msg.audioId) {
        try {
          await deleteMessageAudio(msg.serverChatId, msg.id);
        } catch {
          // The POST below is the source of truth; a stale delete just falls through.
        }
      }
      const stale = audioCache[msg.id];
      if (stale) {
        cachedUrlsRef.current.delete(stale);
        URL.revokeObjectURL(stale);
        setAudioCache((prev) => {
          if (!(msg.id in prev)) return prev;
          const next = { ...prev };
          delete next[msg.id];
          return next;
        });
      }
      const voice = voiceForSend;
      const result = await requestMessageAudio(
        msg.serverChatId,
        msg.id,
        selectedProfileId ? undefined : voice || undefined,
        selectedProfileId ?? undefined
      );
      const url = base64ToUrl(result.audio_base64, result.mime_type);
      if (!url) throw new Error("Unexpected server response");
      cacheAudioUrl(msg.id, url);
      setMessages((prev) =>
        prev.map((m) => (m.id === msg.id ? { ...m, audioId: result.audio.id } : m))
      );
      if (activeChatIdRef.current !== msg.serverChatId) return;
      setAudioPlayingId(msg.id);
    } catch (e) {
      const detail = e instanceof Error ? e.message : "Unknown error";
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: detail,
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
    } finally {
      setAudioLoadingId(null);
    }
  };

  return (
    <div className="flex h-[100dvh] flex-1 flex-col bg-zinc-950">
      <ChatMessages
        messages={messages}
        isLoading={isLoading}
        isStreaming={streamingId !== null}
        historyLoading={historyLoading}
        renamingId={renamingId}
        audioCache={audioCache}
        audioLoadingId={audioLoadingId}
        audioPlayingId={audioPlayingId}
        audioDisabled={!isTtsEnabled}
        avatarProfile={activeProfile}
        onPlayRequest={(m) => void playMessageAudio(m)}
        onPauseRequest={() => pauseMessageAudio()}
        onGenerateAudio={(m) => void generateMessageAudio(m)}
        onRegenerateAudio={(m) => void regenerateMessageAudio(m)}
        onAudioEnded={(m) => handleAudioEnded(m)}
        onRenameConfirm={handleRenameConfirm}
        onRenameCancel={handleRenameCancel}
        onCategorizeConfirm={handleCategorizeConfirm}
        onCategorizeCancel={handleCategorizeCancel}
        onBulkApply={handleBulkApply}
        onBulkCategorizeApply={handleBulkCategorizeApply}
        onBulkCancel={handleBulkCancel}
      />
      <ChatInput
        onSend={handleSend}
        onBulkSend={handleBulkSend}
        disabled={isLoading || renamingId !== null}
        models={models}
        selectedModel={selectedModel}
        onModelChange={setSelectedModel}
        isTtsEnabled={isTtsEnabled}
        onTtsToggle={() => setIsTtsEnabled((v) => !v)}
        voiceLabel={voiceLabel}
        voiceFull={voiceFull}
        onVoiceOpen={() => setVoiceOpen(true)}
        isStreaming={streamingId !== null}
        onStop={handleStop}
      />
      <VoiceDialog
        open={voiceOpen}
        categories={voices}
        selections={voiceSelections}
          onChange={(id, val) => handleDesignChange(id, val)}
          profiles={voiceProfiles}
          selectedProfileId={selectedProfileId}
          onProfileSelect={(id) => handleProfileSelect(id)}
          onProfilesChanged={(profiles, selectedId) => handleProfilesChanged(profiles, selectedId)}
          onClose={() => setVoiceOpen(false)}
          onClearAll={() => clearAllVoices()}
      />
    </div>
  );
}
