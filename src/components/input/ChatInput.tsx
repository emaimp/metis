import { Send, Square } from "lucide-react";
import { useChatInput } from "../../hooks/useChatInput";
import ChatFilePreview from "./ChatFilePreview";
import ChatModelSelector from "./ChatModelSelector";
import ChatTextarea from "./ChatTextarea";
import ChatUploadMenu from "./ChatUploadMenu";
import ChatVoiceGroup from "./ChatVoiceGroup";
import { DOC_ACCEPT, IMAGE_ACCEPT } from "./inputUtils";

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
  isStreaming?: boolean;
  onStop?: () => void;
}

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
  isStreaming = false,
  onStop,
}: Props) {
  const {
    value,
    file,
    fileKind,
    bulkPaths,
    bulkDir,
    error,
    setError,
    menuOpen,
    setMenuOpen,
    mentionOpen,
    mentionQuery,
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
  } = useChatInput({ disabled, selectedModel, onSend, onBulkSend });

  return (
    <div className="shrink-0 border-t border-zinc-800 bg-zinc-950 p-3 sm:p-4">
      <div className="mx-auto max-w-3xl">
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

        <div className="relative">
          <ChatFilePreview
            file={file}
            fileKind={fileKind}
            bulkPaths={bulkPaths}
            bulkDir={bulkDir}
            hasBulk={hasBulk}
            mentionOpen={mentionOpen}
            mentionQuery={mentionQuery}
            mentionRef={mentionRef}
            onSelectMention={handleSelectMention}
            onCloseMention={() => setMenuOpen(false)}
            onClearBulk={clearBulk}
            onClearSingle={clearSingle}
            onClearError={() => setError(null)}
          />

          <div
            className={`relative flex flex-col border bg-zinc-900 px-3 py-2 shadow-sm focus-within:border-zinc-600 ${
              mentionOpen || (hasBulk && bulkDir) || (file && !hasBulk) ? "rounded-none border-zinc-700" : "rounded-none border-zinc-800"
            }`}
          >
            <ChatTextarea
              value={value}
              disabled={disabled}
              textareaRef={textareaRef}
              highlightRef={highlightRef}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              onSelect={handleSelect}
              onScroll={handleScroll}
            />

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-1.5">
                <ChatUploadMenu
                  disabled={disabled}
                  menuOpen={menuOpen}
                  onToggle={() => setMenuOpen((o) => !o)}
                  onPickDocument={() => void handlePickDocumentNative()}
                  onPickImage={() => void handlePickImageNative()}
                  onPickFolder={() => void handlePickFolderNative()}
                  menuRef={menuRef}
                />
                <ChatVoiceGroup
                  disabled={disabled}
                  isTtsEnabled={isTtsEnabled}
                  voiceLabel={voiceLabel}
                  voiceFull={voiceFull}
                  onTtsToggle={onTtsToggle}
                  onVoiceOpen={onVoiceOpen}
                />
              </div>

              <div className="flex items-center gap-2">
                <ChatModelSelector
                  disabled={disabled}
                  models={models}
                  selectedModel={selectedModel}
                  onModelChange={onModelChange}
                  modelMenuOpen={modelMenuOpen}
                  setModelMenuOpen={setModelMenuOpen}
                  modelRef={modelRef}
                />

                <button
                  type="button"
                  onClick={isStreaming ? onStop : handleSend}
                  disabled={isStreaming ? false : !canSend}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-none bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
                  aria-label={isStreaming ? "Stop streaming" : "Send message"}
                  title={isStreaming ? "Stop" : "Send (Enter)"}
                >
                  {isStreaming ? <Square className="h-4 w-4" /> : <Send className="h-4 w-4" />}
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
