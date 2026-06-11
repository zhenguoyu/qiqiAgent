import { ChatAnthropic } from "@langchain/anthropic";
import { ChatOpenAI } from "@langchain/openai";
import type { BaseChatModel } from "@langchain/core/language_models/chat_models";

// 统一 LLM 行为参数，所有模型共用
const defaultModelParams = { temperature: 0.1, timeout: 30000 };

// 支持第三方兼容接口，未配置则使用 Anthropic 官方地址
const anthropicBaseUrl = process.env.ANTHROPIC_API_URL || undefined;

// 统一模型注入入口，避免各节点直接实例化
export function getModel(name?: string): BaseChatModel {
  switch (name) {
    case "sonnet":
      return new ChatAnthropic({
        model: "claude-sonnet-4-6",
        ...(anthropicBaseUrl && { clientOptions: { baseURL: anthropicBaseUrl } }),
        ...defaultModelParams,
      });
    case "openai":
      return new ChatOpenAI({
        model: "gpt-4o",
        ...defaultModelParams,
      });
    default:
      return new ChatAnthropic({
        model: "claude-opus-4-8",
        ...(anthropicBaseUrl && { clientOptions: { baseURL: anthropicBaseUrl } }),
        ...defaultModelParams,
      });
  }
}
