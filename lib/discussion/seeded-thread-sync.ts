"use client";

import type { BrowserSupabaseClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/database.types";
import type { SeededPublicThread } from "@/lib/discussion/seeded-public-threads";

type PostKind = Database["public"]["Enums"]["post_kind"];

export type SeededLivePost = {
  author_label: string;
  content: string;
  created_at: string;
  id: string;
  kind: PostKind;
  parentId: string | null;
};

const UNIQUE_VIOLATION = "23505";

/**
 * Finds (or, if the caller is signed in, creates) the real `threads` row
 * that backs a seeded/canonical public discussion, keyed by `threads.slug`.
 * Returns null when no row exists yet and the caller can't create one
 * (not signed in) -- the discussion is still readable, just not "live" yet.
 */
export async function getOrCreateSeededThreadId(
  supabase: BrowserSupabaseClient,
  thread: SeededPublicThread,
  userId: string | null,
): Promise<string | null> {
  const existing = await supabase.from("threads").select("id").eq("slug", thread.id).maybeSingle();

  if (existing.data) return existing.data.id;
  if (existing.error) {
    console.error("[seeded-thread-sync] Failed to look up thread", existing.error);
  }
  if (!userId) return null;

  const inserted = await supabase
    .from("threads")
    .insert({
      author_id: userId,
      context_slug: thread.contextSlug,
      context_type: thread.contextType,
      kind: "public_discussion",
      participation_mode: "open",
      prompt: thread.prompt,
      slug: thread.id,
      status: "open",
      title: thread.title,
      visibility: "public",
    })
    .select("id")
    .single();

  if (!inserted.error && inserted.data) return inserted.data.id;

  // Someone else created it a moment ago -- fetch what they made instead of erroring.
  if (inserted.error?.code === UNIQUE_VIOLATION) {
    const retry = await supabase.from("threads").select("id").eq("slug", thread.id).maybeSingle();
    return retry.data?.id ?? null;
  }

  console.error("[seeded-thread-sync] Failed to create thread", inserted.error);
  return null;
}

export async function fetchSeededLivePosts(
  supabase: BrowserSupabaseClient,
  threadRowId: string,
): Promise<SeededLivePost[]> {
  const { data, error } = await supabase
    .from("posts")
    .select("id, author_id, content, created_at, kind, metadata")
    .eq("thread_id", threadRowId)
    .order("created_at", { ascending: true })
    .limit(200);

  if (error || !data) {
    if (error) console.error("[seeded-thread-sync] Failed to load posts", error);
    return [];
  }

  const authorIds = Array.from(new Set(data.map((row) => row.author_id)));
  const { data: profiles } = authorIds.length
    ? await supabase.from("profiles").select("id, username, full_name").in("id", authorIds)
    : { data: [] as { id: string; username: string | null; full_name: string | null }[] };

  const labelById = new Map((profiles ?? []).map((p) => [p.id, p.username ?? p.full_name ?? "Community member"]));

  return data.map((row) => {
    const metadata = row.metadata as Record<string, unknown> | null;
    return {
      author_label: labelById.get(row.author_id) ?? "Community member",
      content: row.content,
      created_at: row.created_at,
      id: row.id,
      kind: row.kind,
      parentId: typeof metadata?.parentId === "string" ? metadata.parentId : null,
    };
  });
}

export async function insertSeededPost(
  supabase: BrowserSupabaseClient,
  threadRowId: string,
  userId: string,
  kind: PostKind,
  content: string,
  parentId: string | null,
): Promise<SeededLivePost> {
  const { data, error } = await supabase
    .from("posts")
    .insert({
      author_id: userId,
      content,
      kind,
      metadata: parentId ? { parentId } : {},
      thread_id: threadRowId,
    })
    .select("id, content, created_at, kind")
    .single();

  if (error || !data) {
    throw error ?? new Error("Unable to post comment.");
  }

  return {
    author_label: "You",
    content: data.content,
    created_at: data.created_at,
    id: data.id,
    kind: data.kind,
    parentId,
  };
}
