// Chat domain types

export type Role = "user" | "assistant" | "system";

export type BulkItemStatus = "proposed" | "unassigned" | "failed" | "renamed" | "moved";

export interface BulkRenameItem {
  oldPath: string;
  oldName: string;
  extension: string;
  newName?: string;
  category?: string;
  status: BulkItemStatus;
  error?: string;
}

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp?: string;
  durationMs?: number;
  status?: "sending" | "sent" | "error";
  attachments?: { name: string; type: "document" | "image"; previewUrl?: string; path?: string; textPreview?: string; url?: string }[];
  serverChatId?: string;
  audioId?: string | null;
  // For tool results, extra metadata for rendering cards
  toolMeta?:
    | {
        kind: "rename";
        oldPath?: string;
        oldName?: string;
        newName?: string;
        extension?: string;
        sentinel?: boolean;
      }
    | {
        kind: "bulk_rename";
        dir: string;
        instruction: string;
        items: BulkRenameItem[];
        phase: "proposing" | "preview" | "applying" | "done";
        progress?: { current: number; total: number };
      }
    | {
        kind: "categorize";
        oldPath?: string;
        oldName?: string;
        category?: string;
        sentinel?: boolean;
      }
    | {
        kind: "bulk_categorize";
        dir: string;
        instruction: string;
        items: BulkRenameItem[];
        phase: "proposing" | "preview" | "applying" | "done";
        progress?: { current: number; total: number };
      };
}

// ---- Persistent chats API — server shapes ----

export type ServerRole = "user" | "assistant";

export interface ChatSummary {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  message_count?: number;
}

export interface ServerAttachment {
  id: string;
  filename: string;
  content_type: string;
  size: number;
}

export interface ServerAudio {
  id: string;
  mime_type: string;
  sample_rate: number;
  size: number;
  created_at: string;
}

export interface ServerMessage {
  id: string;
  chat_id: string;
  role: ServerRole;
  content: string;
  model: string | null;
  created_at: string;
  response_time_ms: number | null;
  attachments: ServerAttachment[];
  audio: ServerAudio | null;
}

export interface ChatDetail {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
  messages: ServerMessage[];
}

export interface ChatMeta {
  id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export type SendMessageResult =
  | {
      kind: "free";
      user_message: ServerMessage;
      assistant_message: ServerMessage;
      chat: ChatMeta;
      audio_base64: string | null;
      mime_type: string | null;
      sample_rate: number | null;
    }
  | {
      kind: "rename";
      new_name: string;
      user_message: ServerMessage;
      assistant_message: ServerMessage;
      chat: ChatMeta;
    }
  | {
      kind: "categorize";
      category: string;
      user_message: ServerMessage;
      assistant_message: ServerMessage;
      chat: ChatMeta;
    };

export interface MessageAudioResult {
  audio: ServerAudio;
  audio_base64: string;
  mime_type: string;
  sample_rate: number;
}

// ---- Streaming (POST /chats/{id}/messages/stream, SSE) ----

export type StreamDonePayload = Extract<SendMessageResult, { kind: "free" }> & {
  tts_error: string | null;
};

export interface StreamCallbacks {
  onDelta: (text: string) => void;
}

// Tool definitions — extensible for future tools
export type ToolId = "@tool_rename" | "@tool_categorize";

export interface ToolDef {
  id: ToolId;
  label: string;
  description: string;
  requiresDocument: boolean;
}

export const TOOL_DEFS: ToolDef[] = [
  {
    id: "@tool_rename",
    label: "@tool_rename",
    description: "Propose a descriptive filename (max 3 words)",
    requiresDocument: true,
  },
  {
    id: "@tool_categorize",
    label: "@tool_categorize",
    description: "Move to a category folder (one word)",
    requiresDocument: true,
  },
];
