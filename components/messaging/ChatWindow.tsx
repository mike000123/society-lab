"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, CheckCheck, Minus, Send, ShieldOff, X } from "lucide-react";
import { useMessaging, type Conversation, type Message } from "./MessagingContext";
import { cn } from "@/lib/utils";

function Avatar({ url, name, size = 28 }: { url: string | null; name: string; size?: number }) {
  if (url) {
    return (
      <Image
        alt={name}
        className="rounded-full object-cover"
        height={size}
        src={url}
        width={size}
      />
    );
  }
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div
      className="flex flex-none items-center justify-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600"
      style={{ width: size, height: size }}
    >
      {initials}
    </div>
  );
}

function MessageBubble({ msg, isMe }: { msg: Message; isMe: boolean }) {
  return (
    <div className={cn("flex items-end gap-1.5", isMe ? "flex-row-reverse" : "flex-row")}>
      <div
        className={cn(
          "max-w-[80%] rounded-[1.1rem] px-3 py-2 text-sm leading-5",
          isMe
            ? "rounded-br-[0.3rem] bg-primary text-white"
            : "rounded-bl-[0.3rem] bg-slate-100 text-slate-800",
        )}
      >
        {msg.content}
      </div>
      {isMe && (
        <span className="mb-0.5 text-slate-300">
          {msg.readAt ? <CheckCheck className="h-3 w-3" /> : <Check className="h-3 w-3" />}
        </span>
      )}
    </div>
  );
}

function PermissionRequest({
  conv,
  firstMessage,
}: {
  conv: Conversation;
  firstMessage: Message | undefined;
}) {
  const { acceptConversation, blockConversation } = useMessaging();
  const name = conv.otherUser.fullName ?? conv.otherUser.username ?? "Someone";

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <Avatar
        name={name}
        size={48}
        url={conv.otherUser.avatarUrl}
      />
      <div>
        <p className="text-sm font-semibold text-slate-900">{name} wants to chat</p>
        <p className="mt-1 text-xs leading-5 text-slate-500">
          Accept to start a conversation, or decline to block messages from this person.
        </p>
      </div>
      {firstMessage && (
        <div className="w-full rounded-[0.9rem] bg-slate-50 px-3 py-3 text-left text-sm text-slate-700">
          &ldquo;{firstMessage.content}&rdquo;
        </div>
      )}
      <div className="flex w-full gap-2">
        <button
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
          onClick={() => acceptConversation(conv.id)}
          type="button"
        >
          <ArrowRight className="h-3.5 w-3.5" />
          Accept
        </button>
        <button
          className="flex flex-1 items-center justify-center gap-1.5 rounded-full border border-[rgba(28,36,48,0.12)] px-4 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-50"
          onClick={() => blockConversation(conv.id)}
          type="button"
        >
          <ShieldOff className="h-3.5 w-3.5" />
          Decline
        </button>
      </div>
    </div>
  );
}

export function ChatWindow({
  conversationId,
  index,
}: {
  conversationId: string;
  index: number; // 0 = rightmost, stacks left
}) {
  const {
    currentUserId,
    conversations,
    getMessages,
    sendMessage,
    closeChat,
    markRead,
  } = useMessaging();

  const conv = conversations.find((c) => c.id === conversationId);
  const messages = getMessages(conversationId);

  const [text, setText] = useState("");
  const [minimised, setMinimised] = useState(false);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Scroll to bottom on new messages
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  // Mark read when window is focused/opened
  useEffect(() => {
    if (!minimised && conv?.unreadCount) {
      markRead(conversationId);
    }
  }, [minimised, conv?.unreadCount, conversationId, markRead]);

  if (!conv) return null;

  const name = conv.otherUser.fullName ?? conv.otherUser.username ?? "Member";
  const isPendingRecipient = conv.status === "pending" && !conv.requestedByMe;
  const isBlocked = conv.status === "blocked";

  // Panel is 288px wide; each chat window is 264px + 8px gap
  const rightOffset = 296 + index * 272; // position left of the panel

  async function handleSend() {
    if (!text.trim() || sending) return;
    setSending(true);
    const content = text.trim();
    setText("");
    await sendMessage(conversationId, conv!.otherUser.id, content);
    setSending(false);
    inputRef.current?.focus();
  }

  return (
    <div
      className="fixed bottom-0 z-40 flex flex-col overflow-hidden rounded-t-[1.25rem] border border-[rgba(28,36,48,0.1)] bg-white shadow-[0_-8px_40px_rgba(28,36,48,0.12)] transition-all duration-200"
      style={{
        right: rightOffset,
        width: 264,
        height: minimised ? 52 : 380,
      }}
    >
      {/* Title bar */}
      <div className="flex flex-none items-center gap-2.5 border-b border-[rgba(28,36,48,0.06)] px-3 py-3">
        <Avatar name={name} size={28} url={conv.otherUser.avatarUrl} />
        <p className="flex-1 truncate text-sm font-semibold text-slate-900">{name}</p>
        {conv.unreadCount > 0 && (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
            {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
          </span>
        )}
        <button
          className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-slate-100"
          onClick={() => setMinimised((m) => !m)}
          type="button"
        >
          <Minus className="h-3.5 w-3.5 text-slate-400" />
        </button>
        <button
          className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-slate-100"
          onClick={() => closeChat(conversationId)}
          type="button"
        >
          <X className="h-3.5 w-3.5 text-slate-400" />
        </button>
      </div>

      {!minimised && (
        <>
          {/* Body */}
          <div className="flex-1 overflow-y-auto px-3 py-3">
            {isPendingRecipient ? (
              <PermissionRequest
                conv={conv}
                firstMessage={messages[0]}
              />
            ) : isBlocked ? (
              <div className="flex h-full items-center justify-center">
                <p className="text-xs text-slate-400">This conversation is blocked.</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {messages.length === 0 && (
                  <p className="mt-4 text-center text-xs text-slate-400">
                    Start the conversation — say hello!
                  </p>
                )}
                {messages.map((msg) => (
                  <MessageBubble
                    isMe={msg.senderId === currentUserId}
                    key={msg.id}
                    msg={msg}
                  />
                ))}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Input */}
          {!isPendingRecipient && !isBlocked && (
            <div className="flex flex-none items-end gap-2 border-t border-[rgba(28,36,48,0.06)] px-3 py-2">
              <textarea
                ref={inputRef}
                className="flex-1 resize-none rounded-[0.8rem] border border-[rgba(28,36,48,0.1)] bg-slate-50 px-3 py-2 text-sm leading-5 text-slate-900 outline-none placeholder:text-slate-400 focus:border-primary/40 focus:bg-white"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                onChange={(e) => setText(e.target.value)}
                placeholder="Message…"
                rows={1}
                style={{ maxHeight: 80 }}
                value={text}
              />
              <button
                className={cn(
                  "flex h-8 w-8 flex-none items-center justify-center rounded-full transition",
                  text.trim()
                    ? "bg-primary text-white hover:bg-blue-700"
                    : "bg-slate-100 text-slate-300",
                )}
                disabled={!text.trim() || sending}
                onClick={handleSend}
                type="button"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Renders all open chat windows
export function ChatWindows() {
  const { openChats } = useMessaging();
  return (
    <>
      {openChats.map((convId, i) => (
        <ChatWindow conversationId={convId} index={i} key={convId} />
      ))}
    </>
  );
}
