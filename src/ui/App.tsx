import React, { useState, useCallback, useEffect, useRef } from "react";
import { Box, Text, Static } from "ink";
import { HumanMessage } from "@langchain/core/messages";
import { graph } from "../agent/graph";
import { MessageItem } from "./MessageList";
import { InputBar } from "./InputBar";
import { debugLog } from "./debugLogger";
import type { Message } from "./types";
import { startOAuthFlow } from "../services/dqd/auth/server";
import { loadToken, type TokenData } from "../services/dqd/auth/token";

const threadConfig = { configurable: { thread_id: "local-cli-session-001" } };

let idCounter = 0;
const nextId = () => String(++idCounter);

export function App() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [streaming, setStreaming] = useState("");
  const [toolStatus, setToolStatus] = useState<Message | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const dqdToken = useRef<TokenData | undefined>(undefined);

  // 启动时从文件加载 token 进内存
  useEffect(() => {
    loadToken().then(t => { dqdToken.current = t ?? undefined; });
  }, []);

  const handleSubmit = useCallback(async (text: string) => {
    if (text.trim() === "/login") {
      setIsLoading(true);
      setMessages(prev => [...prev, { id: nextId(), role: "user", content: text }]);
      try {
        const token = await startOAuthFlow("test-inner-get");
        dqdToken.current = token;
        // 同步写入 graph state，后续 tool 可从 state.dqdToken 读取
        await graph.updateState(threadConfig, { dqdToken: token });
        setMessages(prev => [...prev, { id: nextId(), role: "agent", content: "✅ 登录成功" }]);
      } catch (err) {
        setMessages(prev => [...prev, { id: nextId(), role: "agent", content: `登录失败: ${err instanceof Error ? err.message : String(err)}` }]);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // 追加用户消息
    setMessages(prev => [...prev, { id: nextId(), role: "user", content: text }]);
    setIsLoading(true);
    setStreaming("");

    let agentText = "";

    try {
      debugLog("USER", text);
      const stream = graph.streamEvents(
        {
          messages: [new HumanMessage(text)],
          allowedShellCommands: ["ls", "echo", "cat", "git", "bun", "pwd", "find", "grep", "curl", "node", "mkdir", "cp", "mv", "touch"],
          dqdToken: dqdToken.current,
        },
        { ...threadConfig, version: "v2" }
      );

      for await (const event of stream) {
        if (event.event === "on_chat_model_start") {
          // 记录提交给 LLM 的完整输入（messages + tools schema）
          debugLog("LLM_INPUT", {
            messages: event.data?.input?.messages?.map((m: any) => ({
              role: m._getType?.() ?? m.type,
              content: typeof m.content === "string" ? m.content.slice(0, 200) : m.content,
            })),
            tools: event.data?.input?.tools?.map((t: any) => t.function?.name ?? t.name),
          });
        } else if (event.event === "on_chat_model_stream") {
          const content = event.data?.chunk?.content;
          if (typeof content === "string" && content) {
            agentText += content;
            setStreaming(agentText);
          } else if (Array.isArray(content)) {
            for (const block of content) {
              if (block && typeof block === "object" && "text" in block && typeof block.text === "string" && block.text) {
                agentText += block.text;
                setStreaming(agentText);
              }
            }
          }
        } else if (event.event === "on_chat_model_end") {
          const toolCalls = event.data?.output?.tool_calls;
          if (Array.isArray(toolCalls) && toolCalls.length > 0) {
            debugLog("AGENT_THINKING", toolCalls);
          }
        } else if (event.event === "on_tool_start") {
          const toolName = event.name ?? "tool";
          const input = JSON.stringify(event.data?.input ?? "");
          debugLog("TOOL_START", { toolName, input: event.data?.input });
          setToolStatus({ id: nextId(), role: "tool", status: "running", toolName, content: input });
        } else if (event.event === "on_tool_end") {
          const toolName = event.name ?? "tool";
          debugLog("TOOL_END", { toolName, output: event.data?.output });
          const doneMsg: Message = { id: nextId(), role: "tool", status: "done", toolName, content: "" };
          setToolStatus(null);
          setMessages(prev => [...prev, doneMsg]);
        } else if (event.event === "on_tool_error") {
          const toolName = event.name ?? "tool";
          debugLog("TOOL_ERROR", { toolName, error: event.data?.error });
          const errMsg: Message = { id: nextId(), role: "tool", status: "error", toolName, content: String(event.data?.error ?? "") };
          setToolStatus(null);
          setMessages(prev => [...prev, errMsg]);
        }
      }

      // 流结束，追加 agent 回复并记录完整响应
      if (agentText) {
        debugLog("AGENT", agentText);
        setMessages(prev => [...prev, { id: nextId(), role: "agent", content: agentText }]);
      }
    } catch (err) {
      debugLog("ERROR", err instanceof Error ? err.message + "\n" + err.stack : String(err));
      setMessages(prev => [...prev, { id: nextId(), role: "agent", content: `错误: ${err instanceof Error ? err.message : String(err)}` }]);
    } finally {
      setStreaming("");
      setToolStatus(null);
      setIsLoading(false);
    }
  }, []);

  return (
    <Box flexDirection="column">
      {/* 已完成消息，只增不重渲 */}
      <Static items={messages}>
        {(msg) => <MessageItem key={msg.id} message={msg} />}
      </Static>

      {/* 工具执行中状态 */}
      {toolStatus && <MessageItem message={toolStatus} />}

      {/* 流式输出中的 agent 回复 */}
      {streaming ? <Text>{streaming}</Text> : null}

      {/* 固定底部输入框 */}
      <InputBar isDisabled={isLoading} onSubmit={handleSubmit} />
    </Box>
  );
}
