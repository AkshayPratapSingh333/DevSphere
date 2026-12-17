"use client";

import { ChatInterface } from "./ai/chat-interface";

interface ChatAssistantProps {
  onClose?: () => void;
  onMessage?: (message: string) => Promise<string>;
}

export function ChatAssistant({ onClose, onMessage }: ChatAssistantProps) {
  return <ChatInterface onClose={onClose} onMessage={onMessage} />;
}
