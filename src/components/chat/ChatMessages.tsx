import { useEffect, useRef } from "react";
import { Bot } from "lucide-react";
import type { Message } from "../../types/chat";
import ChatMessage from "./ChatMessage";
import WelcomePlaceholder from "./WelcomePlaceholder";
import ToolRenameCard from "./ToolRenameCard";
import ToolCategorizeCard from "./ToolCategorizeCard";
import BulkRenamePreview from "./BulkRenamePreview";
import BulkCategorizePreview from "./BulkCategorizePreview";
import { getProfileImageUrl, type VoiceProfile } from "../../services/voiceProfiles";

interface Props {
  messages: Message[];
  isLoading?: boolean;
  historyLoading?: boolean;
  renamingId?: string | null;
  audioCache?: Record<string, string>;
  audioLoadingId?: string | null;
  audioPlayingId?: string | null;
  audioDisabled?: boolean;
  avatarProfile?: VoiceProfile | null;
  onPlayRequest?: (message: Message) => void;
  onPauseRequest?: (message: Message) => void;
  onGenerateAudio?: (message: Message) => void;
  onRegenerateAudio?: (message: Message) => void;
  onAudioEnded?: (message: Message) => void;
  onRenameConfirm?: (id: string) => void;
  onRenameCancel?: (id: string) => void;
  onCategorizeConfirm?: (id: string) => void;
  onCategorizeCancel?: (id: string) => void;
  onBulkApply?: (id: string) => void;
  onBulkCategorizeApply?: (id: string) => void;
  onBulkCancel?: (id: string) => void;
}

// Neutral placeholders while a different chat history loads
function HistorySkeleton() {
  return (
    <div className="flex-1 overflow-y-auto bg-zinc-950" aria-label="Loading chat">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-3 py-6 sm:px-4">
        <div className="flex w-full justify-end">
          <div className="h-10 w-2/5 animate-pulse rounded-2xl rounded-br-none bg-zinc-900" />
        </div>
        <div className="flex w-full justify-start">
          <div className="h-16 w-3/5 animate-pulse rounded-2xl rounded-bl-none bg-zinc-900" />
        </div>
        <div className="flex w-full justify-end">
          <div className="h-10 w-1/3 animate-pulse rounded-2xl rounded-br-none bg-zinc-900" />
        </div>
      </div>
    </div>
  );
}
// Animated typing indicator while waiting for the assistant
function TypingIndicator({ avatarProfile }: { avatarProfile?: VoiceProfile | null }) {
  return (
    <div className="flex w-full justify-start">
      <div className="flex w-full gap-3">
        <div className="flex h-12 w-12 shrink-0 -ml-8 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-700 sm:-ml-10">
          {avatarProfile && avatarProfile.has_image ? (
            <img
              src={getProfileImageUrl(avatarProfile.id)}
              alt={avatarProfile.name}
              className="h-full w-full object-cover"
            />
          ) : (
            <Bot className="h-8 w-8 shrink-0 text-zinc-200" />
          )}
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

export default function ChatMessages({
  messages,
  isLoading,
  historyLoading,
  renamingId,
  audioCache,
  audioLoadingId,
  audioPlayingId,
  audioDisabled,
  avatarProfile,
  onPlayRequest,
  onPauseRequest,
  onGenerateAudio,
  onRegenerateAudio,
  onAudioEnded,
  onRenameConfirm,
  onRenameCancel,
  onCategorizeConfirm,
  onCategorizeCancel,
  onBulkApply,
  onBulkCategorizeApply,
  onBulkCancel,
}: Props) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const lastMessagesChangeRef = useRef(0);

  const scrollToBottom = (behavior: ScrollBehavior) => {
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  };

  // Auto-scroll to the latest message
  useEffect(() => {
    if (historyLoading) return;
    lastMessagesChangeRef.current = Date.now();
    scrollToBottom("smooth");
  }, [messages, isLoading, historyLoading]);

  // Images expand the layout after loading — re-run the animation toward the real bottom
  const handleImagesLoaded = () => {
    if (historyLoading) return;
    if (Date.now() - lastMessagesChangeRef.current > 1500) return;
    scrollToBottom("smooth");
  };

  // Switching chats shows neutral skeletons — typing is only for real generation
  if (historyLoading) {
    return <HistorySkeleton />;
  }

  // Centered welcome invite — disappears once chatting starts
  if (messages.length === 0 && !isLoading) {
    return <WelcomePlaceholder />;
  }

  return (
    <div className="flex-1 overflow-y-auto overflow-x-visible bg-zinc-950" onLoadCapture={handleImagesLoaded}>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-3 py-6 sm:px-4">
        {messages.map((m) => (
          <div key={m.id} className="flex flex-col gap-2">
            <ChatMessage
              message={m}
              audioSrc={audioCache ? audioCache[m.id] : undefined}
              audioDisabled={audioDisabled}
              audioLoading={audioLoadingId === m.id}
              audioPlaying={audioPlayingId === m.id}
              onPlayRequest={onPlayRequest}
              onPauseRequest={onPauseRequest}
              onGenerateAudio={onGenerateAudio}
              onRegenerateAudio={onRegenerateAudio}
              onAudioEnded={onAudioEnded}
              avatarProfile={avatarProfile}
            />
            {/* Single rename card */}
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
            {/* Single categorize card */}
            {m.toolMeta?.kind === "categorize" && (
              <div className="ml-11 max-w-[75%]">
                <ToolCategorizeCard
                  oldName={m.toolMeta.oldName}
                  category={m.toolMeta.category ?? ""}
                  sentinel={m.toolMeta.sentinel}
                  loading={renamingId === m.id}
                  onConfirm={() => onCategorizeConfirm?.(m.id)}
                  onCancel={() => onCategorizeCancel?.(m.id)}
                />
              </div>
            )}
            {/* Bulk rename preview */}
            {m.toolMeta?.kind === "bulk_rename" && (
              <div className="ml-11 max-w-[90%]">
                <BulkRenamePreview
                  items={m.toolMeta.items}
                  dir={m.toolMeta.dir}
                  phase={m.toolMeta.phase}
                  progress={m.toolMeta.progress}
                  applying={renamingId === m.id}
                  onApplyAll={() => onBulkApply?.(m.id)}
                  onCancel={() => onBulkCancel?.(m.id)}
                />
              </div>
            )}
            {/* Bulk categorize preview */}
            {m.toolMeta?.kind === "bulk_categorize" && (
              <div className="ml-11 max-w-[90%]">
                <BulkCategorizePreview
                  items={m.toolMeta.items}
                  dir={m.toolMeta.dir}
                  phase={m.toolMeta.phase}
                  progress={m.toolMeta.progress}
                  applying={renamingId === m.id}
                  onApplyAll={() => onBulkCategorizeApply?.(m.id)}
                  onCancel={() => onBulkCancel?.(m.id)}
                />
              </div>
            )}
          </div>
        ))}
        {isLoading && <TypingIndicator avatarProfile={avatarProfile} />}
        <div ref={bottomRef} />
      </div>
    </div>
  );
}
