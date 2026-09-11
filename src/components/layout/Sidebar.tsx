import { useState } from "react";
import { Check, MessageSquare, Pencil, Plus, Trash2, X } from "lucide-react";
import type { ChatSummary } from "../../types/chat";
import SidebarHeader from "./SidebarHeader";

interface Props {
  open: boolean;
  isLoading?: boolean;
  chats: ChatSummary[];
  activeChatId: string | null;
  chatsLoading: boolean;
  chatsError: string | null;
  actionId?: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
  onRetry: () => void;
}

export default function Sidebar({
  open,
  isLoading,
  chats,
  activeChatId,
  chatsLoading,
  chatsError,
  actionId,
  onSelect,
  onNew,
  onRename,
  onDelete,
  onRetry,
}: Props) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const startEditing = (chat: ChatSummary) => {
    setConfirmDeleteId(null);
    setEditingId(chat.id);
    setDraft(chat.title);
  };

  const cancelEditing = () => {
    setEditingId(null);
    setDraft("");
  };

  const submitRename = (id: string) => {
    if (!draft.trim()) return;
    onRename(id, draft.trim());
    cancelEditing();
  };

  return (
    <aside
      className={`flex shrink-0 flex-col overflow-hidden border-zinc-800 bg-zinc-950 transition-all duration-300 ease-in-out ${
        open ? "w-[280px] border-r" : "w-0 border-r-0"
      }`}
      aria-label="Sidebar"
      aria-hidden={!open}
    >
      <div className="flex h-full w-[280px] flex-col">
        <SidebarHeader isLoading={isLoading} />

        <div className="border-b border-zinc-800 p-2">
          <button
            type="button"
            onClick={onNew}
            disabled={actionId === "new"}
            className="flex w-full items-center justify-center gap-2 rounded-none bg-white px-3 py-2 text-sm font-medium text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            {actionId === "new" ? "Creating…" : "New chat"}
          </button>
        </div>

        <div className="flex flex-1 flex-col overflow-hidden">
          {chatsError && (
            <div className="mx-2 mt-2 rounded-none border border-red-900/50 bg-red-950/60 px-3 py-2">
              <p className="truncate text-xs text-red-200" title={chatsError}>
                {chatsError}
              </p>
              <button
                type="button"
                onClick={onRetry}
                className="mt-1 text-xs font-medium text-red-300 hover:text-red-100"
              >
                Retry
              </button>
            </div>
          )}

          {chatsLoading ? (
            <div className="flex flex-col gap-2 p-2" aria-label="Loading chats">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-none bg-zinc-900" />
              ))}
            </div>
          ) : chats.length === 0 ? (
            <div className="flex flex-1 items-center justify-center px-4">
              <p className="text-center text-xs text-zinc-600">
                No chats yet — create one with New chat
              </p>
            </div>
          ) : (
            <ul className="flex-1 overflow-y-auto p-2">
              {chats.map((chat) => {
                const isActive = chat.id === activeChatId;
                const isBusy = actionId === chat.id;
                const isEditing = editingId === chat.id;
                const isConfirming = confirmDeleteId === chat.id;

                return (
                  <li key={chat.id} className="mb-1">
                    <div
                      className={`group rounded-none border px-2 py-1.5 ${
                        isActive
                          ? "border-zinc-700 bg-zinc-900"
                          : "border-transparent hover:bg-zinc-900/60"
                      }`}
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-1">
                          <input
                            autoFocus
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") submitRename(chat.id);
                              if (e.key === "Escape") cancelEditing();
                            }}
                            maxLength={200}
                            disabled={isBusy}
                            className="min-w-0 flex-1 rounded-none border border-zinc-700 bg-zinc-950 px-2 py-1 text-sm text-white focus:outline-none"
                            aria-label="Chat title"
                          />
                          <button
                            type="button"
                            onClick={() => submitRename(chat.id)}
                            disabled={isBusy || !draft.trim()}
                            className="rounded-none p-1 text-emerald-400 hover:bg-zinc-800 disabled:opacity-30"
                            aria-label="Confirm rename"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            className="rounded-none p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            aria-label="Cancel rename"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : isConfirming ? (
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate text-xs text-red-300">Delete?</span>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(chat.id);
                                setConfirmDeleteId(null);
                              }}
                              disabled={isBusy}
                              className="rounded-none bg-red-900/60 px-2 py-1 text-xs font-medium text-red-100 hover:bg-red-900 disabled:opacity-40"
                            >
                              {isBusy ? "…" : "Yes"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-none px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
                            >
                              No
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onSelect(chat.id)}
                            aria-current={isActive}
                            title={chat.title}
                            className="flex min-w-0 flex-1 items-center gap-2 rounded-none px-1 py-1 text-left"
                          >
                            <MessageSquare className="h-4 w-4 shrink-0 text-zinc-500" />
                            <span className="min-w-0 flex-1 truncate text-sm text-zinc-200">
                              {chat.title}
                            </span>
                            {(chat.message_count ?? 0) > 0 && (
                              <span className="shrink-0 rounded-full bg-zinc-800 px-1.5 py-0.5 text-[10px] tabular-nums text-zinc-400">
                                {chat.message_count}
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => startEditing(chat)}
                            disabled={isBusy}
                            className="shrink-0 rounded-none p-1 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                            aria-label={`Rename ${chat.title}`}
                            title="Rename"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(chat.id)}
                            disabled={isBusy}
                            className="shrink-0 rounded-none p-1 text-zinc-500 hover:bg-zinc-800 hover:text-red-300 disabled:opacity-30"
                            aria-label={`Delete ${chat.title}`}
                            title="Delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </aside>
  );
}
