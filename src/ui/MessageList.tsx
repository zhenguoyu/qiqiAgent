import React from "react";
import { Box, Text } from "ink";
import Spinner from "ink-spinner";
import type { Message } from "./types";

interface MessageItemProps {
  message: Message;
}

export function MessageItem({ message }: MessageItemProps) {
  if (message.role === "user") {
    return (
      <Box>
        <Text color="cyan">&gt; </Text>
        <Text>{message.content}</Text>
      </Box>
    );
  }

  if (message.role === "tool") {
    if (message.status === "running") {
      return (
        <Box>
          <Text color="yellow"><Spinner type="dots" /></Text>
          <Text color="yellow"> {message.toolName}: {message.content}</Text>
        </Box>
      );
    }
    if (message.status === "error") {
      return <Text color="red">✗ {message.toolName}: {message.content}</Text>;
    }
    // done
    return <Text color="green">✓ {message.toolName} 完成</Text>;
  }

  // agent
  return <Text>{message.content}</Text>;
}
