"use client";

import { MessageSquare } from "lucide-react";
import { useMessaging } from "./MessagingContext";
import { cn } from "@/lib/utils";

export function FloatingMessagingButton() {
  const { currentUserId, togglePanel, panelOpen, totalUnread } = useMessaging();

  // Only show for signed-in users
  if (!currentUserId) return null;

  return (
    <button
      aria-label="Open messages"
      className={cn(
        "fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full shadow-[0_8px_32px_rgba(28,36,48,0.18)] transition-all duration-200 hover:scale-105 active:scale-95",
        panelOpen
          ? "bg-slate-900 text-white"
          : "bg-primary text-white hover:bg-blue-700",
      )}
      onClick={togglePanel}
      type="button"
    >
      <MessageSquare className="h-6 w-6" />
      {totalUnread > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white ring-2 ring-white">
          {totalUnread > 9 ? "9+" : totalUnread}
        </span>
      )}
    </button>
  );
}
