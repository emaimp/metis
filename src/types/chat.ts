// Chat domain types

export type Role = "user" | "assistant" | "system";

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp?: string;
  status?: "sending" | "sent" | "error";
  attachments?: { name: string; type: "document" | "image" }[];
  // For tool results, extra metadata for rendering rename cards
  toolMeta?: {
    kind: "rename";
    oldPath?: string;
    oldName?: string;
    newName?: string;
    extension?: string;
    sentinel?: boolean;
  };
}

// Tool definitions — extensible for future tools
export type ToolId = "@tool_rename";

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
];
