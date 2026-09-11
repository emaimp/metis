

interface Props {
  value: string;
  disabled?: boolean;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  highlightRef: React.RefObject<HTMLDivElement | null>;
  onChange: (e: React.ChangeEvent<HTMLTextAreaElement>) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onSelect: () => void;
  onScroll: () => void;
}

export default function ChatTextarea({
  value,
  disabled,
  textareaRef,
  highlightRef,
  onChange,
  onKeyDown,
  onSelect,
  onScroll,
}: Props) {
  const renderHighlight = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(@[A-Za-z0-9_]*)/g);
    return parts.map((part, i) =>
      part.startsWith("@") && part.length > 0 ? (
        <span key={i} className="text-pink-400">
          {part}
        </span>
      ) : (
        <span key={i}>{part}</span>
      )
    );
  };

  return (
    <div className="relative flex-1">
      <div
        ref={highlightRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-auto whitespace-pre-wrap break-words bg-transparent px-0 py-2 text-sm leading-5 text-white"
        style={{ height: "auto", maxHeight: 116 }}
      >
        {value ? (
          <>
            {renderHighlight(value)}
            <br />
          </>
        ) : null}
      </div>
      <textarea
        ref={textareaRef}
        rows={1}
        value={value}
        onChange={onChange}
        onKeyDown={onKeyDown}
        onSelect={onSelect}
        onClick={onSelect}
        onScroll={onScroll}
        placeholder={disabled ? "Sending..." : "Type a message... (Enter to send, @ for tools)"}
        disabled={disabled}
        className="w-full resize-none overflow-auto bg-transparent py-2 text-sm leading-5 text-transparent caret-white placeholder:text-zinc-500 selection:bg-zinc-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        style={{ height: "auto", maxHeight: 116 }}
        aria-label="Chat input"
        spellCheck={false}
      />
    </div>
  );
}
