"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChatMessage } from "./chat-message";
import { ModelSelector } from "@/components/dashboard/model-selector";
import { DEFAULT_MODEL_ID } from "@/lib/models";

type ChatTurn = {
  id: number;
  role: "user" | "assistant";
  content: string;
  isError?: boolean;
};

interface ChatInterfaceProps {
  onMessage?: (message: string) => Promise<string>;
  onClose?: () => void;
  initialMessages?: Array<{ role: "user" | "assistant"; content: string }>;
  storageKey?: string;
  className?: string;
  selectedModel?: string;
  onModelChange?: (modelId: string) => void;
}

const welcomeMessage =
  "Hello! I'm your DevSphere AI assistant. I can help you generate code, debug issues, run commands, and deploy applications. What would you like to build today?";

export function ChatInterface({
  onMessage,
  onClose,
  initialMessages,
  storageKey = "devsphere_chat_messages",
  className,
  selectedModel: controlledModel,
  onModelChange,
}: ChatInterfaceProps) {
  const nextMessageId = useRef(0);
  const chatRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [localModel, setLocalModel] = useState(DEFAULT_MODEL_ID);
  const selectedModel = controlledModel ?? localModel;
  const setSelectedModel = onModelChange ?? setLocalModel;
  const [messages, setMessages] = useState<ChatTurn[]>(() => {
    if (initialMessages && initialMessages.length > 0) {
      return initialMessages.map((message) => ({
        ...message,
        id: nextMessageId.current++,
      }));
    }
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as ChatTurn[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            nextMessageId.current = parsed.length;
            return parsed;
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    const startingMessages = [
      { role: "assistant" as const, content: welcomeMessage },
    ];

    return startingMessages.map((message) => ({
      ...message,
      id: nextMessageId.current++,
    }));
  });

  useEffect(() => {
    if (!initialMessages) return;
    if (initialMessages.length > 0) {
      setMessages(
        initialMessages.map((message) => ({
          ...message,
          id: nextMessageId.current++,
        }))
      );
      return;
    }
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as ChatTurn[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            nextMessageId.current = parsed.length;
            setMessages(parsed);
            return;
          }
        }
      } catch {
        // ignore storage errors
      }
    }
    setMessages([{ role: "assistant", content: welcomeMessage, id: nextMessageId.current++ }]);
  }, [initialMessages, storageKey]);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // ignore storage errors
    }
  }, [messages, storageKey]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copyError, setCopyError] = useState("");

  useEffect(() => {
    if (chatRef.current) {
      chatRef.current.scrollTop = chatRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const userMessage = input.trim();
    if (!userMessage || isStreaming) return;

    const assistantId = nextMessageId.current++;
    setMessages((current) => [
      ...current,
      { id: nextMessageId.current++, role: "user", content: userMessage },
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setInput("");
    setIsStreaming(true);

    try {
      const response = onMessage
        ? await onMessage(userMessage)
        : await getDefaultResponse(userMessage);

      if (!response.trim()) {
        throw new Error("The assistant returned an empty response.");
      }

      for (let index = 0; index < response.length; index += 12) {
        const content = response.slice(0, index + 12);
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content } : message
          )
        );
        await new Promise((resolve) => window.setTimeout(resolve, 16));
      }
    } catch (error) {
      const detail =
        error instanceof Error ? error.message : "An unexpected error occurred.";
      setMessages((current) =>
        current.map((message) =>
          message.id === assistantId
            ? {
                ...message,
                content: `Request failed: ${detail}`,
                isError: true,
              }
            : message
        )
      );
    } finally {
      setIsStreaming(false);
      inputRef.current?.focus();
    }
  };

  const handleCopy = async (content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopyError("");
    } catch (error) {
      console.error("Failed to copy assistant message.", error);
      setCopyError("Could not copy the message. Check clipboard permissions.");
    }
  };

  const startNewChat = () => {
    if (isStreaming) return;
    setMessages([
      {
        id: nextMessageId.current++,
        role: "assistant",
        content: welcomeMessage,
      },
    ]);
    setInput("");
    setCopyError("");
    inputRef.current?.focus();
  };

  return (
    <div
      className={cn(
        "flex h-full w-full flex-col overflow-hidden bg-background text-foreground",
        isMaximized &&
          "fixed inset-4 z-50 h-auto w-auto rounded-xl border border-white/10 shadow-2xl",
        className
      )}
    >
      <header className="flex items-center justify-between border-b border-border bg-card px-3 py-2">
        <div className="flex items-center gap-2">
          <Bot className="size-4 text-primary" />
          <span className="text-xs font-bold uppercase tracking-wider text-primary">
            AI Assistant
          </span>
          {isStreaming && (
            <span className="flex items-center gap-1 text-[10px] text-primary">
              <span className="size-1.5 animate-pulse rounded-full bg-primary" />
              Responding
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground hover:text-foreground"
            onClick={startNewChat}
            disabled={isStreaming}
            title="New chat"
            aria-label="Start a new chat"
          >
            <Sparkles className="size-3.5" />
          </Button>
          <ModelSelector value={selectedModel} onChange={setSelectedModel} />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 text-muted-foreground hover:text-foreground"
            onClick={() => setIsMaximized((maximized) => !maximized)}
            title={isMaximized ? "Restore chat" : "Maximize chat"}
            aria-label={isMaximized ? "Restore chat" : "Maximize chat"}
          >
            {isMaximized ? (
              <Minimize2 className="size-3.5" />
            ) : (
              <Maximize2 className="size-3.5" />
            )}
          </Button>
          {onClose && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-7 text-muted-foreground hover:text-foreground"
              onClick={onClose}
              title="Close chat"
              aria-label="Close chat"
            >
              <X className="size-3.5" />
            </Button>
          )}
        </div>
      </header>

      <div
        ref={chatRef}
        className="flex-1 space-y-4 overflow-y-auto bg-background p-4"
        aria-live="polite"
        aria-label="Conversation"
      >
        {messages.map((message) => (
          <ChatMessage
            key={message.id}
            role={message.role}
            content={message.content}
            onCopy={
              message.role === "assistant" && message.content
                ? () => void handleCopy(message.content)
                : undefined
            }
            isStreaming={isStreaming && message.id === messages[messages.length - 1]?.id}
            isError={message.isError}
          />
        ))}
        {copyError && (
          <p className="text-right text-xs text-muted-foreground" role="alert">
            {copyError}
          </p>
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-border bg-card p-3"
      >
        <div className="rounded-xl border border-border bg-background focus-within:border-primary/60">
          <textarea
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            className="max-h-32 min-h-16 w-full resize-y bg-transparent px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-0 disabled:opacity-60"
            placeholder="Ask me to generate code, debug, or deploy..."
            aria-label="Message the AI assistant"
            disabled={isStreaming}
            rows={2}
          />
          <div className="flex items-center justify-between border-t border-white/5 px-2 py-1.5">
            <span className="px-1 text-[10px] text-muted-foreground">
              Enter to send · Shift+Enter for a new line
            </span>
            <Button
              type="submit"
              variant="glass"
              size="sm"
              disabled={!input.trim() || isStreaming}
              className="h-7 px-2.5 text-xs"
            >
              {isStreaming ? (
                <Sparkles className="size-3.5 animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              {isStreaming ? "Generating" : "Send"}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

async function getDefaultResponse(userInput: string): Promise<string> {
  await new Promise((resolve) => window.setTimeout(resolve, 350));
  const lower = userInput.toLowerCase();

  if (lower.includes("hello") || lower.includes("hi")) {
    return "Hello! I'm ready to help you build amazing applications. Try asking me to create a React component, set up a database schema, or deploy your app.";
  }
  if (lower.includes("react") || lower.includes("component")) {
    return "I can help you generate React components with TypeScript and Tailwind CSS. What kind of component do you need? A dashboard, form, navigation, or data table?";
  }
  if (lower.includes("deploy")) {
    return "I can help you deploy your application to Vercel, Render, or other cloud platforms. Would you like me to generate a Dockerfile and CI/CD pipeline?";
  }
  if (lower.includes("database") || lower.includes("sql")) {
    return "I can design PostgreSQL schemas, generate SQLAlchemy models, and create Alembic migrations. What data do you need to store?";
  }
  if (lower.includes("security")) {
    return "I can run security scans using Bandit, Semgrep, pip-audit, and npm audit. I'll check for OWASP Top 10 vulnerabilities and hardcoded secrets.";
  }
  if (lower.includes("test")) {
    return "I can generate Pytest tests for your backend and Vitest/Playwright tests for your frontend. Shall I create a test suite for your project?";
  }

  return "That's a great question! I'm your autonomous development assistant. I can help with code generation, architecture planning, database design, security auditing, testing, and deployment. What would you like to work on?";
}
