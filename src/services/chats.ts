import type {
  ChatDetail,
  ChatMeta,
  ChatSummary,
  MessageAudioResult,
  SendMessageResult,
  ServerMessage,
} from "../types/chat";
import { getApiUrl } from "./chat";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const ALLOWED_DOC_EXTS = [".txt", ".pdf", ".docx"];
const ALLOWED_IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".gif", ".webp", ".bmp"];

function getExtension(name: string): string {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

function validateAttachment(file: File, kind: "document" | "image"): void {
  const ext = getExtension(file.name);
  const allowed = kind === "document" ? ALLOWED_DOC_EXTS : ALLOWED_IMAGE_EXTS;
  if (!allowed.includes(ext)) {
    throw new Error(`Unsupported extension '${ext}'. Allowed: ${allowed.join(", ")}`);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error(
      `File '${file.name}' exceeds ${MAX_UPLOAD_BYTES / (1024 * 1024)} MB limit`
    );
  }
}

async function parseJson(res: Response): Promise<Record<string, unknown>> {
  return (await res.json().catch(() => ({}))) as Record<string, unknown>;
}

function throwDetail(data: Record<string, unknown>, res: Response): never {
  const detail =
    typeof data.detail === "string" ? data.detail : `Error ${res.status}`;
  throw new Error(detail);
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

function asServerMessage(v: unknown): ServerMessage {
  if (!isRecord(v)) throw new Error("Unexpected server response");
  return v as unknown as ServerMessage;
}

export async function listChats(): Promise<ChatSummary[]> {
  const res = await fetch(`${getApiUrl()}/chats`);
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (Array.isArray(data)) return data as unknown as ChatSummary[];
  // Some backends wrap in {chats: [...]} — tolerate it
  if (Array.isArray(data.chats)) return data.chats as unknown as ChatSummary[];
  throw new Error("Unexpected server response");
}

export async function createChat(title?: string): Promise<ChatSummary> {
  const res = await fetch(`${getApiUrl()}/chats`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(title?.trim() ? { title: title.trim() } : {}),
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string") return data as unknown as ChatSummary;
  throw new Error("Unexpected server response");
}

export async function getChat(chatId: string): Promise<ChatDetail> {
  const res = await fetch(`${getApiUrl()}/chats/${encodeURIComponent(chatId)}`);
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string" && Array.isArray(data.messages)) {
    return data as unknown as ChatDetail;
  }
  throw new Error("Unexpected server response");
}

export async function renameChat(chatId: string, title: string): Promise<ChatSummary> {
  if (!title.trim()) throw new Error("Title cannot be empty");
  const res = await fetch(`${getApiUrl()}/chats/${encodeURIComponent(chatId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: title.trim() }),
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (typeof data.id === "string") return data as unknown as ChatSummary;
  throw new Error("Unexpected server response");
}

export async function deleteChat(chatId: string): Promise<void> {
  const res = await fetch(`${getApiUrl()}/chats/${encodeURIComponent(chatId)}`, {
    method: "DELETE",
  });
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
}

export interface SendChatMessageOptions {
  chatId: string;
  message: string;
  model: string;
  document?: File | null;
  image?: File | null;
  tts?: boolean;
  voice?: string;
  voiceProfileId?: string;
  existingFiles?: string;
  existingCategories?: string;
}

// POST /chats/{id}/messages (multipart/form-data)
export async function sendChatMessage(
  options: SendChatMessageOptions
): Promise<SendMessageResult> {
  const {
    chatId,
    message,
    model,
    document,
    image,
    tts,
    voice,
    voiceProfileId,
    existingFiles,
    existingCategories,
  } = options;

  if (!chatId) throw new Error("chatId is required");
  if (!message || !message.trim()) throw new Error("Message cannot be empty");
  if (!model || !model.trim()) throw new Error("Model is required — select a model from GET /models");
  if (voice && voiceProfileId) {
    throw new Error("voice and voice_profile_id are mutually exclusive");
  }
  if (document && image) {
    throw new Error("You can only attach one file at a time (document or image)");
  }
  if (document) validateAttachment(document, "document");
  if (image) validateAttachment(image, "image");

  const formData = new FormData();
  formData.append("message", message);
  formData.append("model", model.trim());
  if (document) formData.append("document", document);
  if (image) formData.append("image", image);
  if (tts) formData.append("tts", "true");
  if (tts && voice) formData.append("voice", voice);
  if (tts && voiceProfileId) formData.append("voice_profile_id", voiceProfileId);
  if (existingFiles) formData.append("existing_files", existingFiles);
  if (existingCategories)
    formData.append("existing_categories", existingCategories);

  const res = await fetch(
    `${getApiUrl()}/chats/${encodeURIComponent(chatId)}/messages`,
    { method: "POST", body: formData }
  );
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);

  if (isRecord(data.user_message) && isRecord(data.assistant_message)) {
    const user_message = asServerMessage(data.user_message);
    const assistant_message = asServerMessage(data.assistant_message);
    const chat = data.chat as unknown as ChatMeta;
    if (typeof data.new_name === "string") {
      return { kind: "rename", new_name: data.new_name, user_message, assistant_message, chat };
    }
    if (typeof data.category === "string") {
      return { kind: "categorize", category: data.category, user_message, assistant_message, chat };
    }
    return {
      kind: "free",
      user_message,
      assistant_message,
      chat,
      audio_base64: typeof data.audio_base64 === "string" ? data.audio_base64 : null,
      mime_type: typeof data.mime_type === "string" ? data.mime_type : null,
      sample_rate: typeof data.sample_rate === "number" ? data.sample_rate : null,
    };
  }
  throw new Error("Unexpected server response");
}

// Raw-bytes download URLs (GET .../attachments/{id}, GET .../audios/{id})
export function getAttachmentUrl(chatId: string, attachmentId: string): string {
  return `${getApiUrl()}/chats/${encodeURIComponent(chatId)}/attachments/${encodeURIComponent(attachmentId)}`;
}

export function getAudioUrl(chatId: string, audioId: string): string {
  return `${getApiUrl()}/chats/${encodeURIComponent(chatId)}/audios/${encodeURIComponent(audioId)}`;
}

// POST /chats/{id}/messages/{msg_id}/audio — idempotent, optional ?voice= or ?voice_profile_id= (exclusive)
export async function requestMessageAudio(
  chatId: string,
  messageId: string,
  voice?: string,
  voiceProfileId?: string
): Promise<MessageAudioResult> {
  if (voice && voiceProfileId) {
    throw new Error("voice and voice_profile_id are mutually exclusive");
  }
  const params = voiceProfileId
    ? `?voice_profile_id=${encodeURIComponent(voiceProfileId)}`
    : voice
      ? `?voice=${encodeURIComponent(voice)}`
      : "";
  const res = await fetch(
    `${getApiUrl()}/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/audio${params}`,
    { method: "POST" }
  );
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
  if (
    isRecord(data.audio) &&
    typeof data.audio_base64 === "string" &&
    typeof data.mime_type === "string" &&
    typeof data.sample_rate === "number"
  ) {
    return data as unknown as MessageAudioResult;
  }
  throw new Error("Unexpected server response");
}

// DELETE /chats/{id}/messages/{msg_id}/audio — drops the saved TTS so it can be regenerated
export async function deleteMessageAudio(chatId: string, messageId: string): Promise<void> {
  const res = await fetch(
    `${getApiUrl()}/chats/${encodeURIComponent(chatId)}/messages/${encodeURIComponent(messageId)}/audio`,
    { method: "DELETE" }
  );
  const data = await parseJson(res);
  if (!res.ok) throwDetail(data, res);
}
