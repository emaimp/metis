import { useState } from "react";
import type { BulkRenameItem, Message } from "../../types/chat";
import { postChat } from "../../services/chat";
import { fileFromPath, getExistingFilesCsv, renameFile } from "../../services/fs";
import ChatInput from "./ChatInput";
import ChatMessages from "./ChatMessages";

// Helper to format current time as HH:MM
function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : "";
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
}

export default function ChatContainer({ onLoadingChange }: Props) {
  // Start empty — welcome placeholder is shown until the first message is sent
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);

  // Notify parent (App/Sidebar) about loading status
  const setLoading = (value: boolean) => {
    setIsLoading(value);
    onLoadingChange?.(value);
  };

  const handleSend = async (
    text: string,
    file: File | null,
    fileKind: "document" | "image" | null,
    filePath?: string | null
  ) => {
    const isRename = text.includes("@tool_rename");

    // Client validation: @tool_rename requires an attachment (document or image)
    if (isRename && !file) {
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Mention @tool_rename requires a file attachment. Please attach a document (.txt, .pdf, .docx) or image (.png, .jpg, .jpeg, .gif, .webp, .bmp) via the + button.",
        timestamp: nowTime(),
        status: "error",
      };
      setMessages((prev) => [...prev, systemMsg]);
      return;
    }

    // Create user message with optional attachment chip
    const userMsg: Message = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
      timestamp: nowTime(),
      status: "sent",
      attachments: file && fileKind ? [{ name: file.name, type: fileKind }] : undefined,
    };

    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      let existingFiles: string | undefined;
      if (isRename && file) {
        const ext = getExtension(file.name);
        const dir = filePath ? getDirFromPath(filePath) : "";
        if (dir) {
          existingFiles = await getExistingFilesCsv(dir, ext);
        }
      }

      const result = await postChat({
        message: text,
        document: fileKind === "document" ? file : null,
        image: fileKind === "image" ? file : null,
        existingFiles,
      });

      if ("response" in result) {
        const assistantMsg: Message = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: result.response,
          timestamp: nowTime(),
          status: "sent",
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } else if ("new_name" in result) {
        const isSentinel = result.new_name === "unassigned";
        const extension = file ? getExtension(file.name) : undefined;
        const assistantMsg: Message = {
          id: `a-${Date.now()}`,
          role: "assistant",
          // For sentinel, content is not shown separately — card handles it
          // For valid rename, show a short intro; card shows the action
          content: isSentinel
            ? "Analysis completed — not enough information to propose a name."
            : `Proposed new name: ${result.new_name}${extension ? `.${extension}` : ""}`,
          timestamp: nowTime(),
          status: "sent",
          toolMeta: {
            kind: "rename",
            oldPath: filePath ?? undefined,
            oldName: file?.name,
            newName: result.new_name,
            extension,
            sentinel: isSentinel,
          },
        };
        setMessages((prev) => [...prev, assistantMsg]);
      } else if ("category" in result) {
        const assistantMsg: Message = {
          id: `a-${Date.now()}`,
          role: "assistant",
          content: `Tool @tool_categorize → category: ${result.category} (not yet applied)`,
          timestamp: nowTime(),
          status: "sent",
        };
        setMessages((prev) => [...prev, assistantMsg]);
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
      // Show inline system bubble in red (per requirements)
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

  // Bulk: same @tool_rename instruction applied sequentially to each file
  const handleBulkSend = async (text: string, paths: string[], dir: string) => {
    if (!text.includes("@tool_rename")) {
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Bulk selection requires @tool_rename. Type @tool_rename with an instruction (e.g. @tool_rename usa formato fecha_nombre).",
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
    const initialItems: BulkRenameItem[] = paths.map((p) => {
      const name = p.split(/[/\\]/).pop() ?? p;
      return { oldPath: p, oldName: name, extension: getExtension(name), status: "failed" as const, error: "pending" };
    });

    const bulkMsg: Message = {
      id: bulkId,
      role: "assistant",
      content: `Analyzing ${paths.length} files with @tool_rename...`,
      timestamp: nowTime(),
      status: "sent",
      toolMeta: {
        kind: "bulk_rename",
        dir,
        instruction: text,
        items: initialItems,
        phase: "proposing",
        progress: { current: 0, total: paths.length },
      },
    };
    setMessages((prev) => [...prev, bulkMsg]);
    setLoading(true);

    const results: BulkRenameItem[] = [];

    for (let i = 0; i < paths.length; i++) {
      const path = paths[i];
      const name = path.split(/[/\\]/).pop() ?? path;
      const ext = getExtension(name);
      const fileDir = getDirFromPath(path) || dir;

      // Update progress
      setMessages((prev) =>
        prev.map((m) =>
          m.id === bulkId && m.toolMeta?.kind === "bulk_rename"
            ? { ...m, toolMeta: { ...m.toolMeta, progress: { current: i, total: paths.length } } }
            : m
        )
      );

      try {
        const existingFiles = fileDir ? await getExistingFilesCsv(fileDir, ext) : undefined;
        const file = await fileFromPath(path);
        const opts = isImageExt(ext) ? { image: file } : { document: file };
        const result = await postChat({
          message: text,
          existingFiles,
          ...opts,
        });

        if ("new_name" in result) {
          if (result.new_name === "unassigned") {
            results.push({ oldPath: path, oldName: name, extension: ext, status: "unassigned" });
          } else {
            results.push({ oldPath: path, oldName: name, extension: ext, newName: result.new_name, status: "proposed" });
          }
        } else if ("response" in result) {
          results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: "Unexpected response (no new_name)" });
        } else {
          results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: "Unexpected server response" });
        }
      } catch (e) {
        const detail = e instanceof Error ? e.message : String(e);
        results.push({ oldPath: path, oldName: name, extension: ext, status: "failed", error: detail });
      }

      // Incrementally update preview table
      const snapshot = [...results];
      // Fill remaining as pending placeholder for display
      const displayItems: BulkRenameItem[] = paths.map((p, idx) => {
        if (idx < snapshot.length) return snapshot[idx];
        const n = p.split(/[/\\]/).pop() ?? p;
        return { oldPath: p, oldName: n, extension: getExtension(n), status: "failed" as const, error: "pending" };
      });
      setMessages((prev) =>
        prev.map((m) =>
          m.id === bulkId && m.toolMeta?.kind === "bulk_rename"
            ? { ...m, toolMeta: { ...m.toolMeta, items: displayItems, progress: { current: i + 1, total: paths.length } } }
            : m
        )
      );
    }

    // Finalize to preview phase — user must press Apply All
    setMessages((prev) =>
      prev.map((m) =>
        m.id === bulkId && m.toolMeta?.kind === "bulk_rename"
          ? {
              ...m,
              content: `Proposed ${results.filter((r) => r.status === "proposed").length}/${paths.length} renames — review and Apply All`,
              toolMeta: { ...m.toolMeta, items: results, phase: "preview" as const, progress: { current: paths.length, total: paths.length } },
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
    // Optionally mark the tool card as dismissed — keep as is for history
    void messageId;
  };

  const handleBulkApply = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.kind !== "bulk_rename") return;
    if (target.toolMeta.phase === "applying" || target.toolMeta.phase === "done") return;

    const toRename = target.toolMeta.items.filter((i) => i.status === "proposed" && i.newName);
    if (toRename.length === 0) return;

    setRenamingId(messageId);
    // Mark as applying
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

  const handleBulkCancel = (messageId: string) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.toolMeta?.kind === "bulk_rename" && m.toolMeta.phase === "preview"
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

  return (
    <div className="flex h-[100dvh] flex-1 flex-col bg-zinc-950">
      <ChatMessages
        messages={messages}
        isLoading={isLoading}
        renamingId={renamingId}
        onRenameConfirm={handleRenameConfirm}
        onRenameCancel={handleRenameCancel}
        onBulkApply={handleBulkApply}
        onBulkCancel={handleBulkCancel}
      />
      <ChatInput onSend={handleSend} onBulkSend={handleBulkSend} disabled={isLoading || renamingId !== null} />
    </div>
  );
}
