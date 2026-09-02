// Chat domain types

export type Role = "user" | "assistant" | "system";

export interface Message {
  id: string;
  role: Role;
  content: string;
  timestamp?: string;
  status?: "sending" | "sent" | "error";
  attachments?: { name: string; type: "document" | "image" }[];
}
