export interface VoiceCategory {
  id: string;
  label: string;
  attributes: string[];
}

// Style only applies with moderate pitch — drop it otherwise so the
// backend never receives an ineffective combination.
export function buildVoiceInstruction(selections: Record<string, string>): string {
  const pitch = selections["pitch"];
  const styleAllowed = !!pitch && pitch.toLowerCase() === "moderate pitch";
  const parts: string[] = [];
  for (const [id, value] of Object.entries(selections)) {
    if (!value) continue;
    if (id === "style" && !styleAllowed) continue;
    parts.push(value);
  }
  return parts.join(", ");
}

// Resolve API base URL from env, fallback to local FastAPI
export function getApiUrl(): string {
  const url = import.meta.env.VITE_API_URL as string | undefined;
  return (url ?? "http://localhost:8000").replace(/\/$/, "");
}

// Fetch active models from GET /models
export async function getModels(): Promise<string[]> {
  const apiUrl = getApiUrl();
  const res = await fetch(`${apiUrl}/models`);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = (data.detail as string) || `Error ${res.status}`;
    throw new Error(detail);
  }
  if (Array.isArray(data.models)) return data.models as string[];
  throw new Error("Unexpected server response");
}

// Fetch voice categories from GET /voices
export async function getVoices(): Promise<VoiceCategory[]> {
  const apiUrl = getApiUrl();
  const res = await fetch(`${apiUrl}/voices`);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = (data.detail as string) || `Error ${res.status}`;
    throw new Error(detail);
  }
  if (Array.isArray((data as { categories?: unknown }).categories)) {
    return (data as { categories: VoiceCategory[] }).categories;
  }
  return [];
}
