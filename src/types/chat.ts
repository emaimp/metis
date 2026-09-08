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
  attachments?: { name: string; type: "document" | "image"; previewUrl?: string; path?: string; textPreview?: string }[];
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
