import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  ClipboardCheck,
  Landmark,
  MessageSquare,
  Network,
} from "lucide-react";

import { SharedLearnersPanel } from "@/components/social/SharedLearnersPanel";
import { LessonSectionHeader } from "@/components/learn/LessonSectionHeader";
import type { LearningModule, ResolvedLearningModule } from "@/lib/learn/modules";
import { getLessonSimulationHref, hasLessonSimulator } from "@/lib/learn/simulator-routing";
import type { LearningTrack } from "@/lib/tracks/config";
import { cn, withQuery } from "@/lib/utils";

const ACTION_ICON_TONES = [
  "border-blue-100 bg-blue-50 text-blue-600",
  "border-emerald-100 bg-emerald-50 text-emerald-600",
  "border-slate-100 bg-slate-50 text-slate-600",
  "border-amber-100 bg-amber-50 text-amber-600",
] as const;

export function LessonNextActions({
  compact = false,
  currentTrack,
  indexOverride,
  module,
  nextModule,
  quizQuestionCount,
}: {
  compact?: boolean;
  currentTrack?: LearningTrack | null;
  indexOverride?: number;
  module: ResolvedLearningModule;
  nextModule?: LearningModule | null;
  quizQuestionCount?: number;
}) {
  const simulationHref = getLessonSimulationHref(module, currentTrack);
  const hasSimulator = hasLessonSimulator(module);
  const discussionHref = withQuery("/discussions", {
    module: module.slug,
    prompt: module.discussionPrompt,
  });
  const quizHref = `/quiz/${module.slug}`;
  const continueHref = nextModule ? `/learn/${nextModule.slug}` : "/learn?view=tracks";
  const reformsHref = module.proposals?.length ? "#what-could-change" : "/governance";

  const actions = [
    {
      cta: "Go to discussions \u2192",
      description: "Join a conversation with peers and share perspectives.",
      href: discussionHref,
      icon: MessageSquare,
      iconTone: ACTION_ICON_TONES[0],
      label: "Discuss this idea",
    },
    {
      cta: `${hasSimulator ? "Open simulator" : "Explore a related lab"} \u2192`,
      description: "Test scenarios and explore long-term impacts.",
      href: simulationHref,
      icon: Network,
      iconTone: ACTION_ICON_TONES[1],
      label: hasSimulator ? "Run a simulation" : "Explore a related lab",
    },
    {
      cta: "Open governance lab \u2192",
      description: "See proposals and reforms that could reshape the system.",
      href: reformsHref,
      icon: Landmark,
      iconTone: ACTION_ICON_TONES[2],
      label: "Explore reforms",
    },
    {
      cta: "Go to study library \u2192",
      description: "Find readings, videos, and data to go deeper.",
      href: "/study",
      icon: BookOpenText,
      iconTone: ACTION_ICON_TONES[3],
      label: "Study more",
    },
  ];

  return (
    <section className={cn("space-y-4", compact ? "" : "space-y-6")} id="next-actions">
      <div className="rounded-[1.75rem] border border-[rgba(28,36,48,0.08)] bg-white px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.045)]">
        <div className="flex items-start justify-between gap-4">
          <LessonSectionHeader
            accent={module.accent}
            compact
            id="next-actions-heading"
            index={indexOverride ?? (compact ? 8 : 7)}
            subtitle="Choose your next step."
            title="Choose your next step"
          />
          {quizQuestionCount ? (
            <Link
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_28px_rgba(37,99,235,0.18)] transition hover:bg-blue-700"
              href={quizHref}
            >
              Quiz
              <ClipboardCheck className="h-4 w-4" />
            </Link>
          ) : null}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {actions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                className="flex min-h-[11rem] flex-col rounded-[1.2rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-4 transition hover:border-[rgba(28,36,48,0.16)]"
                href={action.href}
                key={action.label}
              >
                <div className="flex items-start gap-3">
                  <div className={cn("flex h-9 w-9 flex-none items-center justify-center rounded-full border", action.iconTone)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">{action.label}</h3>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{action.description}</p>
                  </div>
                </div>
                <p className="mt-auto pt-3 text-sm font-semibold text-primary">{action.cta}</p>
              </Link>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-between rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-3">
          <p className="text-sm text-slate-600">
            {nextModule
              ? `Continue with ${nextModule.title}.`
              : "Open the broader track and keep exploring from here."}
          </p>
          <Link
            className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-blue-700"
            href={continueHref}
          >
            {nextModule ? "Continue the track" : "Open track explorer"}
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {!compact ? (
        <SharedLearnersPanel contextSlug={module.slug} contextTitle={module.title} contextType="module" />
      ) : null}
    </section>
  );
}
