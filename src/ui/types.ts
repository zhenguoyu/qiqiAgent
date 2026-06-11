export type MessageRole = "user" | "agent" | "tool";
export type ToolStatus = "running" | "done" | "error";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  toolName?: string;   // tool 消息专用
  status?: ToolStatus; // tool 消息专用
}
