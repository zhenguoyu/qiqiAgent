# Ink TUI CLI 实施计划

**日期：** 2026-06-11  
**设计文档：** `docs/superpowers/specs/2026-06-11-ink-ui-design.md`

---

## 阶段一：安装依赖

### 任务 1.1 — 安装 ink 相关包
```bash
bun add ink react ink-text-input ink-spinner
bun add -d @types/react
```

### 任务 1.2 — 更新 tsconfig.json
追加 JSX 支持（仅 ink，不是 react-dom）：
```json
"jsx": "react-jsx",
"jsxImportSource": "react"
```

验收：`bun run typecheck` 无报错。

---

## 阶段二：UI 类型定义

### 任务 2.1 — `src/ui/types.ts`
```typescript
export type MessageRole = "user" | "agent" | "tool";
export type ToolStatus = "running" | "done" | "error";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  toolName?: string;
  status?: ToolStatus;
}
```

---

## 阶段三：UI 组件

### 任务 3.1 — `src/ui/InputBar.tsx`
- `<Box>` 包裹分隔线 + `<TextInput>`
- props: `{ isDisabled: boolean, onSubmit: (text: string) => void }`
- 青色 `> ` 前缀，`isDisabled` 时显示 `thinking...`

### 任务 3.2 — `src/ui/MessageList.tsx`
单条消息渲染组件 `<MessageItem>`，按 role 区分样式：
- `user`: 青色 `> ` + 白色文字
- `agent`: 白色文字，无前缀
- `tool` running: 黄色 `⟳ ` + ink-spinner + toolName
- `tool` done: 绿色 `✓ ` + toolName
- `tool` error: 红色 `✗ ` + toolName

### 任务 3.3 — `src/ui/App.tsx`
根组件，持有全部状态，处理 graph.streamEvents 事件：

**状态：**
```typescript
const [messages, setMessages] = useState<Message[]>([]);
const [streaming, setStreaming] = useState("");
const [toolStatus, setToolStatus] = useState<Message | null>(null);
const [isLoading, setIsLoading] = useState(false);
```

**handleSubmit 流程：**
1. 追加用户消息到 `messages`
2. `isLoading = true`
3. 遍历 `graph.streamEvents`：
   - `on_chat_model_stream` → 追加到 `streaming`
   - `on_tool_start` → 设置 `toolStatus = { status: "running", toolName }`
   - `on_tool_end` → `toolStatus.status = "done"`，500ms 后追加到 messages 并清空
   - `on_tool_error` → `toolStatus.status = "error"`
4. 流结束 → streaming 追加到 messages，清空 streaming/toolStatus，`isLoading = false`

**布局：**
```tsx
<Box flexDirection="column">
  <Static items={messages}>
    {(msg) => <MessageItem key={msg.id} message={msg} />}
  </Static>
  {toolStatus && <MessageItem message={toolStatus} />}
  {streaming && <Text>{streaming}</Text>}
  <Box flexGrow={1} />
  <InputBar isDisabled={isLoading} onSubmit={handleSubmit} />
</Box>
```

---

## 阶段四：改造 CLI 入口

### 任务 4.1 — `src/cli.ts`
替换原 readline 实现：
```typescript
import { render } from "ink";
import React from "react";
import { App } from "./ui/App";

render(React.createElement(App));
```

---

## 阶段五：验证

### 任务 5.1 — 类型检查
```bash
bun run typecheck
```
期望：0 errors

### 任务 5.2 — 启动测试
```bash
bun run dev
```
期望：全屏 TUI 启动，输入框在底部

### 任务 5.3 — 工具调用测试
输入：`执行命令 echo hello`  
期望：显示 `⟳ 正在调用 shell...` → `✓ shell 完成` → Agent 回复
