import type { VoiceProfile } from "../../services/voiceProfiles";

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatDuration(seconds: number | null): string | null {
  if (seconds === null || !isFinite(seconds)) return null;
  return `${seconds.toFixed(1)}s`;
}

export function sortProfiles(profiles: VoiceProfile[]): VoiceProfile[] {
  return [...profiles].sort((a, b) => a.name.localeCompare(b.name));
}
