import { useState } from "react";
import type { Message } from "../../types/chat";
import { postChat } from "../../services/chat";
import ChatInput from "./ChatInput";
import ChatMessages from "./ChatMessages";

// Helper to format current time as HH:MM
function nowTime(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

interface Props {
  onLoadingChange?: (loading: boolean) => void;
}

export default function ChatContainer({ onLoadingChange }: Props) {
  // Start empty — welcome placeholder is shown until the first message is sent
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Notify parent (App/Sidebar) about loading status
  const setLoading = (value: boolean) => {
    setIsLoading(value);
    onLoadingChange?.(value);
  };

  const handleSend = async (
    text: string,
    file: File | null,
    fileKind: "document" | "image" | null
  ) => {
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
      const result = await postChat({
        message: text,
        document: fileKind === "document" ? file : null,
        image: fileKind === "image" ? file : null,
      });

      let assistantContent: string;
      if ("response" in result) {
        assistantContent = result.response;
      } else if ("new_name" in result) {
        // Tools are not yet applied on the frontend — show informational message
        assistantContent = `Tool @tool_rename → new_name: ${result.new_name} (tools not yet applied on the frontend)`;
      } else if ("category" in result) {
        assistantContent = `Tool @tool_categorize → category: ${result.category} (tools not yet applied)`;
      } else {
        assistantContent = "Empty response from server";
      }

      const assistantMsg: Message = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: assistantContent,
        timestamp: nowTime(),
        status: "sent",
      };
      setMessages((prev) => [...prev, assistantMsg]);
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

  return (
    <div className="flex h-[100dvh] flex-1 flex-col bg-zinc-950">
      <ChatMessages messages={messages} isLoading={isLoading} />
      <ChatInput onSend={handleSend} disabled={isLoading} />
    </div>
  );
}
