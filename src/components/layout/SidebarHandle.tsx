import { ChevronLeft, ChevronRight } from "lucide-react";

interface Props {
  open: boolean;
  onToggle: () => void;
}

// Small tab attached to the left edge (when closed) or to the sidebar's right edge (when open)
// Centered vertically, styled as a pill with rounded-r-full
export default function SidebarHandle({ open, onToggle }: Props) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={open ? "Close sidebar" : "Open sidebar"}
      aria-expanded={open}
      title={open ? "Close" : "Open"}
      className={`fixed top-1/2 z-30 flex h-12 w-6 -translate-y-1/2 items-center justify-center rounded-r-full border border-l-0 border-zinc-800 bg-zinc-900 text-zinc-400 shadow-md transition-all duration-300 ease-in-out hover:bg-zinc-800 hover:text-white ${
        open ? "left-[280px]" : "left-0"
      }`}
    >
      {open ? <ChevronLeft className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
    </button>
  );
}
