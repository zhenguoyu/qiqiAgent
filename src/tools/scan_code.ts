import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { readFileSync } from "fs";
import { resolve } from "path";

// scan_code：纯文件读取，代码审查推理由 agent 思考节点完成，工具内禁止调用 LLM
export const scanCode = tool(
  ({ path }) => {
    try {
      const root = resolve(process.cwd());
      const safe = resolve(path);
      if (!safe.startsWith(root)) throw new Error(`路径超出工作区范围：${path}`);
      return readFileSync(safe, "utf-8");
    } catch (err) {
      return `读取失败：${err instanceof Error ? err.message : String(err)}`;
    }
  },
  {
    name: "scan_code",
    description: "读取工作区内源码文件，供 agent 进行代码审查或分析",
    schema: z.object({ path: z.string().describe("源码文件路径（工作区内）") }),
  }
);
