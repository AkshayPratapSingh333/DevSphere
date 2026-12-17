"use client";

import { ChatInterface } from "./ai/chat-interface";

interface ChatAssistantProps {
  onClose?: () => void;
  onMessage?: (message: string) => Promise<string>;
  initialMessages?: Array<{ role: "user" | "assistant"; content: string }>;
  storageKey?: string;
  selectedModel?: string;
  onModelChange?: (modelId: string) => void;
}

export function ChatAssistant({
  onClose,
  onMessage,
  initialMessages,
  storageKey,
  selectedModel,
  onModelChange,
}: ChatAssistantProps) {
  return (
    <ChatInterface
      onClose={onClose}
      onMessage={onMessage}
      initialMessages={initialMessages}
      storageKey={storageKey}
      selectedModel={selectedModel}
      onModelChange={onModelChange}
    />
  );
}
