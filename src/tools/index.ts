import { shell } from "./shell";
import { readFile, writeFile } from "./filesystem";
import { scanCode } from "./scan_code";

// 统一工具注册表，agent 节点和 ToolNode 均从此导入
export const tools = [shell, readFile, writeFile, scanCode];
