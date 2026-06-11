# LangGraph.js AI Agent 实施计划

**日期：** 2026-06-11  
**设计文档：** `docs/superpowers/specs/2026-06-11-langgraph-agent-design.md`

---

## 阶段一：环境初始化

### 任务 1.1 — 初始化 Bun 项目
```bash
cd /Users/work/source/langchain
bun init -y
```
产出：`package.json`, `tsconfig.json`, `index.ts`

### 任务 1.2 — 配置 tsconfig.json
覆盖为严格模式配置（追加 `esModuleInterop`、`resolveJsonModule` 避免 SDK 导入报错）：
```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "skipLibCheck": true,
    "outDir": "dist"
  },
  "include": ["src/**/*"]
}
```

### 任务 1.3 — 安装依赖
```bash
bun add @langchain/langgraph @langchain/core langchain @anthropic-ai/sdk @langchain/anthropic @langchain/openai zod
bun add -d @types/node
```

### 任务 1.4 — 配置 .env
创建 `.env` 和 `.env.example`：
```
# 模型 API Key
ANTHROPIC_API_KEY=
OPENAI_API_KEY=

# 网络代理（系统全局请求 + 模型 API 请求均走此代理）
https_proxy=http://127.0.0.1:7897
http_proxy=http://127.0.0.1:7897
all_proxy=socks5://127.0.0.1:7897
```

### 任务 1.5 — 配置 package.json scripts
```json
{
  "scripts": {
    "dev": "bun run src/cli.ts",
    "typecheck": "tsc --noEmit",
    "build": "bun build --compile ./src/cli.ts --outfile=agent-cli"
  }
}
```

验收：`bun run typecheck` 无报错。

---

## 阶段二：核心框架

### 任务 2.1 — `src/agent/state.ts`
用 `Annotation.Root` 显式挂载 reducer：
```typescript
import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";

export const AgentState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer, // 必须显式挂载，否则多轮消息被覆盖
  }),
  taskPlan: Annotation<string | undefined>(),
  allowedShellCommands: Annotation<string[] | undefined>(), // 业务层填充 shell 白名单
});
export type AgentState = typeof AgentState.State;
```

### 任务 2.2 — `src/models.ts`
实现 `getModel(name?: string): BaseChatModel`：
- 默认返回 `ChatAnthropic`（`claude-opus-4-8`）
- 支持 `"sonnet"` → `claude-sonnet-4-6`
- 支持 `"openai"` → `ChatOpenAI`（`gpt-4o`）
- 从 `process.env` 读取 API key，无硬编码
- 统一默认参数：
```typescript
const defaultModelParams = { temperature: 0.1, timeout: 30000 };
```

### 任务 2.3 — `src/prompts/system.ts`
导出模板函数（不导出静态字符串），预留 state 变量动态注入：
```typescript
export const getSystemPrompt = (state?: Partial<AgentState>): string => {
  let prompt = "你是工程开发助手，严格使用工具完成用户需求";
  // 后续拼接 state.projectRoot、allowedShellCommands 等变量
  return prompt;
};
```

### 任务 2.4 — `src/agent/nodes/agent.ts`
思考节点：
- 接收 `AgentState`，调用 `getModel()` + 绑定工具列表
- 所有推理（含代码审查）在此节点完成，禁止工具内部调用 LLM
- 返回 `{ messages: [AIMessage] }`

### 任务 2.5 — `src/agent/nodes/tools.ts`
工具执行节点：
- 使用 LangGraph 内置 `ToolNode`，传入工具列表
- 直接 re-export，不额外封装

### 任务 2.6 — `src/agent/graph.ts`
组装图，包含完整初始化骨架：
```typescript
import { StateGraph, MemorySaver } from "@langchain/langgraph";
import { AgentState } from "./state";
import { agentNode } from "./nodes/agent";
import { toolNode } from "./nodes/tools";

const builder = new StateGraph(AgentState)
  .addNode("agent", agentNode)
  .addNode("tools", toolNode)
  .setEntryPoint("agent")
  .addConditionalEdges("agent", routeAfterAgent)
  .addEdge("tools", "agent"); // ⚠️ 必须有，工具执行后回流到 agent 思考节点，不加则工具调用后直接结束

const checkpointer = new MemorySaver(); // 后续替换 RedisSaver 只改此处
export const graph = builder.compile({ checkpointer });
```

路由函数预留扩展占位：
```typescript
function routeAfterAgent(state: AgentState) {
  const lastMsg = state.messages.at(-1);
  const hasToolCall = !!lastMsg?.tool_calls?.length;

  // 未来扩展点：
  // if (state.needHumanReview) return "human_review";
  // if (state.testFailed) return "rewrite_code";

  if (hasToolCall) return "tools";
  return "__end__";
}
```

验收：`bun run typecheck` 无报错。

---

## 阶段三：内置工具

### 任务 3.1 — `src/tools/shell.ts`
`tool()` + Zod schema：
- 输入：`{ command: string }`
- 前置拦截：文件顶部实现纯函数 `isCommandAllowed`，不耦合其他模块：
```typescript
function isCommandAllowed(cmd: string, allowList: string[] | undefined): boolean {
  if (!allowList || allowList.length === 0) return false;
  const bannedKeywords = ["rm -rf", "sudo", "chmod 777", "> /etc/", "dd "];
  if (bannedKeywords.some(bad => cmd.includes(bad))) return false;
  return allowList.some(allow => cmd.startsWith(allow));
}
```
- 执行：`Bun.spawn`
- 输出：`{ stdout, stderr, exitCode }`

### 任务 3.2 — `src/tools/filesystem.ts`
两个工具：
- `read_file`：输入 `{ path: string }`，输出文件内容
- `write_file`：输入 `{ path: string, content: string }`，输出确认

### 任务 3.3 — `src/tools/scan_code.ts`
纯文件读取工具（替代原 `code_review`）：
- 输入：`{ path: string }`
- 输出：文件内容（代码审查推理由 `agent` 节点完成，工具内禁止调用 LLM）

### 任务 3.4 — `src/tools/index.ts`
统一导出工具数组：
```typescript
export const tools = [shell, readFile, writeFile, scanCode];
```

---

## 阶段四：CLI 入口

### 任务 4.1 — `src/cli.ts`
- 用 `readline` 实现交互循环
- 显式传入 `thread_id` 适配 checkpointer 会话隔离：
```typescript
const threadConfig = { configurable: { thread_id: "local-cli-session-001" } };
const stream = graph.stream({ messages: [new HumanMessage(userInput)] }, threadConfig);
```
- 流式打印 `AIMessageChunk` 内容
- `exit` / `Ctrl+C` 退出

---

## 阶段五：验证

### 任务 5.1 — 类型检查
```bash
bun run typecheck
```
期望：0 errors

### 任务 5.2 — 冒烟测试
```bash
bun run dev
```
输入：`你好，介绍一下你自己`  
期望：流式输出 AI 回复，无报错

### 任务 5.3 — 工具调用测试
输入：`执行命令 echo hello world`  
期望：Agent 调用 `shell` 工具，通过白名单检查，输出 `hello world`

### 任务 5.4 — 多轮记忆测试
输入第一轮：`我叫张三`  
输入第二轮：`我叫什么名字？`  
期望：Agent 正确回答 `张三`（验证 `messagesStateReducer` + `MemorySaver` 生效）

---

## 文件清单（完成后）

```
src/
├── agent/
│   ├── graph.ts
│   ├── state.ts
│   └── nodes/
│       ├── agent.ts
│       └── tools.ts
├── tools/
│   ├── index.ts
│   ├── shell.ts
│   ├── filesystem.ts
│   └── scan_code.ts
├── prompts/
│   └── system.ts
├── models.ts
└── cli.ts
.env
.env.example
tsconfig.json
package.json
```
