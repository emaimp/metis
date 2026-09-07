export interface VoiceCategory {
  id: string;
  label: string;
  attributes: string[];
}

export interface ChatOptions {
  message: string;
  document?: File | null;
  image?: File | null;
  model?: string;
  tts?: boolean;
  voice?: string;
  existingCategories?: string;
  existingFiles?: string;
}

export type ChatSuccess =
  | { response: string; audio_base64?: string; mime_type?: string; sample_rate?: number }
  | { new_name: string }
  | { category: string };

const ALLOWED_DOC_EXTS = [".txt", ".pdf", ".docx"];
const ALLOWED_IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"];

// Extract file extension (including dot) in lowercase
function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

// Validate a single file against allowed extensions
export function validateFile(
  file: File,
  kind: "document" | "image"
): string | null {
  const ext = getExtension(file.name);
  const allowed = kind === "document" ? ALLOWED_DOC_EXTS : ALLOWED_IMAGE_EXTS;
  if (!allowed.includes(ext)) {
    return `Unsupported extension '${ext}'. Allowed: ${allowed.join(", ")}`;
  }
  return null;
}

// Resolve API base URL from env, fallback to local FastAPI
export function getApiUrl(): string {
  const url = import.meta.env.VITE_API_URL as string | undefined;
  return (url ?? "http://localhost:8000").replace(/\/$/, "");
}

// Fetch Ollama models from GET /models
export async function getModels(): Promise<string[]> {
  const apiUrl = getApiUrl();
  const res = await fetch(`${apiUrl}/models`);
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail = (data.detail as string) || `Error ${res.status}`;
    throw new Error(detail);
  }
  if (Array.isArray(data.models)) return data.models as string[];
  return [];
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

// Send a chat request to POST /chat (multipart/form-data)
export async function postChat(options: ChatOptions): Promise<ChatSuccess> {
  const { message, document, image, model, tts, voice, existingCategories, existingFiles } = options;

  if (!message || !message.trim()) {
    throw new Error("Message cannot be empty");
  }

  // Only one attachment at a time (document OR image)
  if (document && image) {
    throw new Error("You can only attach one file at a time (document or image)");
  }

  if (document) {
    const err = validateFile(document, "document");
    if (err) throw new Error(err);
  }
  if (image) {
    const err = validateFile(image, "image");
    if (err) throw new Error(err);
  }

  const formData = new FormData();
  formData.append("message", message);
  if (document) formData.append("document", document);
  if (image) formData.append("image", image);
  if (model) formData.append("model", model);
  if (tts) formData.append("tts", "true");
  if (tts && voice) formData.append("voice", voice);
  if (existingCategories) formData.append("existing_categories", existingCategories);
  if (existingFiles) formData.append("existing_files", existingFiles);

  const apiUrl = getApiUrl();
  const res = await fetch(`${apiUrl}/chat`, {
    method: "POST",
    body: formData,
  });

  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;

  if (!res.ok) {
    const detail = (data.detail as string) || `Error ${res.status}`;
    throw new Error(detail);
  }

  // Valid responses
  if (typeof data.response === "string")
    return {
      response: data.response,
      audio_base64: typeof data.audio_base64 === "string" ? data.audio_base64 : undefined,
      mime_type: typeof data.mime_type === "string" ? data.mime_type : undefined,
      sample_rate: typeof data.sample_rate === "number" ? data.sample_rate : undefined,
    };
  if (typeof data.new_name === "string") return { new_name: data.new_name };
  if (typeof data.category === "string") return { category: data.category };

  // Fallback for unexpected payload
  throw new Error("Unexpected server response");
}
