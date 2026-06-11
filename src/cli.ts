import { createInterface } from "readline";
import { HumanMessage } from "@langchain/core/messages";
import { graph } from "./agent/graph";

const rl = createInterface({ input: process.stdin, output: process.stdout });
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
        if (
          event.event === "on_chat_model_stream" &&
          event.data?.chunk?.content
        ) {
          process.stdout.write(event.data.chunk.content as string);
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
