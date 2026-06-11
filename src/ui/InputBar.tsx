import React, { useState } from "react";
import { Box, Text } from "ink";
import TextInput from "ink-text-input";

interface InputBarProps {
  isDisabled: boolean;
  onSubmit: (text: string) => void;
}

export function InputBar({ isDisabled, onSubmit }: InputBarProps) {
  const [value, setValue] = useState("");

  function handleSubmit(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setValue("");
    onSubmit(trimmed);
  }

  return (
    <Box flexDirection="column">
      <Text color="gray">{"─".repeat(process.stdout.columns ?? 80)}</Text>
      <Box>
        <Text color="cyan">&gt; </Text>
        {isDisabled ? (
          <Text color="gray">thinking...</Text>
        ) : (
          <TextInput value={value} onChange={setValue} onSubmit={handleSubmit} />
        )}
      </Box>
    </Box>
  );
}
