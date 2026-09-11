import { getApiUrl } from "./chat";

export const MAX_VOICE_BYTES = 10 * 1024 * 1024;

export interface VoiceProfile {
  id: string;
  name: string;
  filename: string;
  content_type: string;
  size: number;
  duration_seconds: number | null;
  ref_text: string | null;
  image_filename: string | null;
  image_content_type: string | null;
  image_size: number | null;
  has_image: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateVoiceProfileOptions {
  name: string;
  file: File;
  ref_text?: string;
  image?: File | null;
}

export interface CreateVoiceProfileResult {
  profile: VoiceProfile;
  warning?: string | null;
}

const IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"];

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

async function parseJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

function throwDetail(data: Record<string, unknown>, res: Response): never {
  const detail = typeof data.detail === "string" ? data.detail : `Error ${res.status}`;
  throw new Error(detail);
}

// GET /voices/profiles — metadata ordered by name, no bytes
export async function listVoiceProfiles(): Promise<VoiceProfile[]> {
  const res = await fetch(`${getApiUrl()}/voices/profiles`);
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (Array.isArray(data)) return data as unknown as VoiceProfile[];
  if (Array.isArray(data.profiles)) return data.profiles as unknown as VoiceProfile[];
  throw new Error("Unexpected server response");
}

// POST /voices/profiles — upload a .wav reference with a unique name
export async function createVoiceProfile(
  options: CreateVoiceProfileOptions
): Promise<CreateVoiceProfileResult> {
  const { name, file, ref_text, image } = options;
  if (!name.trim()) throw new Error("Name cannot be empty");
  if (name.trim().length > 100) throw new Error("Name must be 100 characters or less");
  const audioExt = getExtension(file.name);
  if (audioExt !== ".wav" && audioExt !== ".mp3") {
    throw new Error(`Reference must be a .wav or .mp3 file (got '${audioExt}')`);
  }
  if (file.size > MAX_VOICE_BYTES) {
    throw new Error(`Reference '${file.name}' exceeds ${MAX_VOICE_BYTES / (1024 * 1024)} MB limit`);
  }
  if (image) {
    const ext = getExtension(image.name);
    if (!IMAGE_EXTS.includes(ext)) {
      throw new Error(`Unsupported image extension '${ext}'. Allowed: ${IMAGE_EXTS.join(", ")}`);
    }
    if (image.size > MAX_VOICE_BYTES) {
      throw new Error(`Image '${image.name}' exceeds ${MAX_VOICE_BYTES / (1024 * 1024)} MB limit`);
    }
  }

  const formData = new FormData();
  formData.append("name", name.trim());
  formData.append("file", file);
  if (ref_text?.trim()) formData.append("ref_text", ref_text.trim());
  if (image) formData.append("image", image);

  const res = await fetch(`${getApiUrl()}/voices/profiles`, {
    method: "POST",
    body: formData,
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  const profile = (
    data.profile && typeof data.profile === "object" ? data.profile : data
  ) as unknown as VoiceProfile;
  if (!profile || typeof profile.id !== "string") throw new Error("Unexpected server response");
  const warning = typeof data.warning === "string" ? data.warning : null;
  return { profile, warning };
}

// PATCH /voices/profiles/{id} — rename
export async function renameVoiceProfile(id: string, name: string): Promise<VoiceProfile> {
  if (!name.trim()) throw new Error("Name cannot be empty");
  const res = await fetch(`${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name.trim() }),
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string") return data as unknown as VoiceProfile;
  throw new Error("Unexpected server response");
}

// PUT /voices/profiles/{id}/image — replace avatar
export async function updateVoiceProfileImage(id: string, image: File): Promise<VoiceProfile> {
  const ext = getExtension(image.name);
  if (!IMAGE_EXTS.includes(ext)) {
    throw new Error(`Unsupported image extension '${ext}'. Allowed: ${IMAGE_EXTS.join(", ")}`);
  }
  if (image.size > MAX_VOICE_BYTES) {
    throw new Error(`Image '${image.name}' exceeds ${MAX_VOICE_BYTES / (1024 * 1024)} MB limit`);
  }
  const formData = new FormData();
  formData.append("image", image);
  const res = await fetch(`${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}/image`, {
    method: "PUT",
    body: formData,
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string") return data as unknown as VoiceProfile;
  // Some backends return {profile: {...}}
  if (data.profile && typeof (data.profile as Record<string, unknown>).id === "string") {
    return data.profile as unknown as VoiceProfile;
  }
  throw new Error("Unexpected server response");
}

// DELETE /voices/profiles/{id}/image — remove avatar (falls back to initials)
export async function deleteVoiceProfileImage(id: string): Promise<VoiceProfile> {
  const res = await fetch(`${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}/image`, {
    method: "DELETE",
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string") return data as unknown as VoiceProfile;
  if (data.profile && typeof (data.profile as Record<string, unknown>).id === "string") {
    return data.profile as unknown as VoiceProfile;
  }
  // Some backends return {detail: "Image deleted"} — caller will refresh list
  if (typeof data.detail === "string") {
    const fresh = await fetch(`${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}`);
    const detail = await parseJson(fresh);
    if (fresh.ok && typeof detail.id === "string") return detail as unknown as VoiceProfile;
  }
  throw new Error("Unexpected server response");
}

// DELETE /voices/profiles/{id} — audios already generated are kept
export async function deleteVoiceProfile(id: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
}

export function getProfileAudioUrl(id: string): string {
  return `${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}/audio`;
}

export function getProfileImageUrl(id: string): string {
  return `${getApiUrl()}/voices/profiles/${encodeURIComponent(id)}/image`;
}
