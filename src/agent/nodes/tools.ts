import { ToolNode } from "@langchain/langgraph/prebuilt";
import { tools } from "../../tools/index";

// 工具执行节点：由 LangGraph 内置 ToolNode 处理所有工具调用
export const toolNode = new ToolNode(tools);
