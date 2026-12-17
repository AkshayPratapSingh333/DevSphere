"use client";

import { ChatInterface } from "./ai/chat-interface";

interface ChatAssistantProps {
  onClose?: () => void;
  onMessage?: (message: string) => Promise<string>;
  selectedModel?: string;
  onModelChange?: (modelId: string) => void;
}

export function ChatAssistant({ onClose, onMessage, selectedModel, onModelChange }: ChatAssistantProps) {
  return (
    <ChatInterface
      onClose={onClose}
      onMessage={onMessage}
      selectedModel={selectedModel}
      onModelChange={onModelChange}
    />
  );
}
