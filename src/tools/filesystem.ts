import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { readFileSync, writeFileSync } from "fs";

// read_file：读取本地文件内容
export const readFile = tool(
  ({ path }) => readFileSync(path, "utf-8"),
  {
    name: "read_file",
    description: "读取本地文件内容",
    schema: z.object({ path: z.string().describe("文件路径") }),
  }
);

// write_file：写入内容到本地文件
export const writeFile = tool(
  ({ path, content }) => {
    writeFileSync(path, content, "utf-8");
    return `已写入 ${path}`;
  },
  {
    name: "write_file",
    description: "写入内容到本地文件",
    schema: z.object({
      path: z.string().describe("文件路径"),
      content: z.string().describe("写入内容"),
    }),
  }
);
