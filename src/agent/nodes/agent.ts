import { SystemMessage } from "@langchain/core/messages";
import type { Runnable } from "@langchain/core/runnables";
import { getModel } from "../../models";
import { getSystemPrompt } from "../../prompts/system";
import { tools } from "../../tools/index";
import type { AgentState } from "../state";

// 思考节点：所有 LLM 推理（含代码审查）在此完成，禁止工具内部调用模型
export async function agentNode(state: AgentState) {
  const model: Runnable = getModel().bindTools!(tools);
  const systemPrompt = getSystemPrompt(state);

  const messages = [new SystemMessage(systemPrompt), ...state.messages];
  const response = await model.invoke(messages);
  return { messages: [response] };
}
