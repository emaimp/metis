// Legacy placeholder — kept for backwards compatibility
// New chats use WelcomePlaceholder.tsx which disappears on first message
export default function EmptyState() {
  const suggestions = [
    "Explain what Tauri is",
    "Build a React component",
    "Ideas to name my project",
  ];

  return (
    <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800 text-white">
        <span className="text-lg">✦</span>
      </div>
      <h2 className="text-lg font-semibold text-white">How can I help you today?</h2>
      <p className="mt-1 max-w-sm text-sm text-zinc-400">
        Start a conversation or attach a document or image to analyze.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {suggestions.map((s) => (
          <span
            key={s}
            className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-300"
          >
            {s}
          </span>
        ))}
      </div>
    </div>
  );
}
