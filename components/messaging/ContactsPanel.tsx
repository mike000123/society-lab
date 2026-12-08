"use client";

import Image from "next/image";
import { useEffect, useRef, useState, useCallback } from "react";
import { MessageSquare, Search, UserCheck, X, UserPlus } from "lucide-react";
import { useMessaging, type Contact, type Conversation } from "./MessagingContext";
import { cn } from "@/lib/utils";
import { useI18n } from "@/lib/i18n";

function Avatar({ contact, size = 36 }: { contact: Contact; size?: number }) {
  const initials = (contact.fullName ?? contact.username ?? "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  if (contact.avatarUrl) {
    return (
      <Image
        alt={contact.fullName ?? contact.username ?? "User"}
        className="rounded-full object-cover"
        height={size}
        src={contact.avatarUrl}
        width={size}
      />
    );
  }
  return (
    <div
      className="flex flex-none items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-slate-600"
      style={{ width: size, height: size }}
    >
      {initials}
    </div>
  );
}

function ConversationRow({ conv }: { conv: Conversation }) {
  const { openChat } = useMessaging();
  const { t } = useI18n();
  const isPending = conv.status === "pending" && !conv.requestedByMe;
  const isBlocked = conv.status === "blocked";

  return (
    <button
      className={cn(
        "flex w-full items-center gap-3 rounded-[1rem] px-3 py-2.5 text-left transition hover:bg-slate-50",
        isBlocked && "opacity-40",
      )}
      disabled={isBlocked}
      onClick={() => openChat(conv.otherUser.id)}
      type="button"
    >
      <div className="relative flex-none">
        <Avatar contact={conv.otherUser} size={36} />
        {isPending && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-bold text-white">
            !
          </span>
        )}
        {conv.unreadCount > 0 && !isPending && (
          <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[9px] font-bold text-white">
            {conv.unreadCount > 9 ? "9+" : conv.unreadCount}
          </span>
        )}
      </div>
      <div className="min-w-0 flex-1">
        <p className={cn("truncate text-sm font-semibold", conv.unreadCount > 0 ? "text-slate-900" : "text-slate-700")}>
          {conv.otherUser.fullName ?? conv.otherUser.username ?? "Member"}
        </p>
        {isPending && (
          <p className="truncate text-xs text-amber-600">{t("msg_wants_to_chat")}</p>
        )}
        {isBlocked && (
          <p className="truncate text-xs text-slate-400">{t("msg_blocked")}</p>
        )}
      </div>
    </button>
  );
}

function ContactRow({ contact }: { contact: Contact }) {
  const { openChat, conversations } = useMessaging();
  const { t } = useI18n();
  const hasConversation = conversations.some((c) => c.otherUser.id === contact.id);
  if (hasConversation) return null; // shown in conversations section instead

  return (
    <button
      className="flex w-full items-center gap-3 rounded-[1rem] px-3 py-2.5 text-left transition hover:bg-slate-50"
      onClick={() => openChat(contact.id)}
      type="button"
    >
      <Avatar contact={contact} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-700">
          {contact.fullName ?? contact.username ?? "Member"}
        </p>
        <p className="truncate text-xs text-slate-400">{t("msg_shared_learners")}</p>
      </div>
      <MessageSquare className="h-4 w-4 flex-none text-slate-300" />
    </button>
  );
}

export function ContactsPanel() {
  const { panelOpen, closePanel, contacts, conversations, openChat, searchUsers } = useMessaging();
  const { t } = useI18n();
  const panelRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Contact[]>([]);
  const [searching, setSearching] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Close on outside click
  useEffect(() => {
    if (!panelOpen) return;
    function handle(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        closePanel();
      }
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [panelOpen, closePanel]);

  // Debounced search
  const handleSearch = useCallback((value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!value.trim()) { setSearchResults([]); setSearching(false); return; }
    setSearching(true);
    debounceRef.current = setTimeout(async () => {
      const results = await searchUsers(value);
      setSearchResults(results);
      setSearching(false);
    }, 300);
  }, [searchUsers]);

  const handleStartChat = useCallback((contactId: string) => {
    setQuery("");
    setSearchResults([]);
    openChat(contactId);
  }, [openChat]);

  const isSearching = query.trim().length > 0;
  const pending = conversations.filter((c) => c.status === "pending" && !c.requestedByMe);
  const active = conversations.filter((c) => c.status === "accepted" || (c.status === "pending" && c.requestedByMe));
  const newContacts = contacts.filter((c) => !conversations.some((cv) => cv.otherUser.id === c.id));

  return (
    <>
      {/* Backdrop (mobile) */}
      <div
        aria-hidden
        className={cn(
          "fixed inset-0 z-40 bg-black/20 transition-opacity duration-300 lg:hidden",
          panelOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none",
        )}
        onClick={closePanel}
      />

      {/* Panel */}
      <div
        ref={panelRef}
        className={cn(
          "fixed bottom-0 right-0 top-0 z-50 flex w-72 flex-col border-l border-[rgba(28,36,48,0.08)] bg-white shadow-[−4px_0_32px_rgba(28,36,48,0.08)] transition-transform duration-300 ease-in-out",
          panelOpen ? "translate-x-0" : "translate-x-full",
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[rgba(28,36,48,0.06)] px-4 py-4">
          <h2 className="text-base font-semibold text-slate-900">{t("msg_messages")}</h2>
          <button
            className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-slate-100"
            onClick={closePanel}
            type="button"
          >
            <X className="h-4 w-4 text-slate-500" />
          </button>
        </div>

        {/* Search */}
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 rounded-[0.9rem] border border-[rgba(28,36,48,0.08)] bg-slate-50 px-3 py-2">
            <Search className="h-3.5 w-3.5 flex-none text-slate-400" />
            <input
              className="w-full bg-transparent text-sm text-slate-700 placeholder-slate-400 outline-none"
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={t("msg_search_placeholder")}
              type="text"
              value={query}
            />
            {query && (
              <button onClick={() => { setQuery(""); setSearchResults([]); }} type="button">
                <X className="h-3.5 w-3.5 text-slate-400 hover:text-slate-600" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable list */}
        <div className="flex-1 overflow-y-auto px-2 pb-6">

          {/* Search results */}
          {isSearching && (
            <div className="mb-2">
              <p className="flex items-center gap-1.5 px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                <UserPlus className="h-3 w-3" />
                {t("msg_people")}
              </p>
              {searching && (
                <p className="px-3 py-2 text-sm text-slate-400">{t("msg_searching")}</p>
              )}
              {!searching && searchResults.length === 0 && (
                <p className="px-3 py-2 text-sm text-slate-400">{t("msg_no_users")}</p>
              )}
              {!searching && searchResults.map((contact) => (
                <button
                  className="flex w-full items-center gap-3 rounded-[1rem] px-3 py-2.5 text-left transition hover:bg-slate-50"
                  key={contact.id}
                  onClick={() => handleStartChat(contact.id)}
                  type="button"
                >
                  <Avatar contact={contact} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-slate-700">
                      {contact.fullName ?? contact.username ?? "Member"}
                    </p>
                    {contact.username && (
                      <p className="truncate text-xs text-slate-400">@{contact.username}</p>
                    )}
                  </div>
                  <MessageSquare className="h-4 w-4 flex-none text-slate-300" />
                </button>
              ))}
            </div>
          )}

          {/* Normal list (hidden while searching) */}
          {!isSearching && (
            <>
              {/* Pending requests */}
              {pending.length > 0 && (
                <div className="mb-2">
                  <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-500">
                    {t("msg_requests")} ({pending.length})
                  </p>
                  {pending.map((conv) => (
                    <ConversationRow conv={conv} key={conv.id} />
                  ))}
                </div>
              )}

              {/* Active conversations */}
              {active.length > 0 && (
                <div className="mb-2">
                  <p className="px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    {t("msg_conversations")}
                  </p>
                  {active.map((conv) => (
                    <ConversationRow conv={conv} key={conv.id} />
                  ))}
                </div>
              )}

              {/* Discoverable contacts */}
              {newContacts.length > 0 && (
                <div>
                  <p className="flex items-center gap-1.5 px-3 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                    <UserCheck className="h-3 w-3" />
                    {t("msg_shared_learners")}
                  </p>
                  {newContacts.map((contact) => (
                    <ContactRow contact={contact} key={contact.id} />
                  ))}
                </div>
              )}

              {contacts.length === 0 && conversations.length === 0 && (
                <div className="mt-12 flex flex-col items-center gap-3 px-6 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100">
                    <MessageSquare className="h-5 w-5 text-slate-400" />
                  </div>
                  <p className="text-sm text-slate-500">
                    {t("msg_no_contacts")}
                  </p>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
