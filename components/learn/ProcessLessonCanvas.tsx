"use client";

import Image from "next/image";
import Link from "next/link";
import { Fragment, useMemo, useState, type ReactNode } from "react";
import {
  ArrowRight,
  BadgeDollarSign,
  BookOpenText,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Gavel,
  GitBranch,
  Home,
  Landmark,
  Layers3,
  MessageSquare,
  Network,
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
import { LessonInteractive } from "@/components/learn/LessonInteractive";
import { LessonSectionHeader } from "@/components/learn/LessonSectionHeader";
import { SharedLearnersPanel } from "@/components/social/SharedLearnersPanel";
import { extractFirstSentence, lessonAccentClasses } from "@/components/learn/lesson-theme";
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

// ── Types ─────────────────────────────────────────────────────────────────────

type PanelState = { content: ReactNode; eyebrow?: string; title: string } | null;

type ArticleSection = { blocks: LearningArticleBlock[]; heading?: string };

type ProcessStep = {
  bottleneck?: string;
  detail: { bullets?: string[]; links?: Array<{ href: string; label: string }>; paragraphs?: string[]; summary?: string };
  icon: React.ElementType;
  summary: string;
  title: string;
};

type CompactCard = {
  detail: { bullets?: string[]; paragraphs?: string[]; summary?: string };
  icon: React.ElementType;
  summary: string;
  title: string;
};

// ── Article parsing helpers ────────────────────────────────────────────────────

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
    if (!skippedCards && block.type === "cards") { skippedCards = true; continue; }
    if (block.type === "heading" && block.level === 2) {
      if (current.heading || current.blocks.length) sections.push(current);
      current = { blocks: [], heading: block.text };
      continue;
    }
    if (block.type === "sources") continue;
    current.blocks.push(block);
  }
  if (current.heading || current.blocks.length) sections.push(current);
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

// ── Shared UI helpers ─────────────────────────────────────────────────────────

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

function EvidenceChartCard({ chart, fallbackLinks }: { chart?: LearningArticleChart; fallbackLinks: LearningArticleSource[] }) {
  if (!chart) {
    return (
      <div className="rounded-[1.5rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.72)] px-5 py-5">
        <p className="text-sm leading-7 text-slate-600">No dedicated chart yet — evidence trail is linked to current sources.</p>
        {fallbackLinks.length ? <div className="mt-4 grid gap-3">{fallbackLinks.slice(0, 3).map((l) => renderSourceLink(l))}</div> : null}
      </div>
    );
  }
  if (isKnownBrokenLearningChartUrl(chart.url)) {
    return (
      <div className="rounded-[1.5rem] border border-[rgba(28,36,48,0.08)] bg-[rgba(241,245,249,0.72)] px-5 py-5">
        <p className="text-sm font-semibold text-slate-900">This chart link has gone stale</p>
        <p className="mt-2 text-sm leading-7 text-slate-600">The source links below are still current.</p>
        <div className="mt-4">
          <a className="inline-flex items-center gap-2 rounded-full border border-[rgba(28,36,48,0.12)] bg-white px-4 py-2 text-sm font-semibold text-slate-700" href={chart.url} rel="noreferrer" target="_blank">
            Open original <ExternalLink className="h-4 w-4" />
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
      <iframe allow="web-share; clipboard-write" className="w-full" loading="eager" referrerPolicy="strict-origin-when-cross-origin" src={chart.url} style={{ border: 0, height: Math.max(360, chart.height - 120) }} title={chart.title} />
    </article>
  );
}

function DetailDrawer({ accentClass, onClose, panel }: { accentClass: string; onClose: () => void; panel: PanelState }) {
  if (!panel) return null;
  return (
    <>
      <button aria-label="Close details" className="fixed inset-0 z-40 bg-slate-950/22 backdrop-blur-[1px]" onClick={onClose} type="button" />
      <aside className="fixed inset-x-4 bottom-4 z-50 max-h-[78vh] overflow-hidden rounded-[1.8rem] border border-[rgba(28,36,48,0.10)] bg-[rgba(248,250,252,0.98)] shadow-[0_30px_70px_rgba(15,23,42,0.18)] md:inset-x-auto md:right-6 md:top-24 md:bottom-auto md:w-[25rem]">
        <div className="flex items-start justify-between gap-4 border-b border-[rgba(28,36,48,0.06)] px-5 py-4">
          <div>
            {panel.eyebrow ? <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.2em]", accentClass)}>{panel.eyebrow}</p> : null}
            <h3 className="mt-1 text-[1.28rem] font-semibold leading-tight text-slate-900">{panel.title}</h3>
          </div>
          <button aria-label="Close details panel" className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[rgba(28,36,48,0.08)] bg-white text-slate-500 transition hover:text-slate-900" onClick={onClose} type="button">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[calc(78vh-5.5rem)] space-y-4 overflow-y-auto px-5 py-5 text-sm leading-7 text-slate-700">{panel.content}</div>
      </aside>
    </>
  );
}

function ProcessArrow() {
  return <ArrowRight className="hidden h-4 w-4 flex-none text-slate-300 xl:block" />;
}

function inlineDetailCard({ accent, children, summary, title }: { accent: string; children: ReactNode; summary: string; title: string }) {
  return (
    <details className="group rounded-[1.35rem] border border-[rgba(28,36,48,0.08)] bg-white/92">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 [&::-webkit-details-marker]:hidden">
        <div>
          <p className="text-sm font-semibold text-slate-900">{title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">{summary}</p>
        </div>
        <span className={cn("text-[0.72rem] font-semibold uppercase tracking-[0.18em] text-slate-400 transition group-open:rotate-180", accent)}>˅</span>
      </summary>
      <div className="border-t border-[rgba(28,36,48,0.06)] px-4 py-4">{children}</div>
    </details>
  );
}

// ── US-specific data ──────────────────────────────────────────────────────────

function getUSProcessSteps(module: ResolvedLearningModule, filibusterParagraphs: string[]): ProcessStep[] {
  return [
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
        paragraphs: [module.simpleExplanation[0] ?? "", module.simpleExplanation[1] ?? ""],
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
        bullets: ["Agenda control: if a bill never gets a hearing, the system stalls before visible floor conflict begins.", "Markup matters: committee changes can transform what finally reaches the chamber."],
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
        paragraphs: filibusterParagraphs.length ? filibusterParagraphs : [
          "The filibuster is not in the Constitution, but in practice it raises the threshold for most major legislation above a simple majority.",
          "That means the Senate often functions as the chamber where broad support can still fail.",
        ],
        bullets: ["Cloture usually requires 60 votes rather than 51.", "Reconciliation is a workaround, not a general solution."],
        summary: "The Senate\'s most consequential veto point is partly constitutional and partly procedural.",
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
          "This is where the system\'s protective logic can turn into durable blockage.",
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
          module.simpleExplanation[2] ?? "",
          "A veto is not just symbolic. Congress needs two-thirds in both chambers to override it.",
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
          "When Congress stalls, the executive branch often leans harder on agencies to act within existing statutes.",
        ],
        bullets: module.systemBug.signals.slice(1, 2),
        summary: "A law\'s real-world effect depends on implementation, not just passage.",
      },
    },
    {
      bottleneck: "Post-legislative veto point",
      icon: Gavel,
      summary: "Courts can narrow, reinterpret, or strike down laws and agency actions after the formal process ends.",
      title: "Courts review",
      detail: {
        paragraphs: [
          module.simpleExplanation[3] ?? "",
          module.counterArguments[2]?.response ?? "Judicial review is structurally distinct from ordinary politics because it can reshape policy without direct electoral turnover.",
        ],
        bullets: ["Laws can be narrowed years after passage.", "Agency implementation is especially vulnerable when statutes are broad and contested."],
        summary: "The process does not end when a bill becomes law. It often moves into litigation.",
      },
    },
  ];
}

function getUSWhyItMattersCards(module: ResolvedLearningModule, filibusterParagraphs: string[]): CompactCard[] {
  return [
    {
      icon: Home,
      summary: "Routine public priorities can be delayed for years even when broad support exists.",
      title: "Gridlock & delivery",
      detail: {
        paragraphs: [module.betterMetrics[0]?.description ?? "", "Housing, healthcare, climate infrastructure, voting access, and budget basics all depend on whether the system can convert majority demand into durable law."].filter(Boolean),
        summary: "This module matters because everyday needs still have to pass through institutional choke points.",
      },
    },
    {
      icon: Landmark,
      summary: "The Senate adds a second chamber plus extra supermajority logic on top of it.",
      title: "Senate rules",
      detail: {
        paragraphs: [module.betterMetrics[1]?.description ?? "", filibusterParagraphs[0] ?? "Modern Senate procedure means many bills need more than a simple majority to move."].filter(Boolean),
        summary: "A rule not written into the Constitution still shapes what can realistically pass.",
      },
    },
    {
      icon: ShieldAlert,
      summary: "When Congress cannot legislate, presidents and agencies become more central to policymaking.",
      title: "Executive action",
      detail: {
        paragraphs: [module.betterMetrics[2]?.description ?? "", module.systemBug.signals[2] ?? ""].filter(Boolean),
        summary: "Institutional blockage does not stop policy conflict. It shifts it into different institutions.",
      },
    },
    {
      icon: WalletCards,
      summary: "Budget deadlines become leverage, turning basic governance into recurring crisis politics.",
      title: "Budget stability",
      detail: {
        paragraphs: [module.betterMetrics[3]?.description ?? "", "Continuing resolutions, shutdown threats, debt-ceiling standoffs, and last-minute omnibus bargaining reveal how hard ordinary governing has become."],
        summary: "Even funding the government becomes a test of whether the system can still coordinate itself.",
      },
    },
  ];
}

function getUSQuickMapTiles(module: ResolvedLearningModule, quickMapCards: LearningArticleCard[], filibusterParagraphs: string[], campaignFinanceParagraphs: string[]): CompactCard[] {
  return [
    {
      icon: Landmark,
      summary: quickMapCards[0]?.body ?? "Congress legislates, the president executes, and courts can still intervene later.",
      title: "Three branches",
      detail: {
        paragraphs: [module.simpleExplanation[0] ?? "", module.simpleExplanation[2] ?? "", module.simpleExplanation[3] ?? ""],
        summary: "The architecture is intentionally fragmented: three branches plus two chambers plus the states.",
      },
    },
    {
      icon: Home,
      summary: "States are not just local administrators. They are separate power centers inside the federal design.",
      title: "Federalism",
      detail: {
        paragraphs: [module.simpleExplanation[0] ?? "", "Federalism means policy can stall or diverge not only in Washington but across states with different laws, budgets, courts, and electoral rules."],
        summary: "The U.S. is one federal system made of overlapping state systems, not a single command chain.",
      },
    },
    {
      icon: Layers3,
      summary: "Committees decide what gets time, attention, amendment, and momentum.",
      title: "Committees",
      detail: {
        paragraphs: ["Most bills are shaped or stopped long before a full chamber vote. Committee chairs, hearing calendars, staff capacity, and markup decisions are structural filters that determine which ideas even get serious treatment.", "Because this power is procedural rather than theatrical, it often stays invisible to casual observers."],
        summary: "Committees are gatekeepers, not just workrooms.",
      },
    },
    {
      icon: BadgeDollarSign,
      summary: "Funding networks and organized interests influence who runs, what advances, and who gets heard.",
      title: "Money & lobbying",
      detail: {
        paragraphs: campaignFinanceParagraphs.length ? campaignFinanceParagraphs : ["Campaign finance and organized interests shape which candidates become viable and which issues gain legislative traction."],
        summary: "Electoral politics is filtered before voting day by money, access, and agenda-setting power.",
      },
    },
    {
      icon: Stamp,
      summary: quickMapCards[1]?.body ?? "A Senate rule can delay or block most major legislation unless cloture is reached.",
      title: "Filibuster",
      detail: {
        paragraphs: filibusterParagraphs.length ? filibusterParagraphs : ["Modern Senate procedure means a determined minority can block major legislation by forcing a 60-vote cloture threshold."],
        summary: "The filibuster is the informal superpower layered onto the constitutional structure.",
      },
    },
    {
      icon: Scale,
      summary: "Courts interpret statutes, review executive actions, and can narrow policy after formal passage.",
      title: "Courts",
      detail: {
        paragraphs: [module.counterArguments[2]?.response ?? "", module.realWorldExamples[2]?.outcome ?? ""].filter(Boolean),
        summary: "Judicial review is one of the reasons the process does not stop when legislation is signed.",
      },
    },
  ];
}

function getUSBottleneckCards(module: ResolvedLearningModule, filibusterParagraphs: string[]): CompactCard[] {
  return [
    {
      icon: Layers3,
      summary: "Bills can sit in committee, never get a hearing, or be rewritten before the public notices.",
      title: "Committee bottlenecks",
      detail: {
        paragraphs: ["Committee control is one of the least visible but most powerful veto points. Chairs and party leaders can slow, amend, or bury legislation before it ever reaches a decisive vote.", "Because this friction happens upstream, citizens often experience it as vague inaction rather than a visible defeat."],
        bullets: ["Hearings can be delayed.", "Markup can dramatically alter the bill.", "Floor time depends on leadership priorities."],
        summary: "Agenda control is often stronger than floor drama.",
      },
    },
    {
      icon: Stamp,
      summary: "Most major legislation needs cloture, which effectively raises the threshold from 51 votes to 60.",
      title: "Senate filibuster",
      detail: {
        paragraphs: filibusterParagraphs.length ? filibusterParagraphs : ["The filibuster lets a determined minority keep bills from moving to a final vote unless cloture is reached."],
        summary: "The Senate is where the U.S. system most visibly turns broad support into deadlock.",
      },
    },
    {
      icon: PenLine,
      summary: "The president can reject legislation even after both chambers agree on the same text.",
      title: "Presidential veto",
      detail: {
        paragraphs: ["Presidential veto power means Congress does not have the final say unless it can assemble a two-thirds override in both chambers.", "That is a deliberately high bar. It makes the presidency a genuine co-equal checkpoint rather than just an executor of legislative will."],
        summary: "One more veto player stands between majorities and durable law.",
      },
    },
    {
      icon: Gavel,
      summary: "Challenges can delay, narrow, or overturn statutes and agency actions after they formally take effect.",
      title: "Court review",
      detail: {
        paragraphs: [module.realWorldExamples[2]?.outcome ?? "", "This is why policy durability matters. A coalition can win passage and still lose the practical fight later if courts interpret the law narrowly."],
        summary: "Judicial review is not downstream trivia. It is part of the governing process itself.",
      },
    },
  ];
}

// ── EU-specific data ──────────────────────────────────────────────────────────

function getEUProcessSteps(module: ResolvedLearningModule): ProcessStep[] {
  return [
    {
      icon: Users2,
      title: "Citizen concern",
      summary: "Civil society, MEPs, member states, or think-tanks flag a problem the EU level should tackle.",
      detail: {
        summary: "EU lawmaking begins with political demand, not automatic initiation.",
        paragraphs: [
          "Pressure arrives from businesses, NGOs, MEPs, member state governments, and sometimes the European Parliament through resolutions. The Commission also monitors its own treaty obligations.",
          "A European Citizens\' Initiative can formally request a Commission proposal if 1 million signatures from at least 7 member states are gathered — though the Commission is not obligated to act.",
        ],
        bullets: module.systemBug.signals.slice(0, 1),
      },
    },
    {
      icon: ScrollText,
      title: "Commission proposes",
      bottleneck: "Sole proposer",
      summary: "Only the Commission can initiate most EU legislation — giving it extraordinary agenda-setting power.",
      detail: {
        summary: "The right of initiative is the Commission\'s most structurally powerful tool.",
        paragraphs: [
          module.simpleExplanation[0] ?? "The European Commission holds the sole right to propose EU legislation in most policy areas.",
          "Proposals include an impact assessment, stakeholder consultations, and a text drafted in all 24 official EU languages before being sent to Parliament and Council simultaneously.",
        ],
        bullets: ["DG Regio, DG ENV, DG COMP and others draft within their policy domains.", "Open consultations are legally required for major proposals."],
      },
    },
    {
      icon: Layers3,
      title: "Parliament committee",
      summary: "A rapporteur leads committee scrutiny and proposes amendments before the full chamber votes.",
      detail: {
        summary: "Much of Parliament\'s real power is exercised at committee level, not in plenary.",
        paragraphs: [
          "Each proposal is assigned to a lead committee, which appoints a rapporteur to draft the Parliament\'s position. Shadow rapporteurs from other groups negotiate in parallel.",
          "Amendments can be substantive or political. The committee vote is often where the EP\'s negotiating position is actually set.",
        ],
      },
    },
    {
      icon: Landmark,
      title: "Council working party",
      bottleneck: "Unanimity trap",
      summary: "Member state experts negotiate the Council\'s position. Some areas still require all 27 to agree.",
      detail: {
        summary: "The Council is where 27 national interests must be reconciled before a common position can form.",
        paragraphs: [
          module.simpleExplanation[1] ?? "The Council of the EU represents member-state governments. Working party officials negotiate technical details, while COREPER (ambassadors) handles politically sensitive parts.",
          "Qualified Majority Voting (QMV) applies to most areas: 55% of states representing 65% of the population. But taxation, foreign policy, and some social measures still require unanimity.",
        ],
        bullets: ["Unanimity gives every state a veto in sensitive areas.", "QMV makes blockage harder but not impossible for large coalitions."],
      },
    },
    {
      icon: Network,
      title: "Trilogue negotiation",
      bottleneck: "Informal veto point",
      summary: "Parliament, Council, and Commission meet informally to find a deal — usually before formal readings diverge.",
      detail: {
        summary: "Trilogue is where most EU legislation is actually resolved — outside the formal chambers.",
        paragraphs: [
          "Trilogue meetings are informal but decisive. Representatives of the three institutions negotiate a compromise text that can then be fast-tracked through formal readings.",
          "Because these meetings are not public, they concentrate real bargaining power in a small group of negotiators, raising transparency concerns.",
        ],
        bullets: ["Most major EU legislation is settled in trilogue, not formal plenary.", "Transparency has been a persistent criticism."],
      },
    },
    {
      icon: Vote,
      title: "Formal adoption",
      summary: "Parliament votes in plenary, then the Council formally adopts — usually rubber-stamping the trilogue deal.",
      detail: {
        summary: "Formal adoption is usually the end of real negotiation, not the start of it.",
        paragraphs: [
          "By the time a text reaches formal plenary votes, the political deal is already done. Rejection at this stage is rare but possible if a coalition forms against the agreed text.",
          "Parliament votes by simple majority in most cases. The Council then formally adopts, often by written procedure.",
        ],
      },
    },
    {
      icon: Settings2,
      title: "Transposition",
      bottleneck: "Implementation gap",
      summary: "Member states must write the directive into national law — within a deadline they often miss.",
      detail: {
        summary: "The gap between EU law on paper and national reality is often where the system\'s impact is decided.",
        paragraphs: [
          module.simpleExplanation[2] ?? "Transposition is the process by which member states convert EU directives into their own national legislation.",
          "Delays, partial implementation, and national interpretation differences mean that the same EU directive can produce meaningfully different outcomes across member states.",
        ],
        bullets: ["Infringement proceedings are slow and uncertain.", "National legal traditions shape how directives are interpreted."],
      },
    },
    {
      icon: Gavel,
      title: "ECJ review",
      summary: "The European Court of Justice can rule on how national law implements EU obligations — with binding effect.",
      detail: {
        summary: "The ECJ is the enforcement backstop that gives EU law its bite beyond member state discretion.",
        paragraphs: [
          "The ECJ interprets EU law, rules on member state compliance, and can impose financial penalties for continued infringement.",
          "Cases can be brought by the Commission, other member states, or national courts referring questions for a preliminary ruling.",
        ],
      },
    },
  ];
}

function getEUWhyItMattersCards(module: ResolvedLearningModule): CompactCard[] {
  return [
    {
      icon: Scale,
      title: "Sovereignty tension",
      summary: "EU law overrides national law in its domain, but member states still control implementation.",
      detail: {
        summary: "The EU\'s authority is real but contested — especially in areas touching national identity.",
        paragraphs: [module.betterMetrics[0]?.description ?? "", "The sovereignty question is not settled. It reappears in every major EU crisis, from eurozone governance to migration to rule-of-law disputes."],
      },
    },
    {
      icon: Users2,
      title: "Democratic legitimacy",
      summary: "Decisions are made far from most citizens — through institutions they did not directly elect.",
      detail: {
        summary: "The EU\'s democratic deficit is structural, not accidental.",
        paragraphs: [module.betterMetrics[1]?.description ?? "", "The Commission\'s monopoly on initiative and the opacity of trilogue are the two most cited sources of the legitimacy gap."],
      },
    },
    {
      icon: Layers3,
      title: "Multi-level complexity",
      summary: "Policy has to work across 27 legal systems, languages, and administrative traditions simultaneously.",
      detail: {
        summary: "Complexity is not a bug in the EU system — it is partly a design feature to accommodate diversity.",
        paragraphs: [module.betterMetrics[2]?.description ?? "", "The cost is slowness, inconsistency, and difficulty communicating decisions to citizens."],
      },
    },
    {
      icon: ShieldAlert,
      title: "Implementation variation",
      summary: "The same directive can produce meaningfully different outcomes in different member states.",
      detail: {
        summary: "What the EU decides and what actually happens in member states are not always the same thing.",
        paragraphs: [module.betterMetrics[3]?.description ?? "", "Transposition lags, national court interpretations, and enforcement gaps mean EU legislation\'s real impact is uneven across the bloc."],
      },
    },
  ];
}

function getEUQuickMapTiles(module: ResolvedLearningModule): CompactCard[] {
  return [
    {
      icon: ScrollText,
      title: "Commission",
      summary: "The sole initiator of EU legislation and guardian of the treaties.",
      detail: {
        summary: "The Commission\'s agenda-setting monopoly makes it the EU\'s most structurally powerful institution.",
        paragraphs: [module.simpleExplanation[0] ?? "", "The Commission is also responsible for overseeing how member states implement EU law."],
      },
    },
    {
      icon: Users2,
      title: "Parliament",
      summary: "Directly elected, but cannot initiate legislation — it reacts, amends, and negotiates.",
      detail: {
        summary: "The Parliament\'s power has grown through successive treaties, but it remains a reactive institution.",
        paragraphs: [module.simpleExplanation[1] ?? "", "Parliament can reject legislation, but rejections are rare and costly."],
      },
    },
    {
      icon: Landmark,
      title: "Council",
      summary: "National government ministers represent member states and co-decide most EU legislation.",
      detail: {
        summary: "The Council is where national interests are formally negotiated and where QMV or unanimity applies.",
        paragraphs: ["COREPER (ambassadors) does most of the technical work. Ministers attend for politically sensitive items.", "The Council\'s internal negotiations are rarely public, which adds to EU opacity."],
      },
    },
    {
      icon: Network,
      title: "Trilogue",
      summary: "Informal three-way negotiations where legislation is actually resolved.",
      detail: {
        summary: "Trilogue is the EU\'s de facto legislative centre of gravity.",
        paragraphs: ["Representatives from Parliament, Council, and Commission meet without formal procedure to agree on final text.", "The informal setting accelerates decision-making but reduces transparency and democratic oversight."],
      },
    },
    {
      icon: GitBranch,
      title: "European Council",
      summary: "Heads of government set political direction but do not legislate directly.",
      detail: {
        summary: "The European Council defines EU priorities — the Commission then translates them into proposals.",
        paragraphs: ["Major strategic decisions — treaty changes, top appointments, crisis responses — go through the European Council.", "It operates by consensus, giving large and small states formal equality in blocking outcomes."],
      },
    },
    {
      icon: Gavel,
      title: "ECJ",
      summary: "The Court of Justice interprets EU law and enforces it against member states.",
      detail: {
        summary: "The ECJ gives EU law its enforceability — without it, the single market and fundamental rights framework would be voluntary.",
        paragraphs: ["ECJ rulings have direct effect in member states and take precedence over national law in areas of EU competence.", "Infringement proceedings and financial penalties give the Court real leverage over non-compliant states."],
      },
    },
  ];
}

function getEUBottleneckCards(module: ResolvedLearningModule): CompactCard[] {
  return [
    {
      icon: ScrollText,
      title: "Commission monopoly",
      summary: "No institution can force a proposal if the Commission declines to act.",
      detail: {
        summary: "The Commission\'s gate-keeping role can block issues from entering the legislative process entirely.",
        paragraphs: ["Parliament and Council can request proposals, but the Commission is not legally obligated to table them.", module.systemBug.signals[0] ?? ""],
      },
    },
    {
      icon: Landmark,
      title: "Council unanimity",
      summary: "In sensitive areas, every member state has a veto — making agreement extremely difficult.",
      detail: {
        summary: "Unanimity requirements give small or dissenting states disproportionate blocking power.",
        paragraphs: ["Taxation, foreign policy, constitutional matters, and some social policy still require all 27 to agree.", module.systemBug.signals[1] ?? ""],
        bullets: ["One state can block an entire policy area indefinitely.", "Compromise often requires extensive side-payments or deferred issues."],
      },
    },
    {
      icon: Network,
      title: "Trilogue opacity",
      summary: "Key decisions are made in informal meetings with no public record and minimal parliamentary oversight.",
      detail: {
        summary: "Trilogue speed comes at the cost of democratic accountability.",
        paragraphs: ["The negotiators who attend trilogue are not always empowered to make final commitments on behalf of their institutions.", module.systemBug.signals[2] ?? ""],
      },
    },
    {
      icon: ShieldAlert,
      title: "Transposition delay",
      summary: "Member states routinely miss implementation deadlines, creating legal uncertainty.",
      detail: {
        summary: "The gap between EU law and national reality can stretch for years.",
        paragraphs: ["Infringement proceedings are slow and rarely produce rapid compliance.", "Different transposition speeds create an unlevel playing field inside the single market."],
      },
    },
  ];
}
// ── Main component ────────────────────────────────────────────────────────────

export function ProcessLessonCanvas({
  article,
  currentTrack,
  heroImageSrc: _heroImageSrc,
  module,
  nextModule,
  quizQuestionCount,
  supportImageSrc,
}: {
  article?: LearningArticleDocument | null;
  currentTrack?: LearningTrack | null;
  heroImageSrc?: string | null;
  module: ResolvedLearningModule;
  nextModule?: LearningModule | null;
  quizQuestionCount?: number;
  supportImageSrc?: string | null;
}) {
  const isUS = module.slug === "how-the-us-government-makes-decisions";
  const accent = lessonAccentClasses[module.accent];
  const [panel, setPanel] = useState<PanelState>(null);

  const loops = (module.causalLoop.loops ?? []).filter(
    (l): l is CausalLoop => typeof l === "object" && l !== null && "label" in l,
  );

  // Article parsing (feeds US-specific data; harmlessly empty for EU)
  const articleSections = useMemo(() => getArticleSections(article), [article]);
  const bigPictureParagraphs = useMemo(() => getParagraphs(articleSections[0]?.blocks ?? []), [articleSections]);
  const bigPictureCallouts = useMemo(() => getCallouts(articleSections[0]?.blocks ?? []), [articleSections]);
  const filibusterParagraphs = useMemo(() => getParagraphs(articleSections[1]?.blocks ?? []), [articleSections]);
  const campaignFinanceParagraphs = useMemo(() => getParagraphs(articleSections[2]?.blocks ?? []), [articleSections]);
  const chartBlock = useMemo(() => getChartBlock(article), [article]);
  const sourceBlock = useMemo(() => getSourceBlock(article), [article]);
  const quickMapCards = useMemo(() => getQuickMapCards(article), [article]);

  const primaryChart = chartBlock?.items?.[0];
  const sources = sourceBlock?.items ?? [];

  // Slug-conditional data
  const processSteps = isUS
    ? getUSProcessSteps(module, filibusterParagraphs)
    : getEUProcessSteps(module);
  const whyItMattersCards = isUS
    ? getUSWhyItMattersCards(module, filibusterParagraphs)
    : getEUWhyItMattersCards(module);
  const quickMapTiles = isUS
    ? getUSQuickMapTiles(module, quickMapCards, filibusterParagraphs, campaignFinanceParagraphs)
    : getEUQuickMapTiles(module);
  const bottleneckCards = isUS
    ? getUSBottleneckCards(module, filibusterParagraphs)
    : getEUBottleneckCards(module);

  // Routing
  const discussionHref = withQuery("/discussions", { module: module.slug, prompt: module.discussionPrompt });
  const hasSimulator = hasLessonSimulator(module);
  const simulatorHref = getLessonSimulationHref(module, currentTrack);
  const quizHref = `/quiz/${module.slug}`;
  const continueHref = nextModule ? `/learn/${nextModule.slug}` : "/learn?view=tracks";

  // Real world examples palette
  const usYears = ["1964", "2010", "2022", "2024"];
  const examplePalette = [
    { dot: "bg-blue-500", date: "text-blue-600", frame: "border-blue-100 bg-blue-50/30" },
    { dot: "bg-emerald-500", date: "text-emerald-600", frame: "border-emerald-100 bg-emerald-50/30" },
    { dot: "bg-amber-500", date: "text-amber-600", frame: "border-amber-100 bg-amber-50/30" },
    { dot: "bg-violet-500", date: "text-violet-600", frame: "border-violet-100 bg-violet-50/30" },
    { dot: "bg-cyan-500", date: "text-cyan-600", frame: "border-cyan-100 bg-cyan-50/30" },
    { dot: "bg-orange-500", date: "text-orange-600", frame: "border-orange-100 bg-orange-50/30" },
  ];
  const n = module.realWorldExamples.length;

  return (
    <>
      <div className="space-y-6 xl:space-y-7">

        {/* Row 1: Core process + Quick map */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.7fr)_minmax(17rem,0.95fr)]">

          <section className="space-y-4" id="core-process-overview">
            <LessonSectionHeader accent={module.accent} id="core-process-overview" index={0} title="Core process overview" />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="flex flex-wrap items-start gap-2 xl:flex-nowrap">
                {processSteps.map((step, i) => (
                  <Fragment key={"step-" + i}>
                    <button
                      className="flex min-w-[7rem] max-w-[9rem] flex-1 flex-col items-start gap-2 rounded-[1.2rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-3 py-3 text-left transition hover:border-[rgba(28,36,48,0.16)] hover:bg-white"
                      onClick={() =>
                        setPanel({
                          content: (
                            <div className="space-y-4">
                              {step.detail.paragraphs?.map((p, j) => <p key={j}>{p}</p>)}
                              {step.detail.bullets?.length ? (
                                <ul className="space-y-2">
                                  {step.detail.bullets.map((b, j) => (
                                    <li className="flex items-start gap-2" key={j}>
                                      <span className={cn("mt-1 h-1.5 w-1.5 flex-none rounded-full", accent.step)} />
                                      <span>{b}</span>
                                    </li>
                                  ))}
                                </ul>
                              ) : null}
                              {step.detail.summary ? (
                                <p className="rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.88)] px-3 py-3 text-sm font-medium text-slate-700">
                                  {step.detail.summary}
                                </p>
                              ) : null}
                            </div>
                          ),
                          eyebrow: step.bottleneck ?? "Process step",
                          title: step.title,
                        })
                      }
                      type="button"
                    >
                      <step.icon className={cn("h-4 w-4 flex-none", accent.icon)} />
                      <p className="text-[0.82rem] font-semibold leading-tight text-slate-900">{step.title}</p>
                      {step.bottleneck ? (
                        <span className="inline-flex items-center rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em] text-red-600">
                          {step.bottleneck}
                        </span>
                      ) : null}
                    </button>
                    {i < processSteps.length - 1 ? <ProcessArrow /> : null}
                  </Fragment>
                ))}
              </div>
              {bigPictureParagraphs.length > 0 || supportImageSrc ? (
                <div className="mt-4">
                  {inlineDetailCard({
                    accent: accent.icon,
                    summary: bigPictureParagraphs[0] ? extractFirstSentence(bigPictureParagraphs[0]) : "How this process works in practice.",
                    title: "Big picture",
                    children: (
                      <div className="space-y-4">
                        {supportImageSrc ? (
                          <div className="overflow-hidden rounded-[1.1rem]">
                            <Image
                              alt={module.title + " overview"}
                              className="h-auto w-full object-cover"
                              height={340}
                              src={supportImageSrc}
                              width={680}
                            />
                          </div>
                        ) : null}
                        {bigPictureParagraphs.map((p, i) => (
                          <p className="text-sm leading-7 text-slate-700" key={i}>{p}</p>
                        ))}
                        {bigPictureCallouts.map((c, i) => (
                          <blockquote
                            className="rounded-[1rem] border-l-4 border-[rgba(28,36,48,0.15)] bg-[rgba(248,250,252,0.88)] px-4 py-3 text-sm font-medium italic text-slate-700"
                            key={i}
                          >
                            {c}
                          </blockquote>
                        ))}
                      </div>
                    ),
                  })}
                </div>
              ) : null}
            </div>
          </section>

          <section className="space-y-4" id="quick-map">
            <LessonSectionHeader accent={module.accent} id="quick-map" index={2} title="Quick map" />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-1">
                {quickMapTiles.map((tile, i) => (
                  <button
                    className="flex items-start gap-3 rounded-[1.15rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-3.5 py-3.5 text-left transition hover:border-[rgba(28,36,48,0.16)] hover:bg-white"
                    key={"tile-" + i}
                    onClick={() =>
                      setPanel({
                        content: (
                          <div className="space-y-4">
                            {tile.detail.paragraphs?.map((p, j) => <p key={j}>{p}</p>)}
                            {tile.detail.summary ? (
                              <p className="rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.88)] px-3 py-3 text-sm font-medium text-slate-700">
                                {tile.detail.summary}
                              </p>
                            ) : null}
                          </div>
                        ),
                        title: tile.title,
                      })
                    }
                    type="button"
                  >
                    <tile.icon className={cn("mt-0.5 h-4 w-4 flex-none", accent.icon)} />
                    <div>
                      <p className="text-[0.88rem] font-semibold leading-tight text-slate-900">{tile.title}</p>
                      <p className="mt-1 text-[0.78rem] leading-5 text-slate-600">{tile.summary}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Row 2: Why this matters + Evidence */}
        <div className="grid items-start gap-6 xl:grid-cols-2">

          <section className="space-y-4" id="why-this-matters">
            <LessonSectionHeader accent={module.accent} id="why-this-matters" index={1} title="Why this matters" />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="grid gap-3 sm:grid-cols-2">
                {whyItMattersCards.map((card, i) => (
                  <button
                    className="flex flex-col items-start gap-2 rounded-[1.2rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-4 py-4 text-left transition hover:border-[rgba(28,36,48,0.16)] hover:bg-white"
                    key={"why-" + i}
                    onClick={() =>
                      setPanel({
                        content: (
                          <div className="space-y-4">
                            {card.detail.paragraphs?.map((p, j) => <p key={j}>{p}</p>)}
                            {card.detail.summary ? (
                              <p className="rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.88)] px-3 py-3 text-sm font-medium text-slate-700">
                                {card.detail.summary}
                              </p>
                            ) : null}
                          </div>
                        ),
                        title: card.title,
                      })
                    }
                    type="button"
                  >
                    <card.icon className={cn("h-5 w-5 flex-none", accent.icon)} />
                    <p className="text-[0.9rem] font-semibold leading-tight text-slate-900">{card.title}</p>
                    <p className="text-[0.8rem] leading-6 text-slate-600">{card.summary}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className="space-y-4" id="evidence">
            <LessonSectionHeader accent={module.accent} id="evidence" index={3} title="Evidence" />
            <div className="overflow-hidden rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
                <div className="space-y-4 px-5 py-5">
                  {module.betterMetrics.slice(0, 3).map((metric, i) => (
                    <div className="space-y-1" key={i}>
                      <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.18em]", accent.badge)}>
                        Key metric
                      </p>
                      <p className="text-[0.95rem] font-semibold leading-tight text-slate-900">{metric.label}</p>
                      <p className="text-[0.8rem] leading-6 text-slate-600">{metric.description}</p>
                    </div>
                  ))}
                  {sources.slice(0, 2).map((src) => renderSourceLink(src))}
                </div>
                <div className="border-t border-[rgba(28,36,48,0.06)] px-5 py-5 xl:border-l xl:border-t-0">
                  <EvidenceChartCard chart={primaryChart} fallbackLinks={sources} />
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Row 3: Where decisions get stuck (4-col) */}
        <section className="space-y-4" id="where-decisions-get-stuck">
          <LessonSectionHeader accent={module.accent} id="where-decisions-get-stuck" index={4} title="Where decisions get stuck" />
          <div className="grid gap-4 xl:grid-cols-4">
            {bottleneckCards.map((card, i) => (
              <button
                className="flex flex-col items-start gap-3 rounded-[1.4rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-4 py-4 text-left shadow-[0_10px_24px_rgba(28,36,48,0.04)] transition hover:border-[rgba(28,36,48,0.16)] hover:shadow-[0_16px_32px_rgba(28,36,48,0.07)]"
                key={"bottleneck-" + i}
                onClick={() =>
                  setPanel({
                    content: (
                      <div className="space-y-4">
                        {card.detail.paragraphs?.map((p, j) => <p key={j}>{p}</p>)}
                        {card.detail.bullets?.length ? (
                          <ul className="space-y-2">
                            {card.detail.bullets.map((b, j) => (
                              <li className="flex items-start gap-2" key={j}>
                                <span className={cn("mt-1 h-1.5 w-1.5 flex-none rounded-full", accent.step)} />
                                <span>{b}</span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                        {card.detail.summary ? (
                          <p className="rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.88)] px-3 py-3 text-sm font-medium text-slate-700">
                            {card.detail.summary}
                          </p>
                        ) : null}
                      </div>
                    ),
                    eyebrow: "Bottleneck",
                    title: card.title,
                  })
                }
                type="button"
              >
                <div className={cn("flex h-10 w-10 items-center justify-center rounded-[0.85rem] border", accent.panel)}>
                  <card.icon className={cn("h-4 w-4", accent.icon)} />
                </div>
                <div>
                  <p className="text-[0.92rem] font-semibold leading-tight text-slate-900">{card.title}</p>
                  <p className="mt-1.5 text-[0.8rem] leading-6 text-slate-600">{card.summary}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* Row 4: Interactive + Counterarguments */}
        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
          <LessonInteractive compact indexOverride={5} module={module} />

          <section className="space-y-4" id="counterarguments">
            <LessonSectionHeader accent={module.accent} id="counterarguments" index={6} title="Counterarguments" />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="space-y-3">
                {module.counterArguments.map((ca, i) => (
                  <div
                    className="rounded-[1.2rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-4 py-4"
                    key={i}
                  >
                    <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.18em]", accent.badge)}>
                      Counterargument
                    </p>
                    <p className="mt-1.5 text-[0.88rem] font-semibold leading-tight text-slate-900">{ca.title}</p>
                    <p className="mt-1 text-[0.8rem] leading-6 text-slate-600">{ca.point}</p>
                    <p className="mt-2 rounded-[0.85rem] border border-[rgba(28,36,48,0.06)] bg-white/80 px-3 py-2.5 text-[0.78rem] leading-5 text-slate-700">
                      <span className={cn("font-semibold", accent.icon)}>Response: </span>
                      {ca.response}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Row 5: Real world examples */}
        <section className="space-y-4" id="real-world-examples">
          <LessonSectionHeader accent={module.accent} id="real-world-examples" index={7} title="Real world examples" />
          <div className="overflow-hidden rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
            <div className="relative overflow-x-auto pb-2">
              <div className="relative pt-6" style={{ minWidth: Math.max(n * 13.5, 40) + "rem" }}>
                <div className="absolute left-4 right-4 top-[1.35rem] h-px bg-[rgba(28,36,48,0.12)]" />
                <div
                  className="grid items-stretch gap-3"
                  style={{ gridTemplateColumns: "repeat(" + n + ", minmax(12rem, 1fr))" }}
                >
                  {module.realWorldExamples.map((example, index) => {
                    const palette = examplePalette[index % examplePalette.length];
                    const label = isUS ? (usYears[index] ?? String(index + 1)) : "Ex. " + (index + 1);
                    return (
                      <article className="relative flex h-full pt-1" key={"example-" + index}>
                        <button
                          className="flex h-full w-full flex-col items-start text-left"
                          onClick={() =>
                            setPanel({
                              content: (
                                <div className="space-y-4">
                                  <p className="text-sm leading-7 text-slate-700">{example.outcome}</p>
                                  <div className="rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.88)] px-3 py-3">
                                    <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.16em]", accent.badge)}>
                                      What it teaches
                                    </p>
                                    <p className="mt-2 text-sm leading-7 text-slate-700">{example.insight}</p>
                                  </div>
                                </div>
                              ),
                              eyebrow: label,
                              title: example.title,
                            })
                          }
                          type="button"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className={cn("h-3 w-3 flex-none rounded-full border-[3px] border-white", palette.dot)} />
                            <p className={cn("text-[1rem] font-semibold leading-none", palette.date)}>{label}</p>
                          </div>
                          <div
                            className={cn(
                              "mt-3 flex h-full min-h-[13rem] w-full flex-col rounded-[1.35rem] border px-3.5 py-3.5 shadow-[0_12px_24px_rgba(28,36,48,0.04)]",
                              palette.frame,
                            )}
                          >
                            <h3 className="text-[1rem] font-semibold leading-tight text-slate-900">{example.title}</h3>
                            <p className="mt-2 text-[0.78rem] leading-5 text-slate-600">
                              {extractFirstSentence(example.outcome)}
                            </p>
                            <div className="mt-auto rounded-[0.95rem] border border-white/70 bg-white/72 px-3 py-2.5">
                              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                                What it teaches
                              </p>
                              <p className="mt-1 text-[11.5px] leading-5 text-slate-600">
                                {extractFirstSentence(example.insight)}
                              </p>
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

        {/* System dynamics */}
        {module.causalLoop.nodes.length > 0 ? (
          <section className="space-y-4" id="system-dynamics">
            <LessonSectionHeader accent={module.accent} id="system-dynamics" index={8} title="System dynamics" />
            <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
              <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <CausalLoopDiagram
                  accent={module.accent}
                  compact
                  description={module.causalLoop.description}
                  edges={module.causalLoop.edges}
                  loops={loops}
                  nodes={module.causalLoop.nodes}
                  title={module.causalLoop.title}
                />
                <div className="space-y-4">
                  <div className="rounded-[1.2rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-4 py-4">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-400">How to read this</p>
                    <p className="mt-2 text-[0.82rem] leading-6 text-slate-700">
                      Each node is an actor or factor. Arrows show influence direction. Reinforcing loops amplify change; balancing loops resist it.
                    </p>
                  </div>
                  {loops.length > 0 ? (
                    <div className="space-y-2">
                      <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Feedback loops</p>
                      {loops.map((loop, i) => (
                        <div
                          className="rounded-[1.1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-3.5 py-3"
                          key={i}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em]",
                                loop.polarity === "reinforcing"
                                  ? "border border-blue-200 bg-blue-50 text-blue-700"
                                  : "border border-amber-200 bg-amber-50 text-amber-700",
                              )}
                            >
                              {loop.polarity === "reinforcing" ? "+" : "−"}
                            </span>
                            <p className="text-[0.85rem] font-semibold text-slate-900">{loop.label}</p>
                          </div>
                          <p className="mt-1.5 text-[0.78rem] leading-5 text-slate-600">{loop.description}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="rounded-[1.1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-3.5 py-3">
                    <p className="text-[0.68rem] font-semibold uppercase tracking-[0.18em] text-slate-400">Legend</p>
                    <div className="mt-2 flex flex-col gap-2">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[0.65rem] font-semibold text-blue-700">+</span>
                        <p className="text-[0.78rem] text-slate-700">Reinforcing — amplifies change</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[0.65rem] font-semibold text-amber-700">−</span>
                        <p className="text-[0.78rem] text-slate-700">Balancing — resists change</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>
        ) : null}
      </div>

      {/* Choose your next step */}
      <section
        className="rounded-[1.75rem] border border-[rgba(28,36,48,0.08)] bg-white px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.045)]"
        id="next-actions"
      >
        <div className="flex items-start justify-between gap-4">
          <LessonSectionHeader accent={module.accent} id="next-actions" index={9} title="Choose your next step" />
          {quizQuestionCount ? (
            <Link
              className={cn("inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition hover:opacity-80", accent.badge)}
              href={quizHref}
            >
              Quiz <ClipboardCheck className="h-4 w-4" />
            </Link>
          ) : null}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {[
            {
              cta: "Go to discussions →",
              description: "Share your perspective and hear how others understand this topic.",
              href: discussionHref,
              icon: MessageSquare,
              iconTone: "border-blue-100 bg-blue-50 text-blue-600",
              label: "Discuss this idea",
            },
            ...(hasSimulator
              ? [
                  {
                    cta: "Open simulator →",
                    description: "Test different levers and watch the system respond.",
                    href: simulatorHref,
                    icon: Sparkles,
                    iconTone: "border-emerald-100 bg-emerald-50 text-emerald-600",
                    label: "Run a simulation",
                  },
                ]
              : []),
            {
              cta: "Open governance lab →",
              description: "Explore reform scenarios and institutional alternatives.",
              href: "#what-could-change",
              icon: Landmark,
              iconTone: "border-slate-100 bg-slate-50 text-slate-600",
              label: "Explore reforms",
            },
            {
              cta: "Go to study library →",
              description: "Go deeper with selected reading and primary sources.",
              href: "/study",
              icon: BookOpenText,
              iconTone: "border-amber-100 bg-amber-50 text-amber-600",
              label: "Study more",
            },
          ].map((action) => {
            const Icon = action.icon;
            return (
              <Link
                className="flex min-h-[11rem] flex-col rounded-[1.2rem] border border-[rgba(28,36,48,0.08)] bg-white px-4 py-4 shadow-[0_8px_18px_rgba(28,36,48,0.04)] transition hover:border-[rgba(28,36,48,0.16)] hover:shadow-[0_16px_28px_rgba(28,36,48,0.07)]"
                href={action.href}
                key={action.label}
              >
                <div className="flex items-start gap-3">
                  <div className={cn("flex h-9 w-9 flex-none items-center justify-center rounded-full border", action.iconTone)}>
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <h3 className="text-[0.92rem] font-semibold leading-tight text-slate-900">{action.label}</h3>
                    <p className="mt-1 text-[0.8rem] leading-6 text-slate-600">{action.description}</p>
                  </div>
                </div>
                <p className="mt-auto pt-3 text-sm font-semibold text-primary">{action.cta}</p>
              </Link>
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between rounded-[1rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(241,245,249,0.72)] px-4 py-3">
          <p className="text-sm text-slate-700">
            {nextModule ? "Continue with " + nextModule.title + "." : "Open the broader track to find your next lesson."}
          </p>
          <Link
            className={cn("ml-4 inline-flex flex-none items-center gap-2 text-sm font-semibold transition hover:opacity-80", accent.icon)}
            href={continueHref}
          >
            {nextModule ? "Continue the track" : "Open track explorer"} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      <SharedLearnersPanel contextSlug={module.slug} contextTitle={module.title} contextType="module" />

      {/* What could change this? */}
      {module.proposals?.length ? (
        <section className="space-y-4" id="what-could-change">
          <LessonSectionHeader accent={module.accent} id="what-could-change" index={10} title="What could change this?" />
          <div className="rounded-[1.8rem] border border-[rgba(28,36,48,0.08)] bg-white/84 px-5 py-5 shadow-[0_16px_32px_rgba(28,36,48,0.04)]">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {module.proposals.map((proposal, i) => (
                <div
                  className="rounded-[1.2rem] border border-[rgba(28,36,48,0.07)] bg-[rgba(248,250,252,0.72)] px-4 py-4"
                  key={i}
                >
                  <p className={cn("text-[0.68rem] font-semibold uppercase tracking-[0.18em]", accent.badge)}>
                    {proposal.domain}
                  </p>
                  <h4 className="mt-1.5 text-[0.92rem] font-semibold leading-tight text-slate-900">{proposal.title}</h4>
                  <p className="mt-2 text-[0.8rem] leading-6 text-slate-600">{proposal.summary}</p>
                  <span
                    className={cn(
                      "mt-3 inline-flex rounded-full border px-2.5 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.14em]",
                      proposal.feasibility === "proven"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : proposal.feasibility === "emerging"
                          ? "border-blue-200 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-slate-50 text-slate-600",
                    )}
                  >
                    {proposal.feasibility}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      <DetailDrawer accentClass={accent.icon} onClose={() => setPanel(null)} panel={panel} />
    </>
  );
}
