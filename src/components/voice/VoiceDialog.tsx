import { useEffect, useState } from "react";
import { X } from "lucide-react";
import type { VoiceCategory } from "../../services/chat";
import { listVoiceProfiles, type VoiceProfile } from "../../services/voiceProfiles";
import VoiceDesignTab from "./VoiceDesignTab";
import VoiceClonedList from "./VoiceClonedList";
import { sortProfiles } from "./voiceUtils";

interface Props {
  open: boolean;
  categories: VoiceCategory[];
  selections: Record<string, string>;
  onChange: (categoryId: string, value: string | null) => void;
  profiles: VoiceProfile[];
  selectedProfileId: string | null;
  onProfileSelect: (id: string | null) => void;
  onProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
  onClose: () => void;
  onClearAll: () => void;
}

type Tab = "design" | "cloned";

export default function VoiceDialog({
  open,
  categories,
  selections,
  onChange,
  profiles,
  selectedProfileId,
  onProfileSelect,
  onProfilesChanged,
  onClose,
  onClearAll,
}: Props) {
  const [tab, setTab] = useState<Tab>("design");
  const pitchSelection = selections["pitch"] ?? null;
  const styleCategoryId = categories.find((c) => c.id === "style")?.id ?? "style";
  const styleEnabled = pitchSelection?.toLowerCase() === "moderate pitch";

  const [refreshing, setRefreshing] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [open, onClose]);

  // Style only applies with moderate pitch — drop a stale style selection.
  useEffect(() => {
    if (open && !styleEnabled && selections[styleCategoryId]) {
      onChange(styleCategoryId, null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, pitchSelection]);

  // Refresh the library every time the dialog opens.
  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setRefreshing(true);
    setActionError(null);
    listVoiceProfiles()
      .then((fresh) => {
        if (cancelled) return;
        const sorted = sortProfiles(fresh);
        const kept = selectedProfileId && sorted.some((p) => p.id === selectedProfileId)
          ? selectedProfileId
          : null;
        onProfilesChanged(sorted, kept);
      })
      .catch((e) => {
        if (!cancelled) setActionError(e instanceof Error ? e.message : "Failed to load voices");
      })
      .finally(() => {
        if (!cancelled) setRefreshing(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="flex h-[70vh] max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden border border-zinc-700 bg-zinc-900 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <h2 className="text-sm font-semibold text-zinc-100">Voice</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 gap-1 border-b border-zinc-800 px-4 pt-2">
          {(["design", "cloned"] as Tab[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              aria-selected={tab === t}
              className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                tab === t
                  ? "border-b-2 border-white text-white"
                  : "border-b-2 border-transparent text-zinc-500 hover:text-zinc-300"
              }`}
            >
              {t === "cloned" ? "Cloned" : "Design"}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-4">
          {tab === "design" ? (
            <VoiceDesignTab
              categories={categories}
              selections={selections}
              onChange={onChange}
              styleCategoryId={styleCategoryId}
              styleEnabled={styleEnabled}
            />
          ) : (
            <VoiceClonedList
              profiles={profiles}
              selectedProfileId={selectedProfileId}
              onProfileSelect={onProfileSelect}
              onProfilesChanged={onProfilesChanged}
              refreshing={refreshing}
              actionError={actionError}
              onActionError={setActionError}
            />
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3">
          <button type="button" onClick={onClearAll} className="text-xs text-zinc-400 hover:text-white">
            Clear all
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700"
            >
              Accept
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
