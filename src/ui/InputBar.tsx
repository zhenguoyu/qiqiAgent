import React, { useState } from "react";
import { Box, Text } from "ink";
import TextInput from "ink-text-input";

interface InputBarProps {
  isDisabled: boolean;
  onSubmit: (text: string) => void;
  modelName?: string;
}

const cols = () => process.stdout.columns ?? 80;

export function InputBar({ isDisabled, onSubmit, modelName = "claude-opus-4-8" }: InputBarProps) {
  const [value, setValue] = useState("");
  const cwd = process.cwd();

  function handleSubmit(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setValue("");
    onSubmit(trimmed);
  }

  const separator = "─".repeat(cols());

  return (
    <Box flexDirection="column">
      {/* 输入行上方分隔线 */}
      <Text color="gray">{separator}</Text>
      <Box>
        <Text color="cyan">&gt; </Text>
        {isDisabled ? (
          <Text color="gray">thinking...</Text>
        ) : (
          <TextInput value={value} onChange={setValue} onSubmit={handleSubmit} />
        )}
      </Box>
      {/* 状态栏 */}
      <Text color="gray">{separator}</Text>
      <Box justifyContent="space-between">
        <Text color="gray">{cwd}</Text>
        <Text color="cyan">{modelName}</Text>
      </Box>
    </Box>
  );
}

