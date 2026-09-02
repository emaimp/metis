import { Sparkles } from "lucide-react";

export default function WelcomePlaceholder() {
  const suggestions = [
    "Discuss",
    "Perform a task",
    "Analyze a file",
  ];

  return (
    <div className="flex flex-1 items-center justify-center bg-zinc-950 px-6 py-16">
      <div className="flex max-w-md flex-col items-center text-center">
        {/* Icon */}
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-800 text-white">
          <Sparkles className="h-6 w-6" />
        </div>

        {/* Invite text — disappears once chatting starts */}
        <h2 className="text-lg font-semibold text-white">How can I help you today?</h2>

        {/* Suggestion chips */}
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
    </div>
  );
}
