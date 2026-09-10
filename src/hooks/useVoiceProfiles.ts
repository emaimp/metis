import { useCallback, useEffect, useState } from "react";
import { buildVoiceInstruction, getVoices, type VoiceCategory } from "../services/chat";
import { listVoiceProfiles, type VoiceProfile } from "../services/voiceProfiles";
import { sortProfiles } from "../components/voice/voiceUtils";

export interface UseVoiceProfilesReturn {
  voices: VoiceCategory[];
  voiceSelections: Record<string, string>;
  setVoiceSelections: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  voiceProfiles: VoiceProfile[];
  selectedProfileId: string | null;
  activeProfile: VoiceProfile | null;
  voiceForSend: string;
  voiceLabel: string;
  voiceFull: string;
  handleDesignChange: (categoryId: string, value: string | null) => void;
  handleProfileSelect: (id: string | null) => void;
  handleProfilesChanged: (profiles: VoiceProfile[], selectedId: string | null) => void;
  clearAllVoices: () => void;
}

export function useVoiceProfiles(): UseVoiceProfilesReturn {
  const [voices, setVoices] = useState<VoiceCategory[]>([]);
  const [voiceSelections, setVoiceSelections] = useState<Record<string, string>>({});
  const [voiceProfiles, setVoiceProfiles] = useState<VoiceProfile[]>([]);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);

  // Load design categories once and prune stale selections on refresh.
  useEffect(() => {
    let cancelled = false;
    getVoices()
      .then((cats) => {
        if (cancelled) return;
        setVoices(cats);
        const validIds = new Set(cats.map((c) => c.id));
        setVoiceSelections((prev) => {
          const next: Record<string, string> = {};
          for (const [k, v] of Object.entries(prev)) {
            if (validIds.has(k)) next[k] = v;
          }
          return next;
        });
      })
      .catch(() => {
        if (!cancelled) setVoices([]);
      });
    listVoiceProfiles()
      .then((profiles) => {
        if (!cancelled) setVoiceProfiles(sortProfiles(profiles));
      })
      .catch(() => {
        if (!cancelled) setVoiceProfiles([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeProfile = voiceProfiles.find((p) => p.id === selectedProfileId) ?? null;

  const handleDesignChange = useCallback((categoryId: string, value: string | null) => {
    setVoiceSelections((prev) => {
      const next = { ...prev };
      if (value === null) delete next[categoryId];
      else next[categoryId] = value;
      return next;
    });
    if (value !== null) setSelectedProfileId(null);
  }, []);

  const handleProfileSelect = useCallback((id: string | null) => {
    setSelectedProfileId(id);
    if (id !== null) setVoiceSelections({});
  }, []);

  const handleProfilesChanged = useCallback((profiles: VoiceProfile[], selectedId: string | null) => {
    setVoiceProfiles(profiles);
    setSelectedProfileId(selectedId);
  }, []);

  const clearAllVoices = useCallback(() => {
    setVoiceSelections({});
    setSelectedProfileId(null);
  }, []);

  const voiceForSend = buildVoiceInstruction(voiceSelections);
  const voiceLabel = activeProfile?.name ?? voiceSelections["gender"] ?? "default";
  const voiceFull = activeProfile ? `Cloned voice: ${activeProfile.name}` : voiceForSend || "default";

  return {
    voices,
    voiceSelections,
    setVoiceSelections,
    voiceProfiles,
    selectedProfileId,
    activeProfile,
    voiceForSend,
    voiceLabel,
    voiceFull,
    handleDesignChange,
    handleProfileSelect,
    handleProfilesChanged,
    clearAllVoices,
  };
}
