import { useState } from "react";
import type { Message } from "../../types/chat";
import { postChat } from "../../services/chat";
import { getExistingFilesCsv, renameFile } from "../../services/fs";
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

    // Client validation: @tool_rename requires a document (docs/TOOLS.md)
    if (isRename && (!file || fileKind !== "document")) {
      const systemMsg: Message = {
        id: `s-${Date.now()}`,
        role: "system",
        content: "Mention @tool_rename requires a document attachment. Please attach a .txt, .pdf or .docx file via the + button.",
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

  const handleRenameConfirm = async (messageId: string) => {
    const target = messages.find((m) => m.id === messageId);
    if (!target?.toolMeta || target.toolMeta.sentinel) return;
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

  return (
    <div className="flex h-[100dvh] flex-1 flex-col bg-zinc-950">
      <ChatMessages
        messages={messages}
        isLoading={isLoading}
        renamingId={renamingId}
        onRenameConfirm={handleRenameConfirm}
        onRenameCancel={handleRenameCancel}
      />
      <ChatInput onSend={handleSend} disabled={isLoading || renamingId !== null} />
    </div>
  );
}
