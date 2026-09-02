interface Props {
  isLoading?: boolean;
}

export default function SidebarHeader({ isLoading }: Props) {
  return (
    <div className="flex h-14 items-center border-b border-zinc-800 px-3">
      {/* User avatar and status — kept in sidebar header as requested */}
      <div className="flex flex-1 items-center gap-3 overflow-hidden">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-xs font-bold text-zinc-900">
          M
        </div>
        <div className="min-w-0">
          <h1 className="truncate text-sm font-semibold text-white">Metis AI</h1>
          <p className="flex items-center gap-1.5 text-xs text-zinc-400">
            <span
              className={`h-2 w-2 rounded-full ${isLoading ? "bg-amber-500 animate-pulse" : "bg-emerald-500"}`}
            />
            {isLoading ? "Generating..." : "Online"}
          </p>
        </div>
      </div>
    </div>
  );
}
