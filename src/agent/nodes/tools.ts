import { ToolNode } from "@langchain/langgraph/prebuilt";
import { staticTools } from "../../tools/index";
import { makeShellTool } from "../../tools/shell";
import type { AgentState } from "../state";

// 工具执行节点：按 state 动态构建工具列表，确保 shell 白名单来自服务端 state
export function makeToolNode(state: AgentState) {
  const tools = [...staticTools, makeShellTool(state.allowedShellCommands)];
  return new ToolNode(tools);
}
