import { useEffect, useState } from "react";
import "./App.css";
import { Sidebar, SidebarHandle } from "./components/layout";
import { ChatContainer } from "./components/chat";

function App() {
  // Sidebar closed by default — only the small handle tab is visible in the center
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const toggle = () => setOpen((o) => !o);
  const close = () => setOpen(false);

  // Close on Escape for desktop app UX
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) close();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  return (
    <div className="relative flex h-screen overflow-hidden bg-zinc-950">
      {/* Push sidebar — width 0 when closed, 280px when open */}
      <Sidebar open={open} isLoading={isLoading} />

      {/* Edge handle tab — stuck to viewport edge when closed, to sidebar edge when open */}
      <SidebarHandle open={open} onToggle={toggle} />

      {/* Chat takes remaining space and is pushed by the sidebar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <ChatContainer onLoadingChange={setIsLoading} />
      </div>
    </div>
  );
}

export default App;
