import { useEffect, useState } from "react";
import { AlertTriangle, Bot, ExternalLink, FileText, Image as ImageIcon, X } from "lucide-react";
import { openPath } from "@tauri-apps/plugin-opener";
import type { Message } from "../../types/chat";
import MarkdownBubble from "./MarkdownBubble";
import MessagePlayer from "./MessagePlayer";
import { getProfileImageUrl, type VoiceProfile } from "../../services/voiceProfiles";

interface Props {
  message: Message;
  audioSrc?: string | null;
  audioDisabled?: boolean;
  audioLoading?: boolean;
  audioPlaying?: boolean;
  onPlayRequest?: (message: Message) => void;
  onPauseRequest?: (message: Message) => void;
  onGenerateAudio?: (message: Message) => void;
  onRegenerateAudio?: (message: Message) => void;
  onAudioEnded?: (message: Message) => void;
  avatarProfile?: VoiceProfile | null;
}

export default function ChatMessage({
  message,
  audioSrc,
  audioDisabled,
  audioLoading,
  audioPlaying,
  onPlayRequest,
  onPauseRequest,
  onGenerateAudio,
  onRegenerateAudio,
  onAudioEnded,
  avatarProfile,
}: Props) {
  const isUser = message.role === "user";
  const isSystem = message.role === "system";
  const [fullscreen, setFullscreen] = useState<string | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [avatarProfile?.id]);

  // Volatile cache: keep blob: URLs alive while bubble is visible.
  // Do NOT revoke on React.StrictMode remount — that would invalidate the preview.
  // URLs are revoked only when the message is truly removed (ChatContainer unmount) or on page unload.
  // For 1-image-per-bubble the RAM cost is negligible and avoids the early-revoke bug.

  const handleOpenDocument = async (path?: string, name?: string) => {
    if (!path) {
      // No real path (fallback file input) — cannot open externally
      alert(`No local path for "${name ?? "document"}". Re-attach it via + → Document (native dialog) to open it with the system viewer.`);
      return;
    }
    try {
      await openPath(path);
    } catch (e) {
      const detail = e instanceof Error ? e.message : String(e);
      alert(`Could not open "${name ?? path}": ${detail}`);
    }
  };

  // Close fullscreen on Escape
  useEffect(() => {
    if (!fullscreen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(null);
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [fullscreen]);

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
    <>
      <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
        <div className={`flex gap-3 ${isUser ? "max-w-[75%] flex-row-reverse" : "w-full flex-row"}`}>
          {/* Avatar — only for AI, shows selected voice — shifted left to align text with input border */}
          {!isUser && (
            <div className="relative -ml-8 shrink-0 sm:-ml-10" aria-hidden>
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-700">
                {avatarProfile && avatarProfile.has_image && !avatarFailed ? (
                  <img
                    src={getProfileImageUrl(avatarProfile.id)}
                    alt={avatarProfile.name}
                    className="h-full w-full object-cover"
                    onError={() => setAvatarFailed(true)}
                  />
                ) : (
                  <Bot className="h-8 w-8 shrink-0 text-zinc-200" />
                )}
              </div>
              {message.status === "sending" && !message.content && (
                <span className="absolute -inset-1 animate-spin rounded-full border-2 border-transparent border-t-zinc-200" />
              )}
            </div>
          )}

          {/* User keeps bubble (now dark), assistant is full-width without bubble */}
          <div
            className={
              isUser
                ? `rounded-md rounded-br-none border border-zinc-700/50 bg-zinc-800 px-4 py-2.5 text-sm leading-relaxed text-zinc-100 shadow-sm ${message.status === "sending" ? "opacity-70" : ""}`
                : `min-w-0 flex-1 py-1 text-sm leading-relaxed text-zinc-100 ${message.status === "sending" ? "opacity-70" : ""}`
            }
          >
            {/* Attachments — local preview while sending, server URL once persisted */}
            {message.attachments && message.attachments.length > 0 && (
              <div className="mb-2 flex flex-col gap-2">
                {message.attachments.map((a, i) => {
                  const imgSrc = a.previewUrl ?? a.url;
                  return (
                  <div key={i}>
                    {a.type === "image" && imgSrc ? (
                      <div className="flex justify-center">
                        <button
                          type="button"
                          onClick={() => setFullscreen(imgSrc)}
                          className="block overflow-hidden rounded-none border border-zinc-200 focus:outline-none"
                          aria-label={`View ${a.name} fullscreen`}
                        >
                          <img
                            src={imgSrc}
                            alt={a.name}
                            className="max-h-64 max-w-[260px] cursor-pointer object-cover"
                            loading="lazy"
                            onError={(e) => {
                              (e.currentTarget as HTMLImageElement).style.display = "none";
                            }}
                          />
                        </button>
                      </div>
                    ) : a.type === "document" && (a.path || a.url) ? (
                      a.path ? (
                      <button
                        type="button"
                        onClick={() => handleOpenDocument(a.path, a.name)}
                        className={`flex max-w-[260px] items-center gap-2 rounded-lg border bg-zinc-50 px-3 py-2 text-left hover:bg-zinc-100 focus:outline-none ${
                          isUser ? "border-zinc-200 text-zinc-700" : "border-zinc-700 bg-zinc-700 text-zinc-200"
                        }`}
                        aria-label={`Open ${a.name} in system viewer`}
                        title={a.path ?? a.name}
                      >
                        <FileText className="h-5 w-5 shrink-0 text-zinc-500" />
                        <span className="truncate text-xs font-medium">{a.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </button>
                      ) : (
                      <a
                        href={a.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex max-w-[260px] items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-left text-zinc-700 hover:bg-zinc-100 focus:outline-none"
                        aria-label={`Download ${a.name}`}
                        title={a.name}
                      >
                        <FileText className="h-5 w-5 shrink-0 text-zinc-500" />
                        <span className="truncate text-xs font-medium">{a.name}</span>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                      </a>
                      )
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-zinc-700 px-2.5 py-1 text-[11px] text-zinc-200">
                        {a.type === "image" ? <ImageIcon className="h-4 w-4" /> : <FileText className="h-4 w-4" />} {a.name}
                      </span>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
            {isUser ? (
              <p className="whitespace-pre-wrap break-words">{message.content}</p>
            ) : (
              <MarkdownBubble content={message.content} />
            )}
            <div className="mt-1 flex items-center gap-2">
              {message.timestamp && (
                <span className="text-[11px] text-zinc-400">{message.timestamp}</span>
              )}
              {!isUser && message.durationMs !== undefined && (
                <span className="text-[11px] text-zinc-500">
                  {(message.durationMs / 1000).toFixed(2)}s
                </span>
              )}
              {message.status === "sending" && (
                <span className="text-[11px] text-zinc-400">Sending…</span>
              )}
            </div>
            {!isUser && message.serverChatId && (
              <>
                <div className="my-2 border-t border-zinc-700/60" aria-hidden="true" />
                <MessagePlayer
                  src={audioSrc ?? null}
                  canPlay={Boolean(audioSrc || message.audioId)}
                  disabled={Boolean(audioDisabled)}
                  loading={Boolean(audioLoading)}
                  needsGeneration={!audioSrc && !message.audioId}
                  playing={Boolean(audioPlaying)}
                  onPlayRequest={() => onPlayRequest?.(message)}
                  onPauseRequest={() => onPauseRequest?.(message)}
                  onGenerate={() => onGenerateAudio?.(message)}
                  onRegenerate={() => onRegenerateAudio?.(message)}
                  onEnded={() => onAudioEnded?.(message)}
                />
              </>
            )}
          </div>
        </div>
      </div>

      {/* Fullscreen native overlay for image */}
      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setFullscreen(null)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setFullscreen(null)}
            className="absolute right-4 top-4 rounded-full bg-zinc-800 p-2 text-white hover:bg-zinc-700"
            aria-label="Close fullscreen"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={fullscreen}
            alt="Fullscreen"
            className="max-h-[90vh] max-w-[90vw] object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </>
  );
}
