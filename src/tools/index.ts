import { readFile, writeFile } from "./filesystem";
import { scanCode } from "./scan_code";

// shell 工具通过 makeShellTool 工厂按 state 动态创建，不在此注册
// agentNode 在调用时从 state.allowedShellCommands 构建
export const staticTools = [readFile, writeFile, scanCode];
