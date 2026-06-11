import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { readFileSync } from "fs";

// scan_code：纯文件读取，代码审查推理由 agent 思考节点完成，工具内禁止调用 LLM
export const scanCode = tool(
  ({ path }) => readFileSync(path, "utf-8"),
  {
    name: "scan_code",
    description: "读取源码文件内容，供 agent 进行代码审查或分析",
    schema: z.object({ path: z.string().describe("源码文件路径") }),
  }
);
