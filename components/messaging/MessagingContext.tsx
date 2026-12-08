"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { createClient, safeGetClientUser } from "@/lib/supabase/client";
import { hasSupabaseEnv } from "@/lib/supabase/public-env";

// ─── Types ────────────────────────────────────────────────────────────────────

export type ConversationStatus = "pending" | "accepted" | "blocked";

export type Contact = {
  id: string;
  username: string | null;
  fullName: string | null;
  avatarUrl: string | null;
};

export type Conversation = {
  id: string;
  otherUser: Contact;
  status: ConversationStatus;
  requestedByMe: boolean;
  lastMessageAt: string | null;
  unreadCount: number;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  createdAt: string;
  readAt: string | null;
};

type MessagingContextValue = {
  currentUserId: string | null;
  panelOpen: boolean;
  openPanel: () => void;
  closePanel: () => void;
  togglePanel: () => void;
  contacts: Contact[];
  conversations: Conversation[];
  totalUnread: number;
  openChats: string[];
  openChat: (contactId: string) => void;
  closeChat: (conversationId: string) => void;
  getMessages: (conversationId: string) => Message[];
  sendMessage: (conversationId: string | null, recipientId: string, content: string) => Promise<string | null>;
  acceptConversation: (conversationId: string) => Promise<void>;
  blockConversation: (conversationId: string) => Promise<void>;
  markRead: (conversationId: string) => Promise<void>;
  searchUsers: (query: string) => Promise<Contact[]>;
};

const MessagingContext = createContext<MessagingContextValue | null>(null);

export function useMessaging() {
  const ctx = useContext(MessagingContext);
  if (!ctx) throw new Error("useMessaging must be used inside MessagingProvider");
  return ctx;
}

// ─── Provider ─────────────────────────────────────────────────────────────────

type AnySupabase = any;

export function MessagingProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [openChats, setOpenChats] = useState<string[]>([]);
  const [messages, setMessages] = useState<Record<string, Message[]>>({});

  // hasSupabaseEnv is a boolean constant (not a function)
  const supabaseRef = useRef<AnySupabase>(hasSupabaseEnv ? createClient() : null);
  const sb: AnySupabase = supabaseRef.current;

  // ── Auth ──────────────────────────────────────────────────────────────────
  // Re-check session on every route change so server-action sign-in
  // (which sets a cookie but doesn't trigger onAuthStateChange) is detected.
  useEffect(() => {
    if (!sb) return;
    void (async () => {
      const { user } = await safeGetClientUser(sb);
      setCurrentUserId(user?.id ?? null);
    })();
  }, [sb, pathname]);

  useEffect(() => {
    if (!sb) return;
    const { data: sub } = sb.auth.onAuthStateChange((_e: string, session: { user: { id: string } } | null) => {
      setCurrentUserId(session?.user?.id ?? null);
    });
    return () => sub.subscription.unsubscribe();
  }, [sb]);

  // ── Discover contacts ─────────────────────────────────────────────────────
  useEffect(() => {
    if (!sb || !currentUserId) return;

    async function fetchContacts() {
      // Try dedicated RPC first (add this function to Supabase if needed)
      const { data: moduleRows } = await sb
        .from("user_module_progress")
        .select("module_slug")
        .eq("user_id", currentUserId);

      const slugs = (moduleRows as { module_slug: string }[] | null)?.map((r) => r.module_slug) ?? [];

      if (slugs.length === 0) {
        setContacts([]);
        return;
      }

      const { data: peers } = await sb
        .from("user_module_progress")
        .select("user_id, profiles!inner(id, username, full_name, avatar_url)")
        .in("module_slug", slugs)
        .neq("user_id", currentUserId)
        .limit(50);

      const seen = new Set<string>();
      const contactList: Contact[] = [];
      for (const row of (peers as { profiles: { id: string; username: string | null; full_name: string | null; avatar_url: string | null } }[] | null) ?? []) {
        const p = row.profiles;
        if (!seen.has(p.id)) {
          seen.add(p.id);
          contactList.push({ id: p.id, username: p.username, fullName: p.full_name, avatarUrl: p.avatar_url });
        }
      }
      setContacts(contactList);
    }

    fetchContacts();
  }, [sb, currentUserId]);

  // ── Load conversations ─────────────────────────────────────────────────────
  const loadConversations = useCallback(async () => {
    if (!sb || !currentUserId) return;

    const { data } = await sb
      .from("direct_conversations")
      .select(`
        id, status, requested_by_id, last_message_at,
        participant_1_id, participant_2_id,
        p1:profiles!direct_conversations_participant_1_id_fkey(id, username, full_name, avatar_url),
        p2:profiles!direct_conversations_participant_2_id_fkey(id, username, full_name, avatar_url)
      `)
      .order("last_message_at", { ascending: false });

    if (!data) return;

    const { data: unread } = await sb
      .from("direct_messages")
      .select("conversation_id")
      .is("read_at", null)
      .neq("sender_id", currentUserId);

    const unreadCounts: Record<string, number> = {};
    for (const row of (unread as { conversation_id: string }[] | null) ?? []) {
      unreadCounts[row.conversation_id] = (unreadCounts[row.conversation_id] ?? 0) + 1;
    }

    const convs: Conversation[] = (data as {
      id: string;
      status: ConversationStatus;
      requested_by_id: string;
      last_message_at: string | null;
      participant_1_id: string;
      participant_2_id: string;
      p1: { id: string; username: string | null; full_name: string | null; avatar_url: string | null };
      p2: { id: string; username: string | null; full_name: string | null; avatar_url: string | null };
    }[]).map((r) => {
      const other = r.participant_1_id === currentUserId ? r.p2 : r.p1;
      return {
        id: r.id,
        otherUser: { id: other.id, username: other.username, fullName: other.full_name, avatarUrl: other.avatar_url },
        status: r.status,
        requestedByMe: r.requested_by_id === currentUserId,
        lastMessageAt: r.last_message_at,
        unreadCount: unreadCounts[r.id] ?? 0,
      };
    });
    setConversations(convs);
  }, [sb, currentUserId]);

  useEffect(() => {
    loadConversations();
  }, [loadConversations]);

  // ── Realtime ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!sb || !currentUserId) return;

    const channel = sb
      .channel("messaging")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "direct_messages",
      }, (payload: { new: { id: string; conversation_id: string; sender_id: string; content: string; created_at: string; read_at: string | null } }) => {
        const raw = payload.new;
        const msg: Message = {
          id: raw.id,
          conversationId: raw.conversation_id,
          senderId: raw.sender_id,
          content: raw.content,
          createdAt: raw.created_at,
          readAt: raw.read_at,
        };
        setMessages((prev) => ({
          ...prev,
          [msg.conversationId]: [...(prev[msg.conversationId] ?? []), msg],
        }));
        loadConversations();
      })
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "direct_conversations",
      }, () => {
        loadConversations();
      })
      .subscribe();

    return () => { sb.removeChannel(channel); };
  }, [sb, currentUserId, loadConversations]);

  // ── Load messages for an open chat ────────────────────────────────────────
  const ensureMessages = useCallback(async (conversationId: string) => {
    if (!sb || messages[conversationId]) return;
    const { data } = await sb
      .from("direct_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at");

    if (data) {
      setMessages((prev) => ({
        ...prev,
        [conversationId]: (data as { id: string; conversation_id: string; sender_id: string; content: string; created_at: string; read_at: string | null }[]).map((m) => ({
          id: m.id,
          conversationId: m.conversation_id,
          senderId: m.sender_id,
          content: m.content,
          createdAt: m.created_at,
          readAt: m.read_at,
        })),
      }));
    }
  }, [sb, messages]);

  // ── Open a chat window ────────────────────────────────────────────────────
  const openChat = useCallback(async (contactId: string) => {
    if (!sb || !currentUserId) return;

    let existing = conversations.find((c) => c.otherUser.id === contactId);
    let convId = existing?.id;

    if (!convId) {
      const { data } = await sb.rpc("get_or_create_conversation", { other_user_id: contactId });
      convId = (data as { id: string } | null)?.id;
      if (!convId) return;
      await loadConversations();
    }

    if (!openChats.includes(convId)) {
      setOpenChats((prev) => [...prev.slice(-2), convId!]);
    }
    await ensureMessages(convId);
  }, [sb, currentUserId, conversations, openChats, loadConversations, ensureMessages]);

  const closeChat = useCallback((conversationId: string) => {
    setOpenChats((prev) => prev.filter((id) => id !== conversationId));
  }, []);

  // ── Send message ──────────────────────────────────────────────────────────
  const sendMessage = useCallback(async (
    conversationId: string | null,
    recipientId: string,
    content: string,
  ): Promise<string | null> => {
    if (!sb || !currentUserId) return null;

    let convId = conversationId;

    if (!convId) {
      const { data } = await sb.rpc("get_or_create_conversation", { other_user_id: recipientId });
      convId = (data as { id: string } | null)?.id ?? null;
      if (!convId) return null;
      await loadConversations();
    }

    const { error } = await sb.from("direct_messages").insert({
      conversation_id: convId,
      sender_id: currentUserId,
      content,
    });

    if (!error) {
      await sb.from("direct_conversations").update({ last_message_at: new Date().toISOString() }).eq("id", convId);
    }

    return error ? null : convId;
  }, [sb, currentUserId, loadConversations]);

  // ── Accept / block ────────────────────────────────────────────────────────
  const acceptConversation = useCallback(async (conversationId: string) => {
    if (!sb) return;
    await sb.from("direct_conversations").update({ status: "accepted" }).eq("id", conversationId);
    await loadConversations();
  }, [sb, loadConversations]);

  const blockConversation = useCallback(async (conversationId: string) => {
    if (!sb) return;
    await sb.from("direct_conversations").update({ status: "blocked" }).eq("id", conversationId);
    setOpenChats((prev) => prev.filter((id) => id !== conversationId));
    await loadConversations();
  }, [sb, loadConversations]);

  // ── Search users ──────────────────────────────────────────────────────────
  const searchUsers = useCallback(async (query: string): Promise<Contact[]> => {
    if (!sb || !query.trim()) return [];
    const q = query.trim();
    const { data } = await sb
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`)
      .neq("id", currentUserId ?? "")
      .limit(10);
    return ((data ?? []) as { id: string; username: string | null; full_name: string | null; avatar_url: string | null }[]).map((p) => ({
      id: p.id,
      username: p.username,
      fullName: p.full_name,
      avatarUrl: p.avatar_url,
    }));
  }, [sb, currentUserId]);

  // ── Mark read ─────────────────────────────────────────────────────────────
  const markRead = useCallback(async (conversationId: string) => {
    if (!sb || !currentUserId) return;
    await sb
      .from("direct_messages")
      .update({ read_at: new Date().toISOString() })
      .eq("conversation_id", conversationId)
      .neq("sender_id", currentUserId)
      .is("read_at", null);
    await loadConversations();
  }, [sb, currentUserId, loadConversations]);

  const totalUnread = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <MessagingContext.Provider value={{
      currentUserId,
      panelOpen,
      openPanel: () => setPanelOpen(true),
      closePanel: () => setPanelOpen(false),
      togglePanel: () => setPanelOpen((p) => !p),
      contacts,
      conversations,
      totalUnread,
      openChats,
      openChat,
      closeChat,
      getMessages: (id) => messages[id] ?? [],
      sendMessage,
      acceptConversation,
      blockConversation,
      markRead,
      searchUsers,
    }}>
      {children}
    </MessagingContext.Provider>
  );
}
