"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Locale = "en" | "el";

// ─── Translations ─────────────────────────────────────────────────────────────

const translations = {
  en: {
    // Nav
    nav_learn: "Learn",
    nav_simulate: "Simulate",
    nav_discuss: "Discuss",
    nav_governance: "Governance",
    nav_map: "Map",
    nav_study: "Study",

    // Header
    site_tagline: "Civic intelligence for a better future",
    search_placeholder: "Search simulators, topics, models...",

    // Auth
    auth_sign_in: "Sign in",
    auth_sign_up: "Sign up",
    auth_sign_out: "Sign out",
    auth_edit_profile: "Edit profile",
    auth_welcome_back: "Welcome back",

    // Messaging
    msg_messages: "Messages",
    msg_search_placeholder: "Find people by name…",
    msg_requests: "Requests",
    msg_conversations: "Conversations",
    msg_shared_learners: "Shared learners",
    msg_people: "People",
    msg_searching: "Searching…",
    msg_no_users: "No users found.",
    msg_no_contacts: "Search for a person above to start a conversation.",
    msg_wants_to_chat: "Wants to chat with you",
    msg_blocked: "Blocked",
    msg_type_message: "Type a message…",
    msg_send: "Send",
    msg_accept: "Accept",
    msg_block: "Block",
    msg_pending_notice: "wants to start a conversation with you.",
    msg_open_messages: "Open messages",

    // Common actions
    common_continue: "Continue",
    common_back: "Back",
    common_next: "Next",
    common_close: "Close",
    common_save: "Save",
    common_cancel: "Cancel",
    common_loading: "Loading…",
    common_error: "Something went wrong.",
    common_view_all: "View all",
    common_start: "Start with a question",
    common_explore: "Explore simulations",

    // Profile / dashboard
    profile_modules_completed: "Modules completed",
    profile_simulations_saved: "Simulations saved",
    profile_discussion_contributions: "Discussion contributions",
    profile_proposals_voted: "Proposals voted",
    profile_learning_progress: "Learning progress",
    profile_level: "Level",
    profile_beginner: "Beginner",
    profile_intermediate: "Intermediate",
    profile_advanced: "Advanced",
    profile_continue_learning: "Continue learning",
    profile_recent_achievements: "Recent achievements",
    profile_your_activity: "Your activity",
    profile_your_paths: "Your paths",
    profile_next_in: "Next in",
    profile_complete: "complete",
    profile_modules: "modules",
    profile_view_all_achievements: "View all achievements",
    profile_view_all_activity: "View all activity",
    profile_activity_empty: "Your activity log will fill up as you complete modules, join discussions, save simulations, and draft proposals.",

    // Learn
    learn_next_module: "Next module",
    learn_quiz: "Quiz",
    learn_questions: "questions",
    learn_start_quiz: "Start quiz",
    learn_discuss: "Discuss",
    learn_simulate: "Simulate",
    learn_explore: "Explore",
    learn_study: "Study",
    learn_choose_next: "Choose your next step",

    // Footer / misc
    footer_about: "About",
    footer_privacy: "Privacy",
    footer_terms: "Terms",
  },

  el: {
    // Nav
    nav_learn: "Μάθηση",
    nav_simulate: "Προσομοίωση",
    nav_discuss: "Συζήτηση",
    nav_governance: "Διακυβέρνηση",
    nav_map: "Χάρτης",
    nav_study: "Μελέτη",

    // Header
    site_tagline: "Πολιτική νοημοσύνη για ένα καλύτερο μέλλον",
    search_placeholder: "Αναζήτηση προσομοιώσεων, θεμάτων, μοντέλων...",

    // Auth
    auth_sign_in: "Σύνδεση",
    auth_sign_up: "Εγγραφή",
    auth_sign_out: "Αποσύνδεση",
    auth_edit_profile: "Επεξεργασία προφίλ",
    auth_welcome_back: "Καλώς ήρθες",

    // Messaging
    msg_messages: "Μηνύματα",
    msg_search_placeholder: "Αναζήτηση ατόμων με το όνομά τους…",
    msg_requests: "Αιτήματα",
    msg_conversations: "Συνομιλίες",
    msg_shared_learners: "Κοινοί εκπαιδευόμενοι",
    msg_people: "Άτομα",
    msg_searching: "Αναζήτηση…",
    msg_no_users: "Δεν βρέθηκαν χρήστες.",
    msg_no_contacts: "Αναζητήστε κάποιον παραπάνω για να ξεκινήσετε συνομιλία.",
    msg_wants_to_chat: "Θέλει να συνομιλήσει μαζί σου",
    msg_blocked: "Αποκλεισμένος",
    msg_type_message: "Γράψε ένα μήνυμα…",
    msg_send: "Αποστολή",
    msg_accept: "Αποδοχή",
    msg_block: "Αποκλεισμός",
    msg_pending_notice: "θέλει να ξεκινήσει συνομιλία μαζί σου.",
    msg_open_messages: "Άνοιγμα μηνυμάτων",

    // Common actions
    common_continue: "Συνέχεια",
    common_back: "Πίσω",
    common_next: "Επόμενο",
    common_close: "Κλείσιμο",
    common_save: "Αποθήκευση",
    common_cancel: "Ακύρωση",
    common_loading: "Φόρτωση…",
    common_error: "Κάτι πήγε στραβά.",
    common_view_all: "Προβολή όλων",
    common_start: "Ξεκινήστε με μια ερώτηση",
    common_explore: "Εξερευνήστε προσομοιώσεις",

    // Profile / dashboard
    profile_modules_completed: "Ολοκληρωμένες ενότητες",
    profile_simulations_saved: "Αποθηκευμένες προσομοιώσεις",
    profile_discussion_contributions: "Συνεισφορές σε συζητήσεις",
    profile_proposals_voted: "Ψηφισμένες προτάσεις",
    profile_learning_progress: "Πρόοδος μάθησης",
    profile_level: "Επίπεδο",
    profile_beginner: "Αρχάριος",
    profile_intermediate: "Μέσος",
    profile_advanced: "Προχωρημένος",
    profile_continue_learning: "Συνέχεια μάθησης",
    profile_recent_achievements: "Πρόσφατα επιτεύγματα",
    profile_your_activity: "Η δραστηριότητά σου",
    profile_your_paths: "Τα μονοπάτια σου",
    profile_next_in: "Επόμενο στο",
    profile_complete: "ολοκληρωμένο",
    profile_modules: "ενότητες",
    profile_view_all_achievements: "Προβολή όλων των επιτευγμάτων",
    profile_view_all_activity: "Προβολή όλης της δραστηριότητας",
    profile_activity_empty: "Το ιστορικό δραστηριότητάς σου θα συμπληρωθεί καθώς ολοκληρώνεις ενότητες, συμμετέχεις σε συζητήσεις, αποθηκεύεις προσομοιώσεις και συντάσσεις προτάσεις.",

    // Learn
    learn_next_module: "Επόμενη ενότητα",
    learn_quiz: "Κουίζ",
    learn_questions: "ερωτήσεις",
    learn_start_quiz: "Έναρξη κουίζ",
    learn_discuss: "Συζήτηση",
    learn_simulate: "Προσομοίωση",
    learn_explore: "Εξερεύνηση",
    learn_study: "Μελέτη",
    learn_choose_next: "Επέλεξε το επόμενο βήμα",

    // Footer / misc
    footer_about: "Σχετικά",
    footer_privacy: "Απόρρητο",
    footer_terms: "Όροι",
  },
} satisfies Record<Locale, Record<string, string>>;

export type TranslationKey = keyof typeof translations.en;

// ─── Context ──────────────────────────────────────────────────────────────────

type I18nContextValue = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: (key: TranslationKey) => string;
};

const I18nContext = createContext<I18nContextValue | null>(null);

const STORAGE_KEY = "sl_locale";

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === "en" || stored === "el") setLocaleState(stored);
    } catch {}
  }, []);

  const setLocale = (l: Locale) => {
    setLocaleState(l);
    try { localStorage.setItem(STORAGE_KEY, l); } catch {}
  };

  const t = (key: TranslationKey): string =>
    translations[locale][key] ?? translations.en[key] ?? key;

  return (
    <I18nContext.Provider value={{ locale, setLocale, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
