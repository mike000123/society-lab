import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import type { Database } from "@/lib/database.types";
import { getSupabasePublicEnv } from "@/lib/supabase/public-env";

let lastSupabaseMiddlewareWarningAt = 0;

function logMiddlewareWarningOnce(message: string) {
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  const now = Date.now();
  if (now - lastSupabaseMiddlewareWarningAt < 30_000) {
    return;
  }

  lastSupabaseMiddlewareWarningAt = now;
  console.warn(message);
}

export async function updateSession(request: NextRequest) {
  const env = getSupabasePublicEnv();

  if (!env) {
    return NextResponse.next({
      request,
    });
  }

  let response = NextResponse.next({
    request,
  });

  const supabase = createServerClient<Database>(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headersToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({
          request,
        });

        for (const { name, options, value } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }

        for (const [name, value] of Object.entries(headersToSet)) {
          response.headers.set(name, value);
        }
      },
    },
    global: {
      fetch: async (input, init) => {
        try {
          return await fetch(input, init);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          logMiddlewareWarningOnce(`[supabase middleware] Network request skipped: ${message}`);

          return new Response(
            JSON.stringify({
              error: "supabase_unreachable",
              message: "Supabase could not be reached from middleware.",
            }),
            {
              status: 503,
              headers: {
                "Content-Type": "application/json",
              },
            },
          );
        }
      },
    },
  });

  try {
    await supabase.auth.getUser();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logMiddlewareWarningOnce(`[supabase middleware] Session refresh skipped: ${message}`);

    return response;
  }

  response.headers.set("Cache-Control", "private, no-store");

  return response;
}
