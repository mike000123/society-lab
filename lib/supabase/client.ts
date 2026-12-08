"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

import type { Database } from "@/lib/database.types";
import { requireSupabasePublicEnv } from "@/lib/supabase/public-env";

export type BrowserSupabaseClient = ReturnType<typeof createBrowserClient<Database>>;

let browserClient: BrowserSupabaseClient | undefined;
let lastSupabaseClientWarningAt = 0;

function isLocalDevBrowser() {
  return (
    typeof window !== "undefined" &&
    process.env.NODE_ENV === "development" &&
    (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost")
  );
}

function logClientWarningOnce(message: string) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  const now = Date.now();
  if (now - lastSupabaseClientWarningAt < 30_000) {
    return;
  }

  lastSupabaseClientWarningAt = now;
  console.warn(message);
}

export function createClient() {
  if (browserClient) {
    return browserClient;
  }

  const { publishableKey, url } = requireSupabasePublicEnv();

  browserClient = createBrowserClient<Database>(url, publishableKey, {
    auth: {
      autoRefreshToken: isLocalDevBrowser() ? false : undefined,
    },
  });

  return browserClient;
}

export async function safeGetClientUser(client: BrowserSupabaseClient | null | undefined): Promise<{
  error: Error | null;
  user: User | null;
}> {
  if (!client) {
    return { error: null, user: null };
  }

  try {
    const { data, error } = await client.auth.getSession();

    if (error) {
      if (process.env.NODE_ENV === "development") {
        logClientWarningOnce(`[supabase client] Session read skipped: ${error.message}`);
      }

      return { error, user: null };
    }

    return {
      error: null,
      user: data.session?.user ?? null,
    };
  } catch (error) {
    const normalizedError = error instanceof Error ? error : new Error(String(error));
    logClientWarningOnce(`[supabase client] Session read skipped: ${normalizedError.message}`);
    return { error: normalizedError, user: null };
  }
}
