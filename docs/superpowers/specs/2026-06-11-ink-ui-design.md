# CLI Ink UI 设计文档

**日期：** 2026-06-11  
**关联：** `docs/superpowers/specs/2026-06-11-langgraph-agent-design.md`

---

## 一、目标

将现有 `readline` CLI 改造为基于 `ink` 的全屏 TUI，模仿 Claude Code 风格：
- 消息历史区域可滚动
- 工具调用过程实时显示（含状态图标）
- 输入框永远固定在底部

---

## 二、技术栈

| 层 | 选型 |
|----|------|
| TUI 框架 | `ink` + `react` |
| 输入组件 | `ink-text-input` |
| 旋转动画 | `ink-spinner` |
| 类型 | TypeScript strict，文件扩展名 `.tsx` |

---

## 三、文件结构

```
src/
├── ui/
│   ├── App.tsx          # 根组件，布局容器，持有全部状态
│   ├── MessageList.tsx  # 消息历史（Static + 流式当前消息）
│   ├── InputBar.tsx     # 底部输入框（TextInput + 分隔线）
│   └── types.ts         # Message 类型定义
└── cli.ts               # 入口：render(<App />)，替换原 readline 实现
```

---

## 四、消息类型

```typescript
// src/ui/types.ts
export type MessageRole = "user" | "agent" | "tool";
export type ToolStatus = "running" | "done" | "error";

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  toolName?: string;    // tool 消息专用：工具名称
  status?: ToolStatus;  // tool 消息专用：执行状态
}
```

---

## 五、App 状态

```typescript
// App.tsx 内部状态
{
  messages: Message[]   // 已完成消息，进入 <Static>
  streaming: string     // 当前流式输出中的 Agent 文本
  toolStatus: Message | null  // 当前执行中的工具（显示在 streaming 上方）
  isLoading: boolean    // true 时禁用输入框
}
```

**事件映射：**

| streamEvents 事件 | 状态变更 |
|-------------------|---------|
| `on_chat_model_stream` | 追加到 `streaming` |
| `on_tool_start` | 设置 `toolStatus = { status: "running", toolName }` |
| `on_tool_end` | 更新 `toolStatus.status = "done"` → 短暂显示后追加到 `messages` |
| `on_tool_error` | 更新 `toolStatus.status = "error"` |
| 流结束 | `streaming` 追加到 `messages`，清空 `streaming` / `toolStatus`，`isLoading = false` |

---

## 六、视觉风格

```
> 当前使用什么模型                ← 青色 > 前缀（用户消息）

  我使用 claude-opus-4-8 模型    ← 白色，无前缀（agent 回复，流式追加）

  ⟳ 正在调用 shell: echo hello   ← 黄色 + ink-spinner（工具 running）
  ✓ shell 完成                   ← 绿色（工具 done）
  ✗ shell 失败                   ← 红色（工具 error）

─────────────────────────────────
> █                              ← 青色 > 前缀，光标（输入框）
```

---

## 七、布局结构

```tsx
<Box flexDirection="column" height={process.stdout.rows}>
  {/* 消息历史：已完成消息，只增不重渲 */}
  <Static items={messages}>
    {(msg) => <MessageItem key={msg.id} message={msg} />}
  </Static>

  {/* 工具状态（运行中） */}
  {toolStatus && <ToolStatusLine status={toolStatus} />}

  {/* 流式输出中的当前回复 */}
  {streaming && <Text>{streaming}</Text>}

  {/* 弹性空白，将输入框推到底部 */}
  <Box flexGrow={1} />

  {/* 固定底部输入框 */}
  <InputBar isDisabled={isLoading} onSubmit={handleSubmit} />
</Box>
```

---

## 八、不在本期范围内

- Markdown 渲染（代码块高亮等）
- 消息历史持久化
- 多会话切换
- 鼠标支持
