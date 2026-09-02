import { useEffect, useRef } from "react";
import type { Message } from "../../types/chat";
import ChatMessage from "./ChatMessage";
import WelcomePlaceholder from "./WelcomePlaceholder";
import ToolRenameCard from "./ToolRenameCard";

interface Props {
  messages: Message[];
  isLoading?: boolean;
  renamingId?: string | null;
  onRenameConfirm?: (id: string) => void;
  onRenameCancel?: (id: string) => void;
}

// Animated typing indicator while waiting for the assistant
function TypingIndicator() {
  return (
    <div className="flex w-full justify-start">
      <div className="flex max-w-[75%] gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-700 bg-zinc-800 text-xs font-semibold text-zinc-100">
          AI
        </div>
        <div className="rounded-2xl rounded-bl-md border border-zinc-700/50 bg-zinc-800 px-4 py-3">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.3s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400 [animation-delay:-0.15s]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-zinc-400" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChatMessages({ messages, isLoading, renamingId, onRenameConfirm, onRenameCancel }: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Centered welcome invite — disappears once chatting starts
  if (messages.length === 0 && !isLoading) {
    return <WelcomePlaceholder />;
  }

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-6 sm:px-6">
        {messages.map((m) => (
          <div key={m.id} className="flex flex-col gap-2">
            <ChatMessage message={m} />
            {/* Tool card — shown below the assistant bubble for rename results */}
            {m.toolMeta?.kind === "rename" && (
              <div className="ml-11 max-w-[75%]">
                <ToolRenameCard
                  oldName={m.toolMeta.oldName}
                  newName={m.toolMeta.newName ?? ""}
                  extension={m.toolMeta.extension}
                  sentinel={m.toolMeta.sentinel}
                  loading={renamingId === m.id}
                  onConfirm={() => onRenameConfirm?.(m.id)}
                  onCancel={() => onRenameCancel?.(m.id)}
                />
              </div>
            )}
          </div>
        ))}
        {isLoading && <TypingIndicator />}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
