import { useEffect, useRef, useState } from "react";
import { getProfileAudioUrl } from "../../services/voiceProfiles";
import type { VoiceProfile } from "../../services/voiceProfiles";
import VoiceClonedForm from "./VoiceClonedForm";
import VoiceProfileItem from "./VoiceProfileItem";

interface Props {
  profiles: VoiceProfile[];
  selectedProfileId: string | null;
  onProfileSelect: (id: string | null) => void;
  onProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
  refreshing: boolean;
  actionError: string | null;
  onActionError: (message: string) => void;
}

export default function VoiceClonedList({
  profiles,
  selectedProfileId,
  onProfileSelect,
  onProfilesChanged,
  refreshing,
  actionError,
  onActionError,
}: Props) {
  const [imgFailed, setImgFailed] = useState<Set<string>>(new Set());
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const previewRef = useRef<HTMLAudioElement | null>(null);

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

  useEffect(() => {
    return () => {
      previewRef.current?.pause();
    };
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <VoiceClonedForm profiles={profiles} onProfilesChanged={onProfilesChanged} />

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
          {profiles.map((profile) => (
            <VoiceProfileItem
              key={profile.id}
              profile={profile}
              selected={profile.id === selectedProfileId}
              previewActive={previewId === profile.id}
              previewPlaying={previewPlaying}
              onSelect={onProfileSelect}
              onProfilesChanged={onProfilesChanged}
              profiles={profiles}
              selectedProfileId={selectedProfileId}
              onPreviewToggle={togglePreview}
              onActionError={onActionError}
              imgFailed={imgFailed}
              onImgFailed={(id) => setImgFailed((prev) => new Set(prev).add(id))}
            />
          ))}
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
  );
}
