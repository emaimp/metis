import { useCallback, useEffect, useState } from "react";
import "./App.css";
import { Sidebar, SidebarHandle } from "./components/layout";
import { ChatContainer } from "./components/chat";
import { createChat, deleteChat, listChats, renameChat } from "./services/chats";
import type { ChatMeta, ChatSummary } from "./types/chat";

function App() {
  const [open, setOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [actionId, setActionId] = useState<string | null>(null);

  const toggle = () => setOpen((o) => !o);
  const close = () => setOpen(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) close();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open ]);

  const refreshChats = useCallback(async () => {
    setChatsLoading(true);
    setChatsError(null);
    try {
      const list = await listChats();
      setChats(list);
    } catch (e) {
      setChatsError(e instanceof Error ? e.message : "Failed to load chats");
    } finally {
      setChatsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshChats();
  }, [refreshChats]);

  const handleNewChat = useCallback(async () => {
    setActionId("new");
    try {
      const created = await createChat();
      setChats((prev) => [created, ...prev]);
      setActiveChatId(created.id);
      setOpen(true);
    } catch (e) {
      setChatsError(e instanceof Error ? e.message : "Failed to create chat");
    } finally {
      setActionId(null);
    }
  }, []);

  const handleRenameChat = useCallback(async (id: string, title: string) => {
    setActionId(id);
    try {
      const updated = await renameChat(id, title);
      setChats((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (e) {
      setChatsError(e instanceof Error ? e.message : "Failed to rename chat");
    } finally {
      setActionId(null);
    }
  }, []);

  const handleDeleteChat = useCallback(
    async (id: string) => {
      setActionId(id);
      try {
        await deleteChat(id);
        setChats((prev) => prev.filter((c) => c.id !== id));
        setActiveChatId((prev) => (prev === id ? null : prev));
      } catch (e) {
        setChatsError(e instanceof Error ? e.message : "Failed to delete chat");
      } finally {
        setActionId(null);
      }
    },
    []
  );

  const handleChatCreated = useCallback((chat: ChatMeta) => {
    setChats((prev) => (prev.some((c) => c.id === chat.id) ? prev : [{ ...chat }, ...prev]));
    setActiveChatId(chat.id);
  }, []);

  const handleChatUpdated = useCallback((chat: ChatMeta) => {
    setChats((prev) =>
      prev.map((c) =>
        c.id === chat.id
          ? { ...c, title: chat.title, updated_at: chat.updated_at, message_count: (c.message_count ?? 0) + 2 }
          : c
      )
    );
  }, []);

  return (
    <div className="relative flex h-screen overflow-hidden bg-zinc-950">
      <Sidebar
        open={open}
        isLoading={isLoading}
        chats={chats}
        activeChatId={activeChatId}
        chatsLoading={chatsLoading}
        chatsError={chatsError}
        actionId={actionId}
        onSelect={setActiveChatId}
        onNew={() => void handleNewChat()}
        onRename={(id, title) => void handleRenameChat(id, title)}
        onDelete={(id) => void handleDeleteChat(id)}
        onRetry={() => void refreshChats()}
      />

      <SidebarHandle open={open} onToggle={toggle} />

      <div className="flex min-w-0 flex-1 flex-col">
        <ChatContainer
          onLoadingChange={setIsLoading}
          activeChatId={activeChatId}
          onChatCreated={handleChatCreated}
          onChatUpdated={handleChatUpdated}
        />
      </div>
    </div>
  );
}

export default App;
