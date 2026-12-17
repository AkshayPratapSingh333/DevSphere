"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Bot, Copy, Sparkles } from "lucide-react";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
} from "@/components/ui/message";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { StreamingText } from "./streaming-text";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import "katex/dist/katex.min.css";

interface ChatMessageProps {
  role: "user" | "assistant" | "system";
  content: string;
  onCopy?: () => void;
  isStreaming?: boolean;
  isError?: boolean;
  className?: string;
}

export function ChatMessage({
  role,
  content,
  onCopy,
  isStreaming = false,
  isError = false,
  className,
}: ChatMessageProps) {
  const isUser = role === "user";
  const isAssistant = role === "assistant";

  return (
    <Message
      align={isUser ? "end" : "start"}
      className={cn(
        "animate-in fade-in slide-in-from-bottom-2 duration-200",
        className
      )}
    >
      <MessageAvatar
        className={cn(
          "size-7 rounded-lg",
          isUser
            ? "border border-primary/25 bg-primary/10 text-primary"
            : "border border-border bg-secondary text-secondary-foreground"
        )}
      >
        {isUser ? (
          <Sparkles className="size-3.5" />
        ) : (
          <Bot className="size-3.5" />
        )}
      </MessageAvatar>
      <MessageContent className="w-auto min-w-0 max-w-[88%]">
        <Bubble
          align={isUser ? "end" : "start"}
          variant={isError ? "destructive" : isUser ? "muted" : "outline"}
          className="max-w-full"
        >
          <BubbleContent className="whitespace-pre-wrap break-words px-3 py-2 text-sm leading-relaxed text-foreground">
            {isStreaming && !content ? (
              <span className="animate-pulse">Thinking...</span>
            ) : isStreaming ? (
              <StreamingText text={content} isStreaming />
            ) : (
              <div className="prose prose-sm dark:prose-invert max-w-none break-words">
                <ReactMarkdown
                  remarkPlugins={[remarkGfm, remarkMath]}
                  rehypePlugins={[rehypeKatex]}
                >
                  {content}
                </ReactMarkdown>
              </div>
            )}
          </BubbleContent>
        </Bubble>
        {isAssistant && onCopy && !isStreaming && (
          <MessageFooter className="px-1">
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={onCopy}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-1 text-muted-foreground transition-colors hover:bg-accent hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    aria-label="Copy assistant message"
                  >
                    <Copy className="size-3" />
                    <span>Copy</span>
                  </button>
                </TooltipTrigger>
                <TooltipContent>Copy assistant response</TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </MessageFooter>
        )}
      </MessageContent>
    </Message>
  );
}