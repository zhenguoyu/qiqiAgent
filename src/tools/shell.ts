import { tool } from "@langchain/core/tools";
import { z } from "zod";

// 纯函数：白名单校验，不耦合其他模块
// allowList 必须来自服务端 state，禁止由 LLM 参数控制
function isCommandAllowed(cmd: string, allowList: string[] | undefined): boolean {
  if (!allowList || allowList.length === 0) return false;
  const bannedKeywords = ["rm -rf", "sudo", "chmod 777", "> /etc/", "dd ", "curl | bash", "wget ", "python -c", "node -e", "eval "];
  if (bannedKeywords.some(bad => cmd.includes(bad))) return false;
  return allowList.some(allow => cmd.startsWith(allow));
}

// makeShellTool：工厂函数，allowedCommands 来自 state（服务端），不暴露给 LLM
export function makeShellTool(allowedCommands: string[] | undefined) {
  return tool(
    async ({ command }) => {
      if (!isCommandAllowed(command, allowedCommands)) {
        return `拒绝执行：命令不在白名单或包含高危操作。命令：${command}`;
      }
      // 使用 shell 解析避免 split(" ") 破坏带引号的参数
      const proc = Bun.spawn(["sh", "-c", command], { stdout: "pipe", stderr: "pipe" });
      const stdout = await new Response(proc.stdout).text();
      const stderr = await new Response(proc.stderr).text();
      const exitCode = await proc.exited;
      return JSON.stringify({ stdout, stderr, exitCode });
    },
    {
      name: "shell",
      description: "执行终端命令（受服务端白名单限制）",
      schema: z.object({
        command: z.string().describe("要执行的命令"),
      }),
    }
  );
}
