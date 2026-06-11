import type { AgentState } from "../agent/state";

// 模板函数预留 state 动态注入，后续业务拼接 projectRoot、allowedCommands 等变量
export function getSystemPrompt(state?: Partial<AgentState>): string {
  let prompt = "你是工程开发助手，严格使用工具完成用户需求。";

  if (state?.allowedShellCommands?.length) {
    prompt += `\n允许执行的 shell 命令前缀：${state.allowedShellCommands.join(", ")}`;
  }

  return prompt;
}
