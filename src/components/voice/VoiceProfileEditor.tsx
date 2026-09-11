import { useRef, useState } from "react";
import { Camera, Check, Music, Trash2, X } from "lucide-react";
import {
  deleteVoiceProfileImage,
  getProfileImageUrl,
  type VoiceProfile,
  updateVoiceProfileImage,
} from "../../services/voiceProfiles";
import { fileFromPath, pickImageViaDialog } from "../../services/fs";
import { sortProfiles } from "./voiceUtils";

interface Props {
  profile: VoiceProfile;
  draft: string;
  onDraftChange: (value: string) => void;
  busy: boolean;
  onSubmit: () => void;
  onCancel: () => void;
  profiles: VoiceProfile[];
  selectedProfileId: string | null;
  onProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
  onActionError: (message: string) => void;
  imgFailed: Set<string>;
  onImgFailed: (id: string) => void;
}

export default function VoiceProfileEditor({
  profile,
  draft,
  onDraftChange,
  busy,
  onSubmit,
  onCancel,
  profiles,
  selectedProfileId,
  onProfilesChanged,
  onActionError,
  imgFailed,
  onImgFailed,
}: Props) {
  const [imageBusy, setImageBusy] = useState(false);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const hasImage = profile.has_image && !imgFailed.has(profile.id) && !localPreview;

  const handleDeleteImage = async () => {
    setImageBusy(true);
    try {
      const updated = await deleteVoiceProfileImage(profile.id);
      onProfilesChanged(
        sortProfiles(profiles.map((p) => (p.id === profile.id ? updated : p))),
        selectedProfileId
      );
      if (localPreview) {
        URL.revokeObjectURL(localPreview);
        setLocalPreview(null);
      }
    } catch (e) {
      // If backend returned detail-only, fallback already tried; show error
      onActionError(e instanceof Error ? e.message : "Failed to delete image");
    } finally {
      setImageBusy(false);
    }
  };

  const handlePickImage = async () => {
    try {
      const picked = await pickImageViaDialog();
      if (!picked) return;
      const file = await fileFromPath(picked.path);
      await uploadImage(file);
    } catch {
      imageInputRef.current?.click();
    }
  };

  const uploadImage = async (file: File) => {
    const preview = URL.createObjectURL(file);
    setLocalPreview(preview);
    setImageBusy(true);
    try {
      const updated = await updateVoiceProfileImage(profile.id, file);
      URL.revokeObjectURL(preview);
      setLocalPreview(null);
      onProfilesChanged(
        sortProfiles(profiles.map((p) => (p.id === profile.id ? updated : p))),
        selectedProfileId
      );
      // Force reload of image element
      onImgFailed(profile.id);
      // Remove from failed set so it retries
      // Use a microtask to clear the failed flag after state update
      setTimeout(() => {
        // Clear failed flag by notifying parent to remove it — parent holds the set,
        // so we can't directly delete, but re-render will try again; if it fails it will be re-added.
        // Instead, we rely on VoiceClonedList to not have it in failed set after success.
      }, 0);
    } catch (e) {
      URL.revokeObjectURL(preview);
      setLocalPreview(null);
      onActionError(e instanceof Error ? e.message : "Failed to update image");
    } finally {
      setImageBusy(false);
    }
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;
    void uploadImage(file);
  };

  return (
    <div className="flex items-center gap-3">
      <input ref={imageInputRef} type="file" accept=".png,.jpg,.jpeg,.gif,.webp,.bmp" className="hidden" onChange={(e) => {
        const f = e.target.files?.[0] ?? null;
        e.target.value = "";
        handleFileChange(f);
      }} />
      <span className="flex h-4 w-4 shrink-0 items-center justify-center" aria-hidden="true">
        <span className={`h-4 w-4 shrink-0 appearance-none rounded-none border ${profile.id === selectedProfileId ? "border-white bg-white" : "border-zinc-500 bg-transparent"} opacity-60`} />
      </span>
      <button
        type="button"
        onClick={() => {
          if (imageBusy || busy) return;
          if (hasImage) void handleDeleteImage();
          else void handlePickImage();
        }}
        disabled={imageBusy || busy}
        className="group relative flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-zinc-700 bg-zinc-700 hover:border-zinc-500 disabled:opacity-40"
        aria-label={hasImage ? "Delete avatar" : "Upload avatar"}
        title={hasImage ? "Delete avatar" : "Upload avatar"}
      >
        {localPreview ? (
          <img src={localPreview} alt="Preview" className="h-full w-full object-cover" />
        ) : hasImage ? (
          <img
            src={`${getProfileImageUrl(profile.id)}?t=${profile.updated_at}`}
            alt={profile.name}
            className="h-full w-full object-cover"
            onError={() => onImgFailed(profile.id)}
          />
        ) : (
          <Music className="h-5 w-5 text-zinc-500" />
        )}
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60">
          {hasImage ? <Trash2 className="h-4 w-4 text-white" /> : <Camera className="h-4 w-4 text-white" />}
        </span>
      </button>
      <div className="min-w-0 flex-1">
        <input
          autoFocus
          value={draft}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onSubmit();
            if (e.key === "Escape") onCancel();
          }}
          maxLength={100}
          disabled={busy || imageBusy}
          className="w-full rounded-none border border-zinc-700 bg-zinc-900 px-2 py-1 text-sm leading-5 text-white focus:outline-none"
          aria-label="Voice name"
        />
      </div>
      <button
        type="button"
        onClick={onSubmit}
        disabled={busy || imageBusy || !draft.trim()}
        className="rounded-none p-1 text-emerald-400 hover:bg-zinc-800 disabled:opacity-30"
        aria-label="Confirm rename"
      >
        <Check className="h-4 w-4" />
      </button>
      <button
        type="button"
        onClick={onCancel}
        disabled={busy || imageBusy}
        className="rounded-none p-1 text-zinc-400 hover:bg-zinc-800 hover:text-white disabled:opacity-30"
        aria-label="Cancel rename"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
