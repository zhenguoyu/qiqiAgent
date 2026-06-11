import { tool } from "@langchain/core/tools";
import { z } from "zod";

// 纯函数：白名单校验，不耦合其他模块
function isCommandAllowed(cmd: string, allowList: string[] | undefined): boolean {
  if (!allowList || allowList.length === 0) return false;
  const bannedKeywords = ["rm -rf", "sudo", "chmod 777", "> /etc/", "dd "];
  if (bannedKeywords.some(bad => cmd.includes(bad))) return false;
  return allowList.some(allow => cmd.startsWith(allow));
}

// shell：执行终端命令，前置白名单拦截
export const shell = tool(
  async ({ command, allowedCommands }) => {
    if (!isCommandAllowed(command, allowedCommands)) {
      return `拒绝执行：命令不在白名单或包含高危操作。命令：${command}`;
    }
    const proc = Bun.spawn(command.split(" "), { stdout: "pipe", stderr: "pipe" });
    const stdout = await new Response(proc.stdout).text();
    const stderr = await new Response(proc.stderr).text();
    const exitCode = await proc.exited;
    return JSON.stringify({ stdout, stderr, exitCode });
  },
  {
    name: "shell",
    description: "执行终端命令（受白名单限制）",
    schema: z.object({
      command: z.string().describe("要执行的命令"),
      allowedCommands: z.array(z.string()).optional().describe("允许的命令前缀白名单"),
    }),
  }
);
