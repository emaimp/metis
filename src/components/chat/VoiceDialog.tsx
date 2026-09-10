import { useEffect, useRef, useState } from "react";
import { Check, Camera, Info, Music, Pause, Pencil, Play, Trash2, X } from "lucide-react";
import type { VoiceCategory } from "../../services/chat";
import {
  createVoiceProfile,
  deleteVoiceProfile,
  getProfileAudioUrl,
  getProfileImageUrl,
  listVoiceProfiles,
  renameVoiceProfile,
  type VoiceProfile,
} from "../../services/voiceProfiles";
import { fileFromPath, pickImageViaDialog, pickWavViaDialog, wavFileFromPath } from "../../services/fs";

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

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDuration(seconds: number | null): string | null {
  if (seconds === null || !isFinite(seconds)) return null;
  return `${seconds.toFixed(1)}s`;
}

function sortProfiles(profiles: VoiceProfile[]): VoiceProfile[] {
  return [...profiles].sort((a, b) => a.name.localeCompare(b.name));
}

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
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState<Set<string>>(new Set());

  const [upName, setUpName] = useState("");
  const [upWavName, setUpWavName] = useState<string | null>(null);
  const [upWavFile, setUpWavFile] = useState<File | null>(null);
  const [upRefText, setUpRefText] = useState("");
  const [upImageFile, setUpImageFile] = useState<File | null>(null);
  const [upImagePreview, setUpImagePreview] = useState<string | null>(null);
  const [upError, setUpError] = useState<string | null>(null);
  const [upBusy, setUpBusy] = useState(false);
  const wavInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewRef = useRef<HTMLAudioElement | null>(null);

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

  // Stop preview when the dialog closes.
  useEffect(() => {
    if (open) return;
    previewRef.current?.pause();
    setPreviewId(null);
    setPreviewPlaying(false);
  }, [open]);

  if (!open) return null;

  const togglePreview = (id: string) => {
    const audio = previewRef.current;
    if (!audio) return;
    if (previewId === id && previewPlaying) {
      audio.pause();
      return;
    }
    setPreviewId(id);
    audio.src = getProfileAudioUrl(id);
    audio.load();
    audio.play().catch(() => {});
  };

  const startRename = (profile: VoiceProfile) => {
    setConfirmDeleteId(null);
    setEditingId(profile.id);
    setDraft(profile.name);
  };

  const submitRename = async (id: string) => {
    if (!draft.trim()) return;
    setBusyId(id);
    setActionError(null);
    try {
      const updated = await renameVoiceProfile(id, draft.trim());
      onProfilesChanged(
        sortProfiles(profiles.map((p) => (p.id === id ? updated : p))),
        selectedProfileId
      );
      setEditingId(null);
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed to rename voice");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async (id: string) => {
    setBusyId(id);
    setActionError(null);
    try {
      await deleteVoiceProfile(id);
      const remaining = profiles.filter((p) => p.id !== id);
      onProfilesChanged(remaining, selectedProfileId === id ? null : selectedProfileId);
      setConfirmDeleteId(null);
      if (previewId === id) {
        previewRef.current?.pause();
        setPreviewId(null);
        setPreviewPlaying(false);
      }
    } catch (e) {
      setActionError(e instanceof Error ? e.message : "Failed to delete voice");
    } finally {
      setBusyId(null);
    }
  };

  const pickWav = async () => {
    setUpError(null);
    try {
      const picked = await pickWavViaDialog();
      if (!picked) return;
      const file = await wavFileFromPath(picked.path);
      setUpWavFile(file);
      setUpWavName(file.name);
    } catch {
      wavInputRef.current?.click();
    }
  };

  const setPickedImage = (file: File) => {
    setUpImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setUpImageFile(file);
    setUpError(null);
  };

  const clearUploadForm = () => {
    setUpName("");
    setUpWavFile(null);
    setUpWavName(null);
    setUpRefText("");
    setUpImageFile(null);
    setUpImagePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const pickImage = async () => {
    setUpError(null);
    try {
      const picked = await pickImageViaDialog();
      if (!picked) return;
      const file = await fileFromPath(picked.path);
      setPickedImage(file);
    } catch {
      imageInputRef.current?.click();
    }
  };

  const submitUpload = async () => {
    if (!upWavFile) {
      setUpError("Pick a .wav or .mp3 reference first");
      return;
    }
    setUpBusy(true);
    setUpError(null);
    try {
      const { profile } = await createVoiceProfile({
        name: upName,
        file: upWavFile,
        ref_text: upRefText || undefined,
        image: upImageFile,
      });
      onProfilesChanged(sortProfiles([...profiles, profile]), profile.id);
      clearUploadForm();
    } catch (e) {
      setUpError(e instanceof Error ? e.message : "Failed to upload voice");
    } finally {
      setUpBusy(false);
    }
  };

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
            categories.length === 0 ? (
              <p className="text-sm text-zinc-500">No voices available — backend unreachable</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {categories.map((cat) => {
                  const locked = cat.id === styleCategoryId && !styleEnabled;
                  return (
                  <div key={cat.id} className={`rounded border border-zinc-800 bg-zinc-950 p-3 ${locked ? "opacity-70" : ""}`}>
                    <div className="mb-2 flex items-center justify-between">
                      <p className="text-sm font-medium text-zinc-200">{cat.label}</p>
                      {selections[cat.id] && !locked && (
                        <button
                          type="button"
                          onClick={() => onChange(cat.id, null)}
                          className="text-xs text-zinc-500 hover:text-zinc-300"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <div className="flex flex-col gap-2">
                      {cat.attributes.map((attr) => (
                        <label key={attr} className={`flex items-center gap-2 text-sm ${locked ? "cursor-not-allowed" : "cursor-pointer"}`}>
                          <input
                            type="radio"
                            name={`voice-${cat.id}`}
                            checked={selections[cat.id] === attr}
                            onChange={() => onChange(cat.id, attr)}
                            disabled={locked}
                            className="h-4 w-4 shrink-0 cursor-pointer appearance-none rounded-none border border-zinc-500 bg-transparent checked:border-white checked:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                          />
                          <span className={`capitalize ${selections[cat.id] === attr ? "text-white" : "text-zinc-400"}`}>
                            {attr}
                            {locked && <span className="ml-1 text-zinc-500">(Requires moderate pitch)</span>}
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                  );
                })}
              </div>
            )
          ) : (
            <div className="flex flex-col gap-4">
              <div className="mx-auto flex w-full max-w-md flex-col items-stretch gap-3 rounded border border-zinc-800 bg-zinc-950 p-5">
                <input
                  ref={wavInputRef}
                  type="file"
                  accept=".wav,.mp3"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    if (!f) return;
                    setUpWavFile(f);
                    setUpWavName(f.name);
                    setUpError(null);
                  }}
                />
                <input
                  ref={imageInputRef}
                  type="file"
                  accept=".png,.jpg,.jpeg,.gif,.webp,.bmp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    e.target.value = "";
                    if (!f) return;
                    setPickedImage(f);
                  }}
                />
                <button
                  type="button"
                  onClick={() => void pickImage()}
                  disabled={upBusy}
                  className="group relative mx-auto flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-800 hover:border-zinc-500 disabled:opacity-40"
                  aria-label="Upload avatar"
                  title="Upload avatar"
                >
                  {upImagePreview ? (
                    <img
                      src={upImagePreview}
                      alt="Avatar preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Music className="h-7 w-7 text-zinc-500" />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 opacity-0 transition-opacity group-hover:opacity-100">
                    <Camera className="h-6 w-6 text-white" />
                  </span>
                </button>
                <input
                  value={upName}
                  onChange={(e) => setUpName(e.target.value)}
                  placeholder="Name (unique)"
                  maxLength={100}
                  disabled={upBusy}
                  className="rounded-none border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  aria-label="Voice name"
                />
                <input
                  value={upRefText}
                  onChange={(e) => setUpRefText(e.target.value)}
                  placeholder="Transcript of the reference (optional)"
                  disabled={upBusy}
                  className="rounded-none border border-zinc-700 bg-zinc-900 px-2 py-1.5 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
                  aria-label="Reference transcript"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void pickWav()}
                    disabled={upBusy}
                    className="min-w-0 flex-1 border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-40"
                  >
                    <span className="block truncate">{upWavName ?? "Upload Audio"}</span>
                  </button>
                  <span className="group relative flex h-6 w-6 shrink-0 items-center justify-center text-zinc-500 hover:text-zinc-300" aria-label="Audio duration info" tabIndex={0}>
                    <Info className="h-5 w-5" />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-69 -translate-x-1/2 rounded border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-[11px] leading-relaxed text-zinc-300 shadow-xl group-hover:block group-focus:block">
                      The audio clips must last between 3 and 10 seconds.
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void submitUpload()}
                    disabled={upBusy || !upWavFile || !upName.trim()}
                    className="min-w-0 flex-1 bg-white px-3 py-1.5 text-xs font-medium text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {upBusy ? "Saving…" : "Save"}
                  </button>
                </div>
                {upError && <p className="text-xs text-red-400">{upError}</p>}
              </div>

              {actionError && <p className="text-xs text-red-400">{actionError}</p>}

              {refreshing && profiles.length === 0 ? (
                <div className="flex flex-col gap-2" aria-label="Loading voices">
                  {[0, 1].map((i) => (
                    <div key={i} className="h-14 animate-pulse rounded border border-zinc-800 bg-zinc-950" />
                  ))}
                </div>
              ) : profiles.length === 0 ? (
                <p className="text-sm text-zinc-500">No cloned voices yet — upload audio above</p>
              ) : (
                <ul className="mx-auto flex w-full max-w-md flex-col gap-2">
                  {profiles.map((profile) => {
                    const selected = profile.id === selectedProfileId;
                    const editing = editingId === profile.id;
                    const confirming = confirmDeleteId === profile.id;
                    const busy = busyId === profile.id;
                    const duration = formatDuration(profile.duration_seconds);
                    return (
                      <li
                        key={profile.id}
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
                                if (e.key === "Enter") void submitRename(profile.id);
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              maxLength={100}
                              disabled={busy}
                              className="min-w-0 flex-1 rounded-none border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm text-white focus:outline-none"
                              aria-label="Voice name"
                            />
                            <button
                              type="button"
                              onClick={() => void submitRename(profile.id)}
                              disabled={busy || !draft.trim()}
                              className="rounded-none p-1 text-emerald-400 hover:bg-zinc-800 disabled:opacity-30"
                              aria-label="Confirm rename"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="rounded-none p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                              aria-label="Cancel rename"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : confirming ? (
                          <div className="flex items-center justify-between gap-1">
                            <span className="truncate text-xs text-red-300">
                              Delete “{profile.name}”?
                            </span>
                            <div className="flex shrink-0 items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void confirmDelete(profile.id)}
                                disabled={busy}
                                className="rounded-none bg-red-900/60 px-2 py-1 text-xs font-medium text-red-100 hover:bg-red-900 disabled:opacity-40"
                              >
                                {busy ? "…" : "Yes"}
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
                          <div className="flex items-center gap-2">
                            <label className="flex cursor-pointer items-center">
                              <input
                                type="radio"
                                name="voice-profile"
                                checked={selected}
                                onChange={() => onProfileSelect(profile.id)}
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
                                onError={() =>
                                  setImgFailed((prev) => new Set(prev).add(profile.id))
                                }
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
                              {duration && (
                                <p className="text-[11px] tabular-nums text-zinc-500">{duration}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => togglePreview(profile.id)}
                              className="shrink-0 rounded-none p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-white"
                              aria-label={previewId === profile.id && previewPlaying ? "Pause preview" : "Play preview"}
                              title="Preview"
                            >
                              {previewId === profile.id && previewPlaying ? (
                                <Pause className="h-4 w-4" />
                              ) : (
                                <Play className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => startRename(profile)}
                              disabled={busy}
                              className="shrink-0 rounded-none p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
                              aria-label={`Rename ${profile.name}`}
                              title="Rename"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(profile.id)}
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
                  })}
                </ul>
              )}
              <audio
                ref={previewRef}
                preload="none"
                className="hidden"
                onPlay={() => setPreviewPlaying(true)}
                onPause={() => setPreviewPlaying(false)}
                onEnded={() => setPreviewPlaying(false)}
              />
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-zinc-800 px-4 py-3">
          <button
            type="button"
            onClick={onClearAll}
            className="text-xs text-zinc-400 hover:text-white"
          >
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
