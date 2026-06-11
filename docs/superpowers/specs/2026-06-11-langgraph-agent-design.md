# LangGraph.js AI Agent 设计文档

**日期：** 2026-06-11  
**技术栈：** LangChain.js / LangGraph.js + Bun + TypeScript  

---

## 一、概述

构建一个基于 LangGraph.js 状态机的 AI Agent，支持：
- 多步骤任务自动化（调用本地和外部工具）
- 代码生成、审查、调试辅助
- 多模型支持（以 Claude 为主）
- CLI 交互界面（后续可扩展为 HTTP API）

---

## 二、技术栈与强制约束

> ⚠️ 以下约束全程严格遵守，禁止私自变更。

### 2.1 技术栈

| 层 | 选型 |
|----|------|
| 运行时 | Bun 1.2+，全部代码 TypeScript，严格 `strict` 模式 |
| Agent 框架 | `@langchain/langgraph` + `langchain` + `@langchain/core`，禁止引入其他 Agent 库 |
| 模型 SDK | 优先 `@anthropic-ai/sdk`，DeepSeek/GPT 通过适配器兼容，统一模型注入入口 |
| Schema 验证 | `zod` |

### 2.2 编码规范

- **State 定义**：使用 `Annotation.Root` 自定义 State，禁止仅用 `MessagesAnnotation` 处理复杂业务
- **工具定义**：统一使用 `@langchain/core` 的 `tool()` + Zod schema 强校验
- **路由函数**：纯 TypeScript 条件判断，业务流程硬编码，**禁止依赖 LLM 控制流转**
- **节点拆分**：思考节点 `agent`、工具节点 `ToolNode`、独立校验节点、人工 `interrupt` 节点分离
- **tsconfig**：固定 `strict: true`，不得降级

### 2.3 禁止行为

- ❌ 不写 Python 或无类型 JS 代码
- ❌ 不简化状态、不把业务数据塞进 `messages` 字符串
- ❌ 不把路由逻辑交给 LLM Prompt 控制
- ❌ 不使用废弃 API 或旧版 LangChain 写法

### 2.4 输出要求

- 每段代码附带简短注释
- 关键类型完整导出
- 可直接 `bun run` 执行

---

## 三、项目结构

```
langchain/
├── src/
│   ├── agent/
│   │   ├── graph.ts          # 图定义（连接节点和边）
│   │   ├── state.ts          # AgentState 类型（含业务扩展字段）
│   │   └── nodes/
│   │       ├── planner.ts    # 规划节点（可选启用）
│   │       ├── agent.ts      # LLM 决策节点
│   │       ├── tools.ts      # 工具执行节点
│   │       └── (业务节点)    # 自定义路由、校验、格式化等
│   ├── tools/
│   │   ├── index.ts          # 工具注册表
│   │   ├── shell.ts          # 执行 shell 命令
│   │   ├── filesystem.ts     # 文件读写
│   │   ├── code.ts           # 代码审查辅助
│   │   └── (业务工具)        # 自定义业务工具
│   ├── prompts/
│   │   ├── system.ts         # 默认系统提示词
│   │   └── (业务提示词)      # 场景专用提示词
│   ├── models.ts             # 多模型配置，getModel(name?) 函数
│   └── cli.ts                # CLI 入口（readline 流式交互）
├── .env
├── .env.example
├── bunfig.toml
└── package.json
```

---

## 四、Agent 图结构

```
用户输入
    ↓
[planner] 规划任务步骤（复杂任务启用，简单问答跳过）
    ↓
[agent]   LLM 决策：调用工具 or 直接回复
    ↓
[tools]   执行工具
    ↑___________↓（循环直到无 tool_calls）
[responder] 流式输出结果给用户
```

**AgentState 定义（`src/agent/state.ts`）：**

```typescript
import { Annotation, messagesStateReducer } from "@langchain/langgraph";
import { BaseMessage } from "@langchain/core/messages";

export const AgentState = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer, // 必须显式挂载，否则多轮消息被覆盖
  }),
  taskPlan: Annotation<string | undefined>(),
});
export type AgentState = typeof AgentState.State;
```

> ⚠️ `messagesStateReducer` 必须显式绑定，缺少时多轮对话消息直接覆盖，记忆丢失。

循环终止条件：LLM 返回消息中无 `tool_calls`。

**路由函数（可扩展模板）：**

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

**Checkpointer 持久化（`src/agent/graph.ts`）：**

```typescript
import { MemorySaver } from "@langchain/langgraph";

const checkpointer = new MemorySaver(); // 后续替换 RedisSaver 只改此处
export const graph = builder.compile({ checkpointer });
```

---

## 五、业务扩展点

| 扩展点 | 位置 | 说明 |
|--------|------|------|
| 自定义工具 | `src/tools/` | 新增工具文件，在 `index.ts` 注册即可 |
| 系统提示词 | `src/prompts/` | 场景专用提示词，传入节点时指定 |
| 业务状态字段 | `src/agent/state.ts` | 扩展 AgentState 类型 |
| 自定义节点 | `src/agent/nodes/` | 路由、校验、格式化等节点，在 `graph.ts` 注册 |

---

## 六、内置工具

| 工具 | 输入 | 输出 |
|------|------|------|
| `shell` | `{ command: string }` | `{ stdout, stderr, exitCode }` |
| `read_file` | `{ path: string }` | 文件内容 |
| `write_file` | `{ path: string, content: string }` | 写入确认 |
| `scan_code` | `{ path: string }` | 文件内容（代码审查推理由 agent 节点完成） |

> ⚠️ **工具内禁止调用 LLM**。原 `code_review` 工具（内部调模型）已移除。代码审查改为：`scan_code` 工具读取文件内容，审查推理统一在 `agent` 思考节点完成，保证所有推理走统一 graph 状态。

**shell 工具安全约束：**

- 内置前置拦截函数 `isCommandAllowed(command, allowlist)`，默认拒绝 `rm -rf`、`sudo` 等高危指令
- `AgentState` 预留 `allowedShellCommands?: string[]` 字段，业务层填充白名单
- 底座先预埋占位，空白名单时只允许只读命令

---

## 七、多模型配置

- 凭据从 `.env` 读取，代码无硬编码 key
- `getModel(name?)` 默认返回 `claude-opus-4-8`，可按任务指定
- 代理通过环境变量注入（`https_proxy` / `http_proxy` / `all_proxy`）

---

## 八、CLI 行为

- `bun run src/cli.ts` 启动交互循环
- 流式输出（边生成边打印）
- `exit` 或 `Ctrl+C` 退出
- 对话历史在进程内保留，不持久化（后续可扩展）

---

## 九、不在本期范围内

- HTTP API 服务
- 对话历史持久化
- 多会话管理
- Web UI
