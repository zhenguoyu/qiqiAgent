import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";

// AgentState 是整个 graph 的共享状态，所有节点读写此对象
export const AgentState = Annotation.Root({
  // 必须显式挂载 reducer，否则多轮消息被覆盖
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
  }),
  taskPlan: Annotation<string | undefined>(),
  // 业务层填充 shell 命令白名单，空则拒绝所有写操作
  allowedShellCommands: Annotation<string[] | undefined>(),
});

export type AgentState = typeof AgentState.State;
