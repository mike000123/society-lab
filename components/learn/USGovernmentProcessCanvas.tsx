"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeDollarSign,
  BookOpenText,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Gavel,
  Home,
  Landmark,
  Layers3,
  MessageSquare,
  PenLine,
  Scale,
  ScrollText,
  Settings2,
  ShieldAlert,
  Sparkles,
  Stamp,
  Users2,
  Vote,
  WalletCards,
  X,
} from "lucide-react";

import { CausalLoopDiagram } from "@/components/learn/CausalLoopDiagram";
import { MiniLesson } from "@/components/learn/MiniLesson";
import { LessonInteractive } from "@/components/learn/LessonInteractive";
import { LessonSectionHeader } from "@/components/learn/LessonSectionHeader";
import { SharedLearnersPanel } from "@/components/social/SharedLearnersPanel";
import { extractFirstSentence, getExpectedObservations, lessonAccentClasses } from "@/components/learn/lesson-theme";
import { isKnownBrokenLearningChartUrl } from "@/lib/learn/chart-health";
import type {
  LearningArticleBlock,
  LearningArticleCard,
  LearningArticleChart,
  LearningArticleDocument,
  LearningArticleSource,
} from "@/lib/learn/content";
import type { CausalLoop, LearningModule, ResolvedLearningModule } from "@/lib/learn/modules";
import { getLessonSimulationHref, hasLessonSimulator } from "@/lib/learn/simulator-routing";
import type { LearningTrack } from "@/lib/tracks/config";
import { cn, withQuery } from "@/lib/utils";

type PanelState = {
  content: ReactNode;
  eyebrow?: string;
  title: string;
} | null;

type ArticleSection = { blocks: LearningArticleBlock[]; heading?: string };

type ProcessStep = {
  bottleneck?: string;
  detail: {
    bullets?: string[];
    links?: Array<{ href: string; label: string }>;
    paragraphs?: string[];
    summary?: string;
  };
  icon: React.ElementType;
  summary: string;
  title: string;
};

type CompactCard = {
  detail: {
    bullets?: string[];
    links?: Array<{ href: string; label: string }>;
    paragraphs?: string[];
    summary?: string;
  };
  icon: React.ElementType;
  summary: string;
  title: string;
};

function getQuickMapCards(article?: LearningArticleDocument | null): LearningArticleCard[] {
  const cardsBlock = article?.blocks.find(
    (block): block is Extract<LearningArticleBlock, { type: "cards" }> => block.type === "cards",
  );

  return cardsBlock?.items ?? [];
}

function getArticleSections(article?: LearningArticleDocument | null): ArticleSection[] {
  if (!article) return [];

  const sections: ArticleSection[] = [];
  let current: ArticleSection = { blocks: [] };
  let skippedCards = false;

  for (const block of article.blocks) {
    if (!skippedCards && block.type === "cards") {
      skippedCards = true;
      continue;
    }

    if (block.type === "heading" && block.level === 2) {
      if (current.heading || current.blocks.length) {
        sections.push(current);
      }
      current = { blocks: [], heading: block.text };
      continue;
    }

    if (block.type === "sources") {
      continue;
    }

    current.blocks.push(block);
  }

  if (current.heading || current.blocks.length) {
    sections.push(current);
  }

  return sections;
}

function getParagraphs(blocks: LearningArticleBlock[]) {
  return blocks
    .filter((block): block is Extract<LearningArticleBlock, { type: "paragraph" }> => block.type === "paragraph")
    .map((block) => block.text);
}

function getCallouts(blocks: LearningArticleBlock[]) {
  return blocks
    .filter((block): block is Extract<LearningArticleBlock, { type: "callout" }> => block.type === "callout")
    .map((block) => block.text);
}

function getChartBlock(article?: LearningArticleDocument | null) {
  return article?.blocks.find(
    (block): block is Extract<LearningArticleBlock, { type: "charts" }> => block.type === "charts",
  );
}

function getSourceBlock(article?: LearningArticleDocument | null) {
  return article?.blocks.find(
    (block): block is Extract<LearningArticleBlock, { type: "sources" }> => block.type === "sources",
  );
}

function renderSourceLink(link: LearningArticleSource) {
  return (
    <a
      className="flex items-start justify-between gap-3 rounded-[1.1rem] border border-[rgba(28,36,48,0.08)] bg-white/90 px-4 py-3 transition hover:border-[rgba(28,36,48,0.16)]"
      href={link.url}
      key={`${link.label}-${link.url}`}
      rel="noreferrer"
      target="_blank"
    >
      <div>
        <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-400">{link.label}</p>
        <p className="mt-1 text-sm font-medium leading-6 text-slate-900">{link.title}</p>
      </div>
      <ExternalLink className="mt-0.5 h-4 w-4 flex-none text-slate-400" />
    </a>
  );
}

function EvidenceChartCard({
  chart,
  fallbackLinks,
}: {
  chart?: LearningArticleChart;
  fallbackLinks: LearningArticleSource[];
}) {
  if (!chart) {
    return (
      <div className="rounded-[1.5rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.72)] px-5 py-5">
        <p className="text-sm leading-7 text-slate-600">
          This lesson does not yet have a dedicated local chart series, so the evidence trail below stays linked to the
          current sources instead.
        </p>
        {fallbackLinks.length ? <div className="mt-4 grid gap-3">{fallbackLinks.slice(0, 3).map((link) => renderSourceLink(link))}</div> : null}
      </div>
    );
  }

  if (isKnownBrokenLearningChartUrl(chart.url)) {
    return (
      <div className="rounded-[1.5rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.72)] px-5 py-5">
        <p className="text-sm font-semibold text-slate-900">This external chart link has gone stale</p>
        <p className="mt-2 text-sm leading-7 text-slate-600">
          The current evidence trail is still preserved, but this specific embed no longer resolves cleanly. You can
          still open the original chart and use the source links below.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <a
            className="inline-flex items-center gap-2 rounded-full border border-[rgba(28,36,48,0.12)] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
            href={chart.url}
            rel="noreferrer"
            target="_blank"
          >
            Open original chart
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>
    );
  }

  return (
    <article className="overflow-hidden rounded-[1.5rem] border border-[rgba(28,36,48,0.08)] bg-white shadow-[0_16px_30px_rgba(28,36,48,0.05)]">
      <div className="border-b border-[rgba(28,36,48,0.06)] px-5 py-4">
        <h4 className="text-[1.08rem] font-semibold leading-tight text-slate-900">{chart.title}</h4>
        {chart.note ? <p className="mt-1.5 text-sm leading-6 text-slate-600">{chart.note}</p> : null}
      </div>
      <iframe
        allow="web-share; clipboard-write"
        className="w-full"
        loading="eager"
        referrerPolicy="strict-origin-when-cross-origin"
        src={chart.url}
        style={{ border: 0, height: Math.max(360, chart.height - 120) }}
        title={chart.title}
      />
    </article>
  );
}

function DetailDrawer({
  accentClass,
  panel,
  onClose,
}: {
  accentClass: string;
  panel: PanelState;
  onClose: () => void;
}) {
  if (!panel) return null;

  return (
    <>
      <button
        aria-label="Close details"
        className="fixed inset-0 z-40 bg-slate-950/22 backdrop-blur-[1px]"
        onClick={onClose}
        type="button"
      />
      <aside className="fixed inset-x-4 bottom-4 z-50 max-h-[78vh] overflow-hidden rounded-[1.8rem] border border-[rgba(28,36,48,0.10)] bg-[rgba(248,250,252,0.98)] shadow-[0_30px_70px_rgba(15,23,42,0.18)] md:inset-x-auto md:right-6 md:top-24 md:bottom-auto md:w-[25rem]">
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(28,36,48,0.06)] px-5 py-4">
          <div>
            {panel.eyebrow ? <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.2em]", accentClass)}>{panel.eyebrow}</p> : null}
            <h3 className="mt-1 text-[1.28rem] font-semibold leading-tight text-slate-900">{panel.title}</h3>
          </div>
          <button
            aria-label="Close details panel"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(28,36,48,0.08)] bg-white text-slate-500 transition hover:text-slate-900"
            onClick={onClose}
            type="button"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[calc(78vh-5.5rem)] space-y-4 overflow-y-auto px-5 py-5 text-sm leading-7 text-slate-700">
          {panel.content}
        </div>
      </aside>
    </>
  );
}

function processArrow() {
  return <ArrowRight className="hidden h-4 w-4 flex-none text-slate-300 xl:block" />;
}

function inlineDetailCard({
  accent,
  children,
  summary,
  title,
}: {
  accent: string;
  children: ReactNode;
  summary: string;
  title: string;
}) {
  return (
    <details className="group rounded-[1.35rem] border border-[rgba(28,36,48,0.08)] bg-white/92">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{summary}</p>
        </div>
        <span className={cn("text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400 transition group-open:rotate-180", accent)}>
          ˅
        </span>
      </summary>
      <div className="border-t border-[rgba(28,36,48,0.06)] px-4 py-4">{children}</div>
    </details>
  );
}

export function USGovernmentProcessCanvas({
  article,
  currentTrack,
  module,
  nextModule,
  quizQuestionCount,
  supportImageSrc,
}: {
  article?: LearningArticleDocument | null;
  currentTrack?: LearningTrack | null;
  module: ResolvedLearningModule;
  nextModule?: LearningModule | null;
  quizQuestionCount?: number;
  supportImageSrc: string;
}) {
  const accent = lessonAccentClasses[module.accent];
  const [panel, setPanel] = useState<PanelState>(null);

  const loops = (module.causalLoop.loops ?? []).filter(
    (l): l is CausalLoop => typeof l === "object" && l !== null && "label" in l,
  );

  const articleSections = useMemo(() => getArticleSections(article), [article]);
  const bigPictureParagraphs = getParagraphs(articleSections[0]?.blocks ?? []);
  const bigPictureCallouts = getCallouts(articleSections[0]?.blocks ?? []);
  const filibusterParagraphs = getParagraphs(articleSections[1]?.blocks ?? []);
  const campaignFinanceParagraphs = getParagraphs(articleSections[2]?.blocks ?? []);
  const chartBlock = useMemo(() => getChartBlock(article), [article]);
  const sourceBlock = useMemo(() => getSourceBlock(article), [article]);
  const quickMapCards = useMemo(() => getQuickMapCards(article), [article]);
  const primaryChart = chartBlock?.items?.[0];
  const secondaryChart = chartBlock?.items?.[1];
  const sources = sourceBlock?.items ?? [];
  const expectedObservations = getExpectedObservations(module);

  const processSteps: ProcessStep[] = useMemo(
    () => [
      {
        icon: Users2,
        summary: "People notice a problem, pressure representatives, and try to move it onto the public agenda.",
        title: "Citizen concern",
        detail: {
          paragraphs: [
            "Most policy change starts before Congress ever votes. Citizens, advocacy groups, unions, businesses, journalists, and local officials turn a lived problem into a demand that institutions cannot ignore.",
            "In the U.S. system, public demand does not automatically become law. It first has to be translated into elections, committee agendas, and a bill that somebody with formal standing is willing to introduce.",
          ],
          bullets: module.systemBug.signals.slice(0, 1),
          summary: "Public pressure starts the process, but it still needs an institutional carrier.",
        },
      },
      {
        icon: FileText,
        summary: "A member of Congress introduces bill text, defining what the system will actually debate.",
        title: "Bill introduced",
        detail: {
          paragraphs: [
            module.simpleExplanation[0],
            module.simpleExplanation[1],
          ],
          summary: "The U.S. does not vote on concerns in the abstract. It votes on formal text that must survive multiple institutions.",
        },
      },
      {
        bottleneck: "Major veto point",
        icon: Layers3,
        summary: "Committees decide whether a proposal gets hearings, amendments, momentum, or quiet death.",
        title: "House committee review",
        detail: {
          paragraphs: [
            "Committees are where many bills effectively live or die. Chairs and leadership decide whether hearings happen, whether the text is marked up, and whether a proposal ever reaches the floor in a serious form.",
            "This is one reason public support is often not enough. A proposal can have a strong headline majority and still fail before most citizens ever see a vote.",
          ],
          bullets: [
            "Agenda control is power: if a bill never gets a hearing, the system can stall before visible floor conflict even begins.",
            "Markup matters: committee changes can transform what finally reaches the chamber.",
          ],
          summary: "A bill can stall long before the televised part of politics begins.",
        },
      },
      {
        icon: Vote,
        summary: "The House votes by simple majority, but only after leadership and committee work align the coalition.",
        title: "House vote",
        detail: {
          paragraphs: [
            "The House is the faster chamber. Its population-based design and stronger majority-party control make it the place where national coalitions are usually expressed most directly.",
            "But even here, passage depends on what reaches the floor, how leadership sequences votes, and whether internal party splits can be managed.",
          ],
          summary: "The House is relatively majoritarian, but it is still not a straight line from polls to law.",
        },
      },
      {
        bottleneck: "Procedural choke point",
        icon: Landmark,
        summary: "Senate committees plus filibuster politics create the most famous modern veto point in the process.",
        title: "Senate committee & filibuster",
        detail: {
          paragraphs: filibusterParagraphs.length
            ? filibusterParagraphs
            : [
                "The filibuster is not in the Constitution, but in practice it raises the threshold for most major legislation above a simple majority.",
                "That means the Senate often functions as the chamber where broad support can still fail.",
              ],
          bullets: [
            "Cloture usually requires 60 votes rather than 51.",
            "Reconciliation is a workaround, not a general solution.",
          ],
          summary: "The Senate's most consequential veto point is partly constitutional and partly procedural.",
        },
      },
      {
        bottleneck: "Supermajority hurdle",
        icon: ScrollText,
        summary: "Even after committee work, Senate passage often depends on ending debate, not just winning the argument.",
        title: "Senate vote",
        detail: {
          paragraphs: [
            "The Senate does not just mirror the House. It over-represents smaller states, moves more slowly, and layers cloture rules on top of bicameralism itself.",
            "This is where the system's protective logic can turn into durable blockage: proposals can clear one chamber and still die because the second chamber has a different electorate, different coalition rules, and extra procedural hurdles.",
          ],
          summary: "Winning one elected chamber is only halfway through the U.S. legislative maze.",
        },
      },
      {
        bottleneck: "Override threshold",
        icon: PenLine,
        summary: "The president can sign, veto, or shape how aggressively the executive branch will later carry the law out.",
        title: "President signs or vetoes",
        detail: {
          paragraphs: [
            module.simpleExplanation[2],
            "A veto is not just symbolic. Congress needs two-thirds in both chambers to override it, which means a president can stop legislation even after the House and Senate have already acted.",
          ],
          summary: "The presidency is not just implementation; it is another full veto player.",
        },
      },
      {
        icon: Settings2,
        summary: "Federal agencies translate statutes into rules, guidance, enforcement priorities, and everyday administration.",
        title: "Agencies implement",
        detail: {
          paragraphs: [
            "Statutes are rarely self-executing. They delegate detail to agencies, which then write rules, interpret mandates, set enforcement priorities, and decide how much capacity to devote to a law.",
            "When Congress stalls, the executive branch often leans harder on agencies to act within existing statutes. That raises both the practical power and the legal vulnerability of agencies.",
          ],
          bullets: module.systemBug.signals.slice(1, 2),
          summary: "A law's real-world effect depends on implementation, not just passage.",
        },
      },
      {
        bottleneck: "Post-legislative veto point",
        icon: Gavel,
        summary: "Courts can narrow, reinterpret, or strike down laws and agency actions after the formal process ends.",
        title: "Courts review",
        detail: {
          paragraphs: [
            module.simpleExplanation[3],
            module.counterArguments[2]?.response ?? "Judicial review is structurally distinct from ordinary politics because it can reshape policy without direct electoral turnover.",
          ],
          bullets: [
            "Laws can be narrowed years after passage.",
            "Agency implementation is especially vulnerable when statutes are broad and contested.",
          ],
          summary: "The process does not end when a bill becomes law. It often moves into litigation.",
        },
      },
    ],
    [filibusterParagraphs, module],
  );

  const whyItMattersCards: CompactCard[] = useMemo(
    () => [
      {
        icon: Home,
        summary: "Routine public priorities can be delayed for years even when broad support exists.",
        title: "Gridlock & delivery",
        detail: {
          paragraphs: [
            module.betterMetrics[0]?.description ?? "",
            "The practical effect is not abstract. Housing, healthcare, climate infrastructure, voting access, and budget basics all depend on whether the system can convert majority demand into durable law.",
          ].filter(Boolean),
          summary: "This module matters because everyday needs still have to pass through institutional choke points.",
        },
      },
      {
        icon: Landmark,
        summary: "The Senate adds a second chamber plus extra supermajority logic on top of it.",
        title: "Senate rules",
        detail: {
          paragraphs: [
            module.betterMetrics[1]?.description ?? "",
            filibusterParagraphs[0] ?? "Modern Senate procedure means many bills need more than a simple majority to move.",
          ].filter(Boolean),
          summary: "A rule not written into the Constitution still shapes what can realistically pass.",
        },
      },
      {
        icon: ShieldAlert,
        summary: "When Congress cannot legislate, presidents and agencies become more central to policymaking.",
        title: "Executive action",
        detail: {
          paragraphs: [
            module.betterMetrics[2]?.description ?? "",
            module.systemBug.signals[2] ?? "",
          ].filter(Boolean),
          summary: "Institutional blockage does not stop policy conflict. It shifts it into different institutions.",
        },
      },
      {
        icon: WalletCards,
        summary: "Budget deadlines become leverage, turning basic governance into recurring crisis politics.",
        title: "Budget stability",
        detail: {
          paragraphs: [
            module.betterMetrics[3]?.description ?? "",
            "Continuing resolutions, shutdown threats, debt-ceiling standoffs, and last-minute omnibus bargaining are not side shows. They reveal how hard ordinary governing has become.",
          ],
          summary: "Even funding the government becomes a test of whether the system can still coordinate itself.",
        },
      },
    ],
    [filibusterParagraphs, module],
  );

  const quickMapTiles: CompactCard[] = useMemo(
    () => [
      {
        icon: Landmark,
        summary: quickMapCards[0]?.body ?? "Congress legislates, the president executes, and courts can still intervene later.",
        title: "Three branches",
        detail: {
          paragraphs: [
            module.simpleExplanation[0],
            module.simpleExplanation[2],
            module.simpleExplanation[3],
          ],
          summary: "The architecture is intentionally fragmented: three branches plus two chambers plus the states.",
        },
      },
      {
        icon: Home,
        summary: "States are not just local administrators. They are separate power centers inside the federal design.",
        title: "Federalism",
        detail: {
          paragraphs: [
            module.simpleExplanation[0],
            "Federalism means policy can stall or diverge not only in Washington but across states with different laws, budgets, courts, and electoral rules.",
          ],
          summary: "The U.S. is one federal system made of overlapping state systems, not a single command chain.",
        },
      },
      {
        icon: Layers3,
        summary: "Committees decide what gets time, attention, amendment, and momentum.",
        title: "Committees",
        detail: {
          paragraphs: [
            "Most bills are shaped or stopped long before a full chamber vote. Committee chairs, hearing calendars, staff capacity, and markup decisions are structural filters that determine which ideas even get serious treatment.",
            "Because this power is procedural rather than theatrical, it often stays invisible to casual observers.",
          ],
          summary: "Committees are gatekeepers, not just workrooms.",
        },
      },
      {
        icon: BadgeDollarSign,
        summary: "Funding networks and organized interests influence who runs, what advances, and who gets heard.",
        title: "Money & lobbying",
        detail: {
          paragraphs: campaignFinanceParagraphs.length
            ? campaignFinanceParagraphs
            : [
                "Campaign finance and organized interests shape which candidates become viable and which issues gain legislative traction.",
              ],
          summary: "Electoral politics is filtered before voting day by money, access, and agenda-setting power.",
        },
      },
      {
        icon: Stamp,
        summary: quickMapCards[1]?.body ?? "A Senate rule can delay or block most major legislation unless cloture is reached.",
        title: "Filibuster",
        detail: {
          paragraphs: filibusterParagraphs.length
            ? filibusterParagraphs
            : [
                "Modern Senate procedure means a determined minority can block major legislation by forcing a 60-vote cloture threshold.",
              ],
          summary: "The filibuster is the informal superpower layered onto the constitutional structure.",
        },
      },
      {
        icon: Scale,
        summary: "Courts interpret statutes, review executive actions, and can narrow policy after formal passage.",
        title: "Courts",
        detail: {
          paragraphs: [
            module.counterArguments[2]?.response ?? "",
            module.realWorldExamples[2]?.outcome ?? "",
          ].filter(Boolean),
          summary: "Judicial review is one of the reasons the process does not stop when legislation is signed.",
        },
      },
    ],
    [campaignFinanceParagraphs, filibusterParagraphs, module, quickMapCards],
  );

  const bottleneckCards: CompactCard[] = useMemo(
    () => [
      {
        icon: Layers3,
        summary: "Bills can sit in committee, never get a hearing, or be rewritten before the public notices.",
        title: "Committee bottlenecks",
        detail: {
          paragraphs: [
            "Committee control is one of the least visible but most powerful veto points. Chairs and party leaders can slow, amend, or bury legislation before it ever reaches a decisive vote.",
            "Because this friction happens upstream, citizens often experience it as vague inaction rather than a visible defeat.",
          ],
          bullets: [
            "Hearings can be delayed.",
            "Markup can dramatically alter the bill.",
            "Floor time depends on leadership priorities.",
          ],
          summary: "Agenda control is often stronger than floor drama.",
        },
      },
      {
        icon: Stamp,
        summary: "Most major legislation needs cloture, which effectively raises the threshold from 51 votes to 60.",
        title: "Senate filibuster",
        detail: {
          paragraphs: filibusterParagraphs.length
            ? filibusterParagraphs
            : [
                "The filibuster lets a determined minority keep bills from moving to a final vote unless cloture is reached.",
              ],
          summary: "The Senate is where the U.S. system most visibly turns broad support into deadlock.",
        },
      },
      {
        icon: PenLine,
        summary: "The president can reject legislation even after both chambers agree on the same text.",
        title: "Presidential veto",
        detail: {
          paragraphs: [
            "Presidential veto power means Congress does not have the final say unless it can assemble a two-thirds override in both chambers.",
            "That is a deliberately high bar. It makes the presidency a genuine co-equal checkpoint rather than just an executor of legislative will.",
          ],
          summary: "One more veto player stands between majorities and durable law.",
        },
      },
      {
        icon: Gavel,
        summary: "Challenges can delay, narrow, or overturn statutes and agency actions after they formally take effect.",
        title: "Court review",
        detail: {
          paragraphs: [
            module.realWorldExamples[2]?.outcome ?? "",
            "This is why policy durability matters. A coalition can win passage and still lose the practical fight later if courts interpret the law narrowly or reject the agency strategy built on it.",
          ],
          summary: "Judicial review is not downstream trivia. It is part of the governing process itself.",
        },
      },
    ],
    [filibusterParagraphs, module],
  );

  const discussionHref = withQuery("/discussions", {
    module: module.slug,
    prompt: module.discussionPrompt,
  });
  const hasSimulator = hasLessonSimulator(module);
  const simulatorHref = getLessonSimulationHref(module, currentTrack);
  const quizHref = `/quiz/${module.slug}`;
  const continueHref = nextModule ? `/learn/${nextModule.slug}` : "/learn?view=tracks";

  return (
    <>
      <div className="space-y-6 xl:space-y-7">
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(17rem,0.95fr)]">
          <section className="space-y-4" id="core-process-overview">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="core-process-overview-heading"
              index={1}
              subtitle="See the route a public problem must travel before it becomes durable national policy."
              title="Core process: how a bill becomes law"
            />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-4 py-4 shadow-[0_18px_34px_rgba(28,36,48,0.04)] sm:px-5 sm:py-5">
              <div className="overflow-x-auto pb-2">
                <div className="flex min-w-max items-stretch gap-2 pr-2">
                  {processSteps.map((step, index) => {
                    const Icon = step.icon;

                    return (
                      <div className="flex items-center gap-2" key={step.title}>
                        <button
                          className="flex h-full w-[7.7rem] flex-none flex-col rounded-[1.25rem] border border-[rgba(28,36,48,0.08)] bg-white px-3 py-3 text-left shadow-[0_6px_16px_rgba(28,36,48,0.03)] transition hover:-translate-y-[1px] hover:border-[rgba(28,36,48,0.18)]"
                          onClick={() =>
                            setPanel({
                              eyebrow: `Step ${index + 1}`,
                              title: step.title,
                              content: (
                                <div className="space-y-4">
                                  {step.detail.summary ? <p className="text-base font-medium leading-7 text-slate-900">{step.detail.summary}</p> : null}
                                  {step.detail.paragraphs?.map((paragraph) => (
                                    <p key={paragraph}>{paragraph}</p>
                                  ))}
                                  {step.detail.bullets?.length ? (
                                    <ul className="space-y-2">
                                      {step.detail.bullets.map((bullet) => (
                                        <li className="flex gap-2" key={bullet}>
                                          <span className={cn("mt-2 h-1.5 w-1.5 flex-none rounded-full", accent.step)} />
                                          <span>{bullet}</span>
                                        </li>
                                      ))}
                                    </ul>
                                  ) : null}
                                  {step.detail.links?.length ? (
                                    <div className="grid gap-3">
                                      {step.detail.links.map((link) => (
                                        <a
                                          className="inline-flex items-center justify-between rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-3 text-sm font-medium text-slate-700"
                                          href={link.href}
                                          key={link.href}
                                          rel="noreferrer"
                                          target="_blank"
                                        >
                                          {link.label}
                                          <ExternalLink className="h-4 w-4" />
                                        </a>
                                      ))}
                                    </div>
                                  ) : null}
                                </div>
                              ),
                            })
                          }
                          type="button"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={cn("inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold", accent.step)}>
                              {index + 1}
                            </span>
                            <span className={cn("inline-flex h-7 w-7 items-center justify-center rounded-[0.7rem] border", accent.icon)}>
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                          </div>
                          <h3 className="mt-3 text-sm font-semibold leading-snug text-slate-900">{step.title}</h3>
                          <p className="mt-2 text-[0.78rem] leading-5 text-slate-600">{step.summary}</p>
                          {step.bottleneck ? (
                            <span className="mt-3 inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[0.62rem] font-semibold uppercase tracking-[0.12em] text-amber-700">
                              {step.bottleneck}
                            </span>
                          ) : (
                            <span className="mt-3 text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Open details</span>
                          )}
                        </button>
                        {index < processSteps.length - 1 ? processArrow() : null}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-4">
                {inlineDetailCard({
                  accent: module.accent === "rose" ? "text-rose-500" : "text-slate-500",
                  title: "Big picture: why the system was designed this way",
                  summary: "Keep the historical design logic visible without forcing a long text block high on the page.",
                  children: (
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.05fr)_minmax(14rem,0.95fr)]">
                      <div className="space-y-3">
                        {(bigPictureParagraphs.length ? bigPictureParagraphs.slice(0, 4) : module.simpleExplanation).map((paragraph) => (
                          <p className="text-sm leading-7 text-slate-700" key={paragraph}>
                            {paragraph}
                          </p>
                        ))}
                        {bigPictureCallouts[0] ? (
                          <div className={cn("rounded-[1rem] border px-4 py-3", accent.line, accent.panel)}>
                            <p className="text-sm leading-6 text-slate-700">{bigPictureCallouts[0]}</p>
                          </div>
                        ) : null}
                      </div>
                      <div className="relative min-h-[15rem] overflow-hidden rounded-[1.35rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.78)]">
                        <Image alt="" className="object-cover" fill sizes="(max-width: 1280px) 100vw, 24rem" src={supportImageSrc} />
                        <div className="absolute inset-x-3 bottom-3 rounded-[1rem] border border-white/50 bg-white/80 px-3 py-3 shadow-[0_10px_24px_rgba(28,36,48,0.08)] backdrop-blur-sm">
                          <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Founding tradeoff</p>
                          <p className="mt-1 text-sm leading-6 text-slate-700">
                            Slow lawmaking was meant to restrain concentrated power. In today&apos;s polarized system, that same design can also normalize stalemate.
                          </p>
                        </div>
                      </div>
                    </div>
                  ),
                })}
              </div>
            </div>
          </section>

          <section className="space-y-4" id="quick-map">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="quick-map-heading"
              index={3}
              subtitle="The shortest orientation strip to the forces shaping U.S. decision-making."
              title="Quick map"
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
              {quickMapTiles.map((tile) => {
                const Icon = tile.icon;

                return (
                  <button
                    className="flex min-h-[8.2rem] flex-col rounded-[1.25rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-4 text-left shadow-[0_8px_20px_rgba(28,36,48,0.04)] transition hover:-translate-y-[1px] hover:border-[rgba(28,36,48,0.18)]"
                    key={tile.title}
                    onClick={() =>
                      setPanel({
                        eyebrow: "Quick map",
                        title: tile.title,
                        content: (
                          <div className="space-y-4">
                            {tile.detail.summary ? <p className="text-base font-medium leading-7 text-slate-900">{tile.detail.summary}</p> : null}
                            {tile.detail.paragraphs?.map((paragraph) => (
                              <p key={paragraph}>{paragraph}</p>
                            ))}
                            {tile.detail.bullets?.length ? (
                              <ul className="space-y-2">
                                {tile.detail.bullets.map((bullet) => (
                                  <li className="flex gap-2" key={bullet}>
                                    <span className={cn("mt-2 h-1.5 w-1.5 flex-none rounded-full", accent.step)} />
                                    <span>{bullet}</span>
                                  </li>
                                ))}
                              </ul>
                            ) : null}
                          </div>
                        ),
                      })
                    }
                    type="button"
                  >
                    <div className="flex items-center gap-3">
                      <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-[0.8rem] border", accent.icon)}>
                        <Icon className="h-4.5 w-4.5" />
                      </span>
                      <h3 className="text-sm font-semibold leading-snug text-slate-900">{tile.title}</h3>
                    </div>
                    <p className="mt-3 text-sm leading-6 text-slate-600">{tile.summary}</p>
                    <span className="mt-auto pt-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Open details</span>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* ── Row 2: Why this matters + Evidence ── */}
        <div className="grid items-start gap-6 xl:grid-cols-2">
          <section className="space-y-4" id="why-this-matters">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="why-this-matters-heading"
              index={2}
              subtitle="These are the practical reasons this architecture matters before we dive into data and objections."
              title="Why this matters"
            />
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-2">
              {whyItMattersCards.map((card) => {
                const Icon = card.icon;

                return (
                  <button
                    className="flex min-h-[10.6rem] flex-col rounded-[1.25rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-4 text-left shadow-[0_8px_20px_rgba(28,36,48,0.04)] transition hover:-translate-y-[1px] hover:border-[rgba(28,36,48,0.18)]"
                    key={card.title}
                    onClick={() =>
                      setPanel({
                        eyebrow: "Why this matters",
                        title: card.title,
                        content: (
                          <div className="space-y-4">
                            {card.detail.summary ? <p className="text-base font-medium leading-7 text-slate-900">{card.detail.summary}</p> : null}
                            {card.detail.paragraphs?.map((paragraph) => (
                              <p key={paragraph}>{paragraph}</p>
                            ))}
                          </div>
                        ),
                      })
                    }
                    type="button"
                  >
                    <span className={cn("inline-flex h-10 w-10 items-center justify-center rounded-[0.8rem] border", accent.icon)}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <h3 className="mt-3 text-base font-semibold leading-snug text-slate-900">{card.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{card.summary}</p>
                    <span className="mt-auto pt-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Learn more</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="space-y-4" id="evidence">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="evidence-heading"
              index={4}
              subtitle="If the system really is dominated by veto points, the evidence should leave a trace."
              title="Evidence"
            />
            <div className="space-y-4 rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-4 py-4 shadow-[0_18px_34px_rgba(28,36,48,0.04)] sm:px-5 sm:py-5">
              <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                <div className="space-y-3">
                  <div className="rounded-[1.2rem] border border-[rgba(28,36,48,0.08)] bg-white/92 px-4 py-4">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Claim</p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{module.systemBug.summary}</p>
                  </div>
                  <div className="rounded-[1.2rem] border border-[rgba(28,36,48,0.08)] bg-white/92 px-4 py-4">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">What would we expect?</p>
                    <ul className="mt-2 space-y-1.5">
                      {expectedObservations.map((signal) => (
                        <li className="text-sm leading-6 text-slate-700" key={signal}>
                          • {signal}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <EvidenceChartCard chart={primaryChart} fallbackLinks={sources} />
              </div>

              <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.72fr)]">
                <div className={cn("rounded-[1.2rem] border px-4 py-4", accent.panel, accent.line)}>
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Why it matters</p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">
                    When Congress stalls, the center of gravity often shifts toward presidents, agencies, and courts.
                    That is exactly the kind of substitution effect this lesson is trying to make visible.
                  </p>
                </div>
                <details className="group rounded-[1.2rem] border border-[rgba(28,36,48,0.08)] bg-white/92">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-4 [&::-webkit-details-marker]:hidden">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Source trail & evidence notes</p>
                      <p className="mt-1 text-sm leading-6 text-slate-600">Keep the current charts, links, and supporting notes without crowding the main page.</p>
                    </div>
                    <span className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400 transition group-open:rotate-180">˅</span>
                  </summary>
                  <div className="space-y-3 border-t border-[rgba(28,36,48,0.06)] px-4 py-4">
                    {secondaryChart ? (
                      <button
                        className="flex w-full items-start justify-between rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.66)] px-4 py-3 text-left transition hover:border-[rgba(28,36,48,0.16)]"
                        onClick={() =>
                          setPanel({
                            eyebrow: "Evidence note",
                            title: secondaryChart.title,
                            content: (
                              <div className="space-y-4">
                                <p>{secondaryChart.note ?? "This second chart remains part of the lesson's source trail."}</p>
                                <a
                                  className="inline-flex items-center gap-2 rounded-full border border-[rgba(28,36,48,0.12)] bg-white px-4 py-2 text-sm font-semibold text-slate-700"
                                  href={secondaryChart.url}
                                  rel="noreferrer"
                                  target="_blank"
                                >
                                  Open original chart
                                  <ExternalLink className="h-4 w-4" />
                                </a>
                              </div>
                            ),
                          })
                        }
                        type="button"
                      >
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{secondaryChart.title}</p>
                          <p className="mt-1 text-sm leading-6 text-slate-600">{secondaryChart.note ?? "Open the current external chart link and note."}</p>
                        </div>
                        <ExternalLink className="mt-0.5 h-4 w-4 flex-none text-slate-400" />
                      </button>
                    ) : null}
                    {sources.length ? <div className="grid gap-3">{sources.map((link) => renderSourceLink(link))}</div> : null}
                  </div>
                </details>
              </div>
            </div>
          </section>
        </div>

        {/* ── Row 3: Where decisions get stuck (full-width 4-col) ── */}
        <section className="space-y-4" id="where-decisions-get-stuck">
          <LessonSectionHeader
            accent={module.accent}
            compact
            id="where-decisions-get-stuck-heading"
            index={5}
            subtitle="These are the visible chokepoints that make the system feel slow even when attention is high."
            title="Where decisions get stuck"
          />
          <div className="grid gap-4 xl:grid-cols-4">
            {bottleneckCards.map((card) => {
              const Icon = card.icon;

              return (
                <button
                  className="flex min-h-[9rem] flex-col rounded-[1.25rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-4 text-left shadow-[0_8px_20px_rgba(28,36,48,0.04)] transition hover:-translate-y-[1px] hover:border-[rgba(28,36,48,0.18)]"
                  key={card.title}
                  onClick={() =>
                    setPanel({
                      eyebrow: "Bottleneck",
                      title: card.title,
                      content: (
                        <div className="space-y-4">
                          {card.detail.summary ? <p className="text-base font-medium leading-7 text-slate-900">{card.detail.summary}</p> : null}
                          {card.detail.paragraphs?.map((paragraph) => (
                            <p key={paragraph}>{paragraph}</p>
                          ))}
                          {card.detail.bullets?.length ? (
                            <ul className="space-y-2">
                              {card.detail.bullets.map((bullet) => (
                                <li className="flex gap-2" key={bullet}>
                                  <span className={cn("mt-2 h-1.5 w-1.5 flex-none rounded-full", accent.step)} />
                                  <span>{bullet}</span>
                                </li>
                              ))}
                            </ul>
                          ) : null}
                        </div>
                      ),
                    })
                  }
                  type="button"
                >
                  <div className="flex items-center gap-3">
                    <span className={cn("inline-flex h-9 w-9 items-center justify-center rounded-[0.8rem] border", accent.icon)}>
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <h3 className="text-sm font-semibold leading-snug text-slate-900">{card.title}</h3>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{card.summary}</p>
                  <span className="mt-auto pt-3 text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Open details</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ── Row 4: Interactive + Counterarguments ── */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <LessonInteractive compact indexOverride={6} module={module} />

          <section className="space-y-4" id="counterarguments">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="counterarguments-heading"
              index={7}
              subtitle="Keep the strongest objections visible instead of hiding them beneath the lesson."
              title="Counterarguments"
            />
            <div className="overflow-hidden rounded-[1.6rem] border border-[rgba(28,36,48,0.08)] bg-white/84 shadow-[0_16px_30px_rgba(28,36,48,0.04)]">
              {module.counterArguments.map((argument, index) => (
                <details className="group border-b border-[rgba(28,36,48,0.06)] last:border-b-0" key={argument.title}>
                  <summary className="flex cursor-pointer list-none items-start justify-between gap-3 px-4 py-4 [&::-webkit-details-marker]:hidden">
                    <div className="flex items-start gap-3">
                      <span className={cn("mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold", accent.step)}>
                        {index + 1}
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{argument.title}</p>
                        <p className="mt-1 text-sm leading-6 text-slate-600">{argument.point}</p>
                      </div>
                    </div>
                    <span className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400 transition group-open:rotate-180">˅</span>
                  </summary>
                  <div className="space-y-3 border-t border-[rgba(28,36,48,0.06)] px-4 py-4">
                    <div className="rounded-[1rem] bg-[rgba(241,245,249,0.78)] px-4 py-3">
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Response</p>
                      <p className="mt-2 text-sm leading-6 text-slate-700">{argument.response}</p>
                    </div>
                    <div className="rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-3">
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">What to test against the lesson</p>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        Revisit the process row, the evidence pattern, and the real-world examples to see whether this objection breaks the mechanism or instead names a tradeoff inside it.
                      </p>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </section>
        </div>

        {/* ── Row 5: Real world examples — horizontal scrollable timeline ── */}
        <section className="space-y-4" id="real-world-examples">
          <LessonSectionHeader
            accent={module.accent}
            compact
            id="real-world-examples-heading"
            index={8}
            subtitle="Visible moments where the same institutional logic shows itself in practice — click any card for the full story."
            title="Real world examples"
          />
          <div className="overflow-hidden rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_18px_34px_rgba(28,36,48,0.04)]">
            <div className="relative overflow-x-auto pb-2">
              <div className="relative pt-6" style={{ minWidth: `${Math.max(module.realWorldExamples.length * 13.5, 40)}rem` }}>
                <div className="absolute left-4 right-4 top-[1.35rem] h-px bg-[rgba(28,36,48,0.12)]" />
                <div
                  className="grid items-stretch gap-3"
                  style={{ gridTemplateColumns: `repeat(${module.realWorldExamples.length}, minmax(12rem, 1fr))` }}
                >
                  {module.realWorldExamples.map((example, index) => {
                    const palettes = [
                      { dot: "bg-blue-500 shadow-[0_0_0_6px_rgba(59,130,246,0.12)]", date: "text-blue-600", frame: "border-blue-100 bg-blue-50/30" },
                      { dot: "bg-emerald-500 shadow-[0_0_0_6px_rgba(76,175,80,0.12)]", date: "text-emerald-600", frame: "border-emerald-100 bg-emerald-50/30" },
                      { dot: "bg-amber-500 shadow-[0_0_0_6px_rgba(212,168,79,0.12)]", date: "text-amber-600", frame: "border-amber-100 bg-amber-50/30" },
                      { dot: "bg-violet-500 shadow-[0_0_0_6px_rgba(139,92,246,0.12)]", date: "text-violet-600", frame: "border-violet-100 bg-violet-50/30" },
                      { dot: "bg-cyan-500 shadow-[0_0_0_6px_rgba(6,182,212,0.12)]", date: "text-cyan-600", frame: "border-cyan-100 bg-cyan-50/30" },
                      { dot: "bg-orange-500 shadow-[0_0_0_6px_rgba(249,115,22,0.12)]", date: "text-orange-600", frame: "border-orange-100 bg-orange-50/30" },
                    ];
                    const palette = palettes[index % palettes.length]!;
                    const years = ["1964", "2010", "2022", "2024"];
                    const label = years[index] ?? `Case ${index + 1}`;
                    return (
                      <article className="relative flex h-full pt-1" key={example.title}>
                        <button
                          className="flex h-full w-full flex-col items-start text-left"
                          onClick={() =>
                            setPanel({
                              eyebrow: label,
                              title: example.title,
                              content: (
                                <div className="space-y-4">
                                  <div>
                                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">What happened</p>
                                    <p className="mt-2">{example.outcome}</p>
                                  </div>
                                  <div>
                                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">What it teaches</p>
                                    <p className="mt-2">{example.insight}</p>
                                  </div>
                                </div>
                              ),
                            })
                          }
                          type="button"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={cn("h-3 w-3 flex-none rounded-full border-[3px] border-white", palette.dot)} />
                            <p className={cn("text-[1rem] font-semibold leading-none", palette.date)}>{label}</p>
                          </div>
                          <div className={cn("mt-3 flex min-h-[13rem] h-full w-full flex-col rounded-[1.35rem] border px-3.5 py-3.5 shadow-[0_12px_24px_rgba(28,36,48,0.04)] transition hover:shadow-[0_16px_30px_rgba(28,36,48,0.08)]", palette.frame)}>
                            <h3 className="text-[0.95rem] font-semibold leading-tight text-slate-900">{example.title}</h3>
                            <p className="mt-2 text-[0.78rem] leading-5 text-slate-600">{extractFirstSentence(example.outcome)}</p>
                            <div className="mt-auto rounded-[0.95rem] border border-white/70 bg-white/72 px-3 py-2.5">
                              <p className="text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-slate-400">What it teaches</p>
                              <p className="mt-1 text-[0.72rem] leading-5 text-slate-600">{extractFirstSentence(example.insight)}</p>
                            </div>
                          </div>
                        </button>
                      </article>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── System dynamics ── */}
        <section className="space-y-4" id="system-dynamics">
          <LessonSectionHeader
            accent={module.accent}
            compact
            id="system-dynamics-heading"
            index={9}
            subtitle="Feedback loops that reinforce or check the U.S. system's core tendencies."
            title="System dynamics"
          />
          <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_18px_34px_rgba(28,36,48,0.04)] sm:px-6">
            <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
              <div>
                <CausalLoopDiagram
                  accent={module.accent}
                  compact
                  description={module.causalLoop.description}
                  edges={module.causalLoop.edges}
                  loops={module.causalLoop.loops}
                  nodes={module.causalLoop.nodes}
                  title={module.causalLoop.title}
                />
              </div>
              <div className="space-y-3">
                {module.causalLoop.description ? (
                  <div className={cn("rounded-[1.2rem] border px-4 py-4", accent.panel, accent.line)}>
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">
                      How to read this
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-700">{module.causalLoop.description}</p>
                  </div>
                ) : null}
                {loops.length > 0 ? (
                  <div className="space-y-2">
                    <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">
                      Feedback loops
                    </p>
                    {loops.map((loop) => (
                      <div
                        className={cn(
                          "flex items-start gap-2.5 rounded-[1rem] border px-3 py-3",
                          loop.polarity === "reinforcing"
                            ? "border-emerald-200/60 bg-emerald-50/50"
                            : "border-amber-200/60 bg-amber-50/50",
                        )}
                        key={loop.label}
                      >
                        <span
                          className={cn(
                            "mt-0.5 inline-flex h-5 w-5 flex-none items-center justify-center rounded-full text-[0.62rem] font-bold",
                            loop.polarity === "reinforcing"
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-amber-100 text-amber-700",
                          )}
                        >
                          {loop.polarity === "reinforcing" ? "+" : "−"}
                        </span>
                        <div>
                          <p className="text-xs font-semibold text-slate-900">{loop.label}</p>
                          {loop.description ? (
                            <p className="mt-0.5 text-xs leading-5 text-slate-500">{loop.description}</p>
                          ) : null}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
                <div className="rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-white/90 px-4 py-3">
                  <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Legend</p>
                  <div className="mt-2 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-100 text-[0.55rem] font-bold text-emerald-700">+</span>
                      Reinforcing loop (amplifies change)
                    </div>
                    <div className="flex items-center gap-2 text-xs text-slate-600">
                      <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-amber-100 text-[0.55rem] font-bold text-amber-700">-</span>
                      Balancing loop (dampens change)
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="rounded-[1.75rem] border border-[rgba(28,36,48,0.08)] bg-white px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.045)]" id="next-actions">
          <div className="flex items-start justify-between gap-4">
            <LessonSectionHeader
              accent={module.accent}
              compact
              id="next-actions-heading"
              index={10}
              subtitle="Choose the next move: discuss, test, reform, or go deeper."
              title="Choose your next step"
            />
            {quizQuestionCount ? (
              <Link
                className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-semibold text-white"
                href={quizHref}
              >
                Quiz
                <ClipboardCheck className="h-4 w-4" />
              </Link>
            ) : null}
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[
              {
                cta: "Go to discussions →",
                description: "Join a conversation about when checks and balances stop protecting liberty and start protecting deadlock.",
                href: discussionHref,
                icon: MessageSquare,
                iconTone: "border-blue-100 bg-blue-50 text-blue-600",
                label: "Discuss this idea",
              },
              {
                cta: `${hasSimulator ? "Open simulator →" : "Explore a related lab →"}`,
                description: "Test how committees, Senate rules, vetoes, agencies, and courts change the odds a policy survives.",
                href: hasSimulator ? simulatorHref : "/simulator",
                icon: Sparkles,
                iconTone: "border-emerald-100 bg-emerald-50 text-emerald-600",
                label: "Run a simulation",
              },
              {
                cta: "Open governance lab →",
                description: "See proposed changes that try to reduce blockage without erasing democratic safeguards.",
                href: module.proposals?.length ? "#what-could-change" : "/governance",
                icon: Landmark,
                iconTone: "border-slate-100 bg-slate-50 text-slate-600",
                label: "Explore reforms",
              },
              {
                cta: "Go to study library →",
                description: "Go deeper into the books, papers, and public knowledge tools behind this lesson.",
                href: "/study",
                icon: BookOpenText,
                iconTone: "border-amber-100 bg-amber-50 text-amber-600",
                label: "Study more",
              },
            ].map((action) => {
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
                      <h3 className="text-[1.04rem] font-semibold text-slate-900">{action.label}</h3>
                      <p className="mt-1 text-sm leading-6 text-slate-600">{action.description}</p>
                    </div>
                  </div>
                  <p className="mt-auto pt-3 text-sm font-semibold text-primary">{action.cta}</p>
                </Link>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between rounded-[1rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.72)] px-4 py-3">
            <p className="text-sm text-slate-600">
              {nextModule ? `Continue with ${nextModule.title}.` : "Open the broader track and keep exploring from here."}
            </p>
            <Link className="inline-flex items-center gap-2 text-sm font-semibold text-primary" href={continueHref}>
              {nextModule ? "Continue the track" : "Open track explorer"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </section>

        <SharedLearnersPanel contextSlug={module.slug} contextTitle={module.title} contextType="module" />
        {module.proposals?.length ? (
          <section className="space-y-4" id="what-could-change">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <LessonSectionHeader
                accent={module.accent}
                compact
                id="what-could-change-heading"
                index={11}
                subtitle="Preserve the reform logic, but make the proposals easier to compare and take seriously."
                title="What could change this?"
              />
              <Link
                className="inline-flex items-center gap-2 rounded-full border border-[rgba(28,36,48,0.12)] bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-[0_8px_18px_rgba(28,36,48,0.05)]"
                href={`/governance/submit?module=${module.slug}`}
              >
                Add your proposal
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="grid gap-4 xl:grid-cols-2">
              {module.proposals.map((proposal) => (
                <article
                  className="overflow-hidden rounded-[1.65rem] border border-[rgba(28,36,48,0.08)] bg-white shadow-[0_18px_34px_rgba(28,36,48,0.05)]"
                  key={proposal.title}
                >
                  <div className="flex flex-wrap items-center gap-2 border-b border-[rgba(28,36,48,0.06)] px-5 py-4">
                    <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-amber-700">
                      {proposal.feasibility.replace("_", " ")}
                    </span>
                    <span className="inline-flex rounded-full border border-[rgba(28,36,48,0.10)] bg-[rgba(241,245,249,0.72)] px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {proposal.actor.replace("_", " ")}
                    </span>
                    <span className="inline-flex rounded-full border border-[rgba(28,36,48,0.10)] bg-[rgba(241,245,249,0.72)] px-2.5 py-1 text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-slate-500">
                      {proposal.domain}
                    </span>
                  </div>
                  <div className="grid gap-4 px-5 py-5 xl:grid-cols-[minmax(0,1fr)_14rem]">
                    <div>
                      <h3 className="text-[1.1rem] font-semibold leading-snug text-slate-900">{proposal.title}</h3>
                      <p className="mt-3 text-sm leading-7 text-slate-600">{proposal.summary}</p>
                    </div>
                    <div className={cn("rounded-[1.2rem] border px-4 py-4", accent.panel, accent.line)}>
                      <p className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Why it matters here</p>
                      <p className="mt-2 text-sm leading-6 text-slate-700">
                        {proposal.title.toLowerCase().includes("filibuster")
                          ? "This targets the most famous procedural choke point in the lesson."
                          : "This targets a structural filter that shapes who counts politically before Congress even votes."}
                      </p>
                    </div>
                  </div>
                  {proposal.precedents?.length ? (
                    <div className="grid gap-3 border-t border-[rgba(28,36,48,0.06)] px-5 py-4 xl:grid-cols-2">
                      {proposal.precedents.map((precedent) => (
                        <div className="rounded-[1.1rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.68)] px-4 py-3" key={`${precedent.place}-${precedent.year}`}>
                          <p className="text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Where it has worked</p>
                          <p className="mt-2 text-sm font-semibold text-slate-900">
                            {precedent.place}
                            <span className="ml-2 text-slate-400">{precedent.year}</span>
                          </p>
                          <p className="mt-1.5 text-sm leading-6 text-slate-600">{precedent.outcome}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </article>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <DetailDrawer accentClass={accent.badge.split(" ").at(-1) ?? "text-slate-500"} onClose={() => setPanel(null)} panel={panel} />
    </>
  );
}
