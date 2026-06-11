import { StateGraph, MemorySaver, END } from "@langchain/langgraph";
import { AIMessage } from "@langchain/core/messages";
import { AgentState } from "./state";
import { agentNode } from "./nodes/agent";
import { toolNode } from "./nodes/tools";

// 路由函数：纯 TS 判断，业务流程硬编码，禁止依赖 LLM 控制流转
function routeAfterAgent(state: AgentState): string {
  const lastMsg = state.messages.at(-1);
  const hasToolCall =
    lastMsg instanceof AIMessage && (lastMsg.tool_calls?.length ?? 0) > 0;

  // 未来扩展点：
  // if (state.needHumanReview) return "human_review";
  // if (state.testFailed) return "rewrite_code";

  return hasToolCall ? "tools" : END;
}

const builder = new StateGraph(AgentState)
  .addNode("agent", agentNode)
  .addNode("tools", toolNode)
  .addEdge("__start__", "agent")
  .addConditionalEdges("agent", routeAfterAgent)
  .addEdge("tools", "agent"); // 工具执行后必须回流到 agent 思考节点

// MemorySaver 提供会话持久化，后续替换 RedisSaver 只改此处
const checkpointer = new MemorySaver();
export const graph = builder.compile({ checkpointer });
