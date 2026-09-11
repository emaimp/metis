import type { VoiceProfile } from "../../services/voiceProfiles";

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null || !isFinite(seconds)) return null;
  return `${seconds.toFixed(1)}s`;
}

export function sortProfiles(profiles: VoiceProfile[]): VoiceProfile[] {
  return [...profiles].sort((a, b) => a.name.localeCompare(b.name));
}
