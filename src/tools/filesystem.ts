import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { readFileSync, writeFileSync } from "fs";
import { resolve } from "path";

// 路径沙箱：确保操作限制在工作目录内，防止路径遍历和敏感文件访问
function assertSafePath(filePath: string): string {
  const root = resolve(process.cwd());
  const safe = resolve(filePath);
  if (!safe.startsWith(root)) {
    throw new Error(`路径超出工作区范围：${filePath}`);
  }
  return safe;
}

// read_file：读取工作区内文件内容
export const readFile = tool(
  ({ path }) => {
    try {
      return readFileSync(assertSafePath(path), "utf-8");
    } catch (err) {
      return `读取失败：${err instanceof Error ? err.message : String(err)}`;
    }
  },
  {
    name: "read_file",
    description: "读取工作区内文件内容",
    schema: z.object({ path: z.string().describe("文件路径（工作区内）") }),
  }
);

// write_file：写入内容到工作区内文件
export const writeFile = tool(
  ({ path, content }) => {
    try {
      writeFileSync(assertSafePath(path), content, "utf-8");
      return `已写入 ${path}`;
    } catch (err) {
      return `写入失败：${err instanceof Error ? err.message : String(err)}`;
    }
  },
  {
    name: "write_file",
    description: "写入内容到工作区内文件",
    schema: z.object({
      path: z.string().describe("文件路径（工作区内）"),
      content: z.string().describe("写入内容"),
    }),
  }
);
