import { useRef, useState } from "react";
import { Camera, Info, Music } from "lucide-react";
import { createVoiceProfile, type VoiceProfile } from "../../services/voiceProfiles";
import { fileFromPath, pickImageViaDialog, pickWavViaDialog, wavFileFromPath } from "../../services/fs";
import { sortProfiles } from "./voiceUtils";

interface Props {
  profiles: VoiceProfile[];
  onProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
}

export default function VoiceClonedForm({ profiles, onProfilesChanged }: Props) {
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
          <img src={upImagePreview} alt="Avatar preview" className="h-full w-full object-cover" />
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
        <span
          className="group relative flex h-6 w-6 shrink-0 items-center justify-center text-zinc-500 hover:text-zinc-300"
          aria-label="Audio duration info"
          tabIndex={0}
        >
          <Info className="h-4 w-4" />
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
  );
}
