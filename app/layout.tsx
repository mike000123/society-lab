import "./globals.css";
import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { MessagingProvider } from "@/components/messaging/MessagingContext";
import { ContactsPanel } from "@/components/messaging/ContactsPanel";
import { ChatWindows } from "@/components/messaging/ChatWindow";
import { FloatingMessagingButton } from "@/components/messaging/FloatingMessagingButton";
import { I18nProvider } from "@/lib/i18n";

export const metadata: Metadata = {
  title: "Society Lab",
  description: "A civic intelligence lab for systemic policy thinking, simulations, and structured debate.",
};

// Inline script: runs before React hydrates to prevent flash of wrong theme
const themeScript = `(function(){try{var t=localStorage.getItem("theme");document.documentElement.classList.add(t==="dark"?"dark":"light");}catch(e){document.documentElement.classList.add("light");}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-screen">
        <div className="grid-overlay fixed inset-0 -z-10 opacity-40" />
        <I18nProvider>
        <MessagingProvider>
          <SiteHeader />
          <main className="px-4 py-6 md:px-8 lg:py-8">{children}</main>
          {/* Floating messaging UI — auth-gated inside each component */}
          <FloatingMessagingButton />
          <ContactsPanel />
          <ChatWindows />
        </MessagingProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
