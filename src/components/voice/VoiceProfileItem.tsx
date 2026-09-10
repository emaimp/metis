import { useState } from "react";
import { Check, Pause, Pencil, Play, Trash2, X } from "lucide-react";
import { deleteVoiceProfile, getProfileImageUrl, renameVoiceProfile, type VoiceProfile } from "../../services/voiceProfiles";
import { formatDuration, initials, sortProfiles } from "./voiceUtils";

interface Props {
  profile: VoiceProfile;
  selected: boolean;
  previewActive: boolean;
  previewPlaying: boolean;
  onSelect: (id: string) => void;
  onProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
  profiles: VoiceProfile[];
  selectedProfileId: string | null;
  onPreviewToggle: (id: string) => void;
  onActionError: (message: string) => void;
  imgFailed: Set<string>;
  onImgFailed: (id: string) => void;
}

export default function VoiceProfileItem({
  profile,
  selected,
  previewActive,
  previewPlaying,
  onSelect,
  onProfilesChanged,
  profiles,
  selectedProfileId,
  onPreviewToggle,
  onActionError,
  imgFailed,
  onImgFailed,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile.name);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const duration = formatDuration(profile.duration_seconds);

  const startRename = () => {
    setConfirming(false);
    setDraft(profile.name);
    setEditing(true);
  };

  const submitRename = async () => {
    if (!draft.trim()) return;
    setBusy(true);
    try {
      const updated = await renameVoiceProfile(profile.id, draft.trim());
      onProfilesChanged(
        sortProfiles(profiles.map((p) => (p.id === profile.id ? updated : p))),
        selectedProfileId
      );
      setEditing(false);
    } catch (e) {
      onActionError(e instanceof Error ? e.message : "Failed to rename voice");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    setBusy(true);
    try {
      await deleteVoiceProfile(profile.id);
      const remaining = profiles.filter((p) => p.id !== profile.id);
      onProfilesChanged(remaining, selectedProfileId === profile.id ? null : selectedProfileId);
      setConfirming(false);
    } catch (e) {
      onActionError(e instanceof Error ? e.message : "Failed to delete voice");
    } finally {
      setBusy(false);
    }
  };

  return (
    <li
      className={`rounded border px-3 py-2.5 ${
        selected ? "border-zinc-500 bg-zinc-900" : "border-zinc-800 bg-zinc-950"
      }`}
    >
      {editing ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void submitRename();
              if (e.key === "Escape") setEditing(false);
            }}
            maxLength={100}
            disabled={busy}
            className="min-w-0 flex-1 rounded-none border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-white focus:outline-none"
            aria-label="Voice name"
          />
          <button
            type="button"
            onClick={() => void submitRename()}
            disabled={busy || !draft.trim()}
            className="rounded-none p-1 text-emerald-400 hover:bg-zinc-800 disabled:opacity-30"
            aria-label="Confirm rename"
          >
            <Check className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded-none p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Cancel rename"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : confirming ? (
        <div className="flex items-center justify-between gap-1">
          <span className="truncate text-xs text-red-300">Delete “{profile.name}”?</span>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => void confirmDelete()}
              disabled={busy}
              className="rounded-none bg-red-900/60 px-2 py-1 text-xs font-medium text-red-100 hover:bg-red-900 disabled:opacity-40"
            >
              {busy ? "…" : "Yes"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-none px-2 py-1 text-xs text-zinc-400 hover:bg-zinc-800 hover:text-white"
            >
              No
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <label className="flex cursor-pointer items-center">
            <input
              type="radio"
              name="voice-profile"
              checked={selected}
              onChange={() => onSelect(profile.id)}
              className="h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-none border border-zinc-500 bg-transparent checked:border-white checked:bg-white"
              aria-label={`Select ${profile.name}`}
            />
          </label>
          {profile.has_image && !imgFailed.has(profile.id) ? (
            <img
              src={getProfileImageUrl(profile.id)}
              alt={profile.name}
              className="h-10 w-10 shrink-0 rounded-full object-cover"
              loading="lazy"
              onError={() => onImgFailed(profile.id)}
            />
          ) : (
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-700 text-xs font-semibold text-white"
              aria-hidden="true"
            >
              {initials(profile.name)}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm text-zinc-200">{profile.name}</p>
            {duration && <p className="text-[11px] tabular-nums text-zinc-500">{duration}</p>}
          </div>
          <button
            type="button"
            onClick={() => onPreviewToggle(profile.id)}
            className="shrink-0 rounded-none p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label={previewActive && previewPlaying ? "Pause preview" : "Play preview"}
            title="Preview"
          >
            {previewActive && previewPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={startRename}
            disabled={busy}
            className="shrink-0 rounded-none p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
            aria-label={`Rename ${profile.name}`}
            title="Rename"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy}
            className="shrink-0 rounded-none p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-red-300 disabled:opacity-30"
            aria-label={`Delete ${profile.name}`}
            title="Delete"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </li>
  );
}
