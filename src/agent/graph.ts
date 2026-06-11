import { StateGraph, MemorySaver, END } from "@langchain/langgraph";
import { AIMessage } from "@langchain/core/messages";
import { AgentState } from "./state";
import { agentNode } from "./nodes/agent";
import { makeToolNode } from "./nodes/tools";

// 路由函数：纯 TS 判断，业务流程硬编码，禁止依赖 LLM 控制流转
function routeAfterAgent(state: AgentState): string {
  const lastMsg = state.messages.at(-1);
  // 用 tool_calls 字段判断，兼容 AIMessage 和 AIMessageChunk
  const hasToolCall = Array.isArray((lastMsg as any)?.tool_calls) && (lastMsg as any).tool_calls.length > 0;

  // 未来扩展点：
  // if (state.needHumanReview) return "human_review";
  // if (state.testFailed) return "rewrite_code";

  return hasToolCall ? "tools" : END;
}

// 工具节点包装：按 state 动态构建（shell 白名单来自 state，不由 LLM 控制）
async function toolNodeWrapper(state: AgentState) {
  return makeToolNode(state).invoke(state);
}

const builder = new StateGraph(AgentState)
  .addNode("agent", agentNode)
  .addNode("tools", toolNodeWrapper)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", routeAfterAgent)
  .addEdge("tools", "agent"); // 工具执行后必须回流到 agent 思考节点

// MemorySaver 提供会话持久化，后续替换 RedisSaver 只改此处
const checkpointer = new MemorySaver();
export const graph = builder.compile({ checkpointer });
