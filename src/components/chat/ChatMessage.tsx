import { AlertTriangle, FileText, Image as ImageIcon } from "lucide-react";
import type { Message } from "../../types/chat";

interface Props {
  message: Message;
}

export default function ChatMessage({ message }: Props) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";

  // System bubble — inline red error per requirements
  if (isSystem) {
    return (
      <div className="flex w-full justify-center">
        <div className="max-w-[85%] rounded-xl border border-red-900/50 bg-red-950/60 px-4 py-2.5 text-sm leading-relaxed text-red-200">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
            <p className="whitespace-pre-wrap">{message.content}</p>
          </div>
          {message.timestamp && (
            <span className="mt-1 block text-[11px] text-red-300/60">{message.timestamp}</span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`flex max-w-[75%] gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
        {/* Avatar */}
        <div
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
            isUser
              ? "bg-white text-zinc-900"
              : "bg-zinc-800 text-zinc-100 border border-zinc-700"
          }`}
          aria-hidden
        >
          {isUser ? "You" : "AI"}
        </div>

        {/* Bubble */}
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed shadow-sm ${
            isUser
              ? "rounded-br-md bg-white text-zinc-900"
              : "rounded-bl-md bg-zinc-800 text-zinc-100 border border-zinc-700/50"
          } ${message.status === "sending" ? "opacity-70" : ""}`}
        >
          {/* Attachment chips */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1.5">
              {message.attachments.map((a, i) => (
                <span
                  key={i}
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] ${
                    isUser ? "bg-zinc-100 text-zinc-700" : "bg-zinc-700 text-zinc-200"
                  }`}
                >
                  {a.type === "image" ? <ImageIcon className="h-3 w-3" /> : <FileText className="h-3 w-3" />} {a.name}
                </span>
              ))}
            </div>
          )}
          <p className="whitespace-pre-wrap">{message.content}</p>
          <div className="mt-1 flex items-center gap-2">
            {message.timestamp && (
              <span className={`text-[11px] ${isUser ? "text-zinc-500" : "text-zinc-400"}`}>
                {message.timestamp}
              </span>
            )}
            {message.status === "sending" && (
              <span className="text-[11px] text-zinc-400">Sending…</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
