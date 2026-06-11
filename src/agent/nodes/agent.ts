import { SystemMessage } from "@langchain/core/messages";
import type { Runnable } from "@langchain/core/runnables";
import { getModel } from "../../models";
import { getSystemPrompt } from "../../prompts/system";
import { staticTools } from "../../tools/index";
import { makeShellTool } from "../../tools/shell";
import type { AgentState } from "../state";

// 思考节点：所有 LLM 推理在此完成，工具内禁止调用模型
// shell 工具按 state.allowedShellCommands 动态构建，allowlist 来自服务端 state，不由 LLM 控制
export async function agentNode(state: AgentState) {
  const tools = [...staticTools, makeShellTool(state.allowedShellCommands)];
  const model: Runnable = getModel().bindTools!(tools);
  const systemPrompt = getSystemPrompt(state);

  const messages = [new SystemMessage(systemPrompt), ...state.messages];
  const response = await model.invoke(messages);
  return { messages: [response] };
}
