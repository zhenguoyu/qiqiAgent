import { createInterface } from "readline";
import { HumanMessage } from "@langchain/core/messages";
import { graph } from "./agent/graph";

const rl = createInterface({ input: process.stdin, output: process.stdout });
// thread_id 固定用于本地 CLI 会话，后续可改为 UUID 或 CLI 参数
const threadConfig = { configurable: { thread_id: "local-cli-session-001" } };

console.log('AI Agent 已启动，输入 "exit" 退出\n');

function prompt() {
  rl.question("你: ", async (input) => {
    const text = input.trim();
    if (!text || text === "exit") {
      console.log("再见！");
      rl.close();
      return;
    }

    process.stdout.write("Agent: ");

    try {
      const stream = graph.streamEvents(
        { messages: [new HumanMessage(text)] },
        { ...threadConfig, version: "v2" }
      );

      for await (const event of stream) {
        if (event.event === "on_chat_model_stream") {
          const chunk = event.data?.chunk;
          // content 可能是字符串或 ContentBlock[]，只处理字符串类型
          const content = chunk?.content;
          if (typeof content === "string" && content) {
            process.stdout.write(content);
          }
        }
      }
    } catch (err) {
      console.error("\n错误:", err);
    }

    process.stdout.write("\n\n");
    prompt();
  });
}

prompt();
