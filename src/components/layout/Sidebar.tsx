import SidebarHeader from "./SidebarHeader";

interface Props {
  open: boolean;
  isLoading?: boolean;
}

// Off-canvas sidebar with push behavior:
// - When closed: width 0, no reserved space, chat fills the screen (only the handle tab is visible)
// - When open: width 280px, pushes the chat to the right
// No history yet — content area shows a placeholder
export default function Sidebar({ open, isLoading }: Props) {
  return (
    <aside
      className={`flex shrink-0 flex-col overflow-hidden border-zinc-800 bg-zinc-950 transition-all duration-300 ease-in-out ${
        open ? "w-[280px] border-r" : "w-0 border-r-0"
      }`}
      aria-label="Sidebar"
      aria-hidden={!open}
    >
      {/* Inner container with fixed min-width to avoid compression during width animation */}
      <div className="flex h-full w-[280px] flex-col">
        <SidebarHeader isLoading={isLoading} />

        {/* Content area — no chat history yet */}
        <div className="flex flex-1 flex-col overflow-hidden">
          <div className="flex flex-1 items-center justify-center px-4">
            <p className="text-center text-xs text-zinc-600">Chat history will appear here</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
