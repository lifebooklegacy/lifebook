import React from "react";
import { motion } from "motion/react";
import { DashboardStats, User } from "../types";
import {
  Heart,
  Image,
  Shield,
  BookOpen,
  ChevronRight,
  MessageSquare,
  Plus,
  Check,
  Sparkles,
  ArrowUpRight,
  HelpCircle,
} from "lucide-react";
import StorageBanner from "./StorageBanner";
import { MONETIZATION_ENABLED } from "../config";

interface DashboardHomeProps {
  stats: DashboardStats;
  user: User;
  onNavigate: (tab: string) => void;
  guestMode?: boolean;
  storageUsedGB?: number;
  storageLimitGB?: number;
}

const fadeUp = {
  hidden: { opacity: 0, y: 14 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      delay: i * 0.05,
      duration: 0.42,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  }),
};

function capitalizeName(name: string) {
  const first = (name || "Friend").trim().split(/\s+/)[0] || "Friend";
  return first.charAt(0).toUpperCase() + first.slice(1);
}

function pluralize(count: number, singular: string, plural = `${singular}s`) {
  return count === 1 ? singular : plural;
}

const DAILY_PROMPTS = [
  "What is a small tradition from your childhood you'd love your family to keep alive?",
  "Who taught you the most important lesson of your life, and what happened?",
  "Describe a place that still feels like home whenever you think of it.",
  "What is a favorite family meal and the story behind it?",
  "If you could relive one ordinary afternoon, which one would you choose?",
];

export default function DashboardHome({
  stats,
  user,
  onNavigate,
  guestMode,
  storageUsedGB = 1.2,
  storageLimitGB = 15,
}: DashboardHomeProps) {
  const checklist = [
    { text: "Add your first memory", completed: stats.totalMemories > 0, targetTab: "memories" },
    { text: "Add memory photos", completed: stats.photosCount >= 5, partial: stats.photosCount > 0 && stats.photosCount < 5, count: stats.photosCount, max: 5, targetTab: "memories" },
    { text: "Record a video memory", completed: stats.videosCount >= 5, partial: stats.videosCount > 0 && stats.videosCount < 5, count: stats.videosCount, max: 5, targetTab: "memories" },
    { text: "Record a voice story", completed: stats.voicesCount >= 5, partial: stats.voicesCount > 0 && stats.voicesCount < 5, count: stats.voicesCount, max: 5, targetTab: "memories" },
    { text: "Add a life timeline milestone", completed: stats.totalMemories > 0 && stats.legacyCompletion > 5, targetTab: "timeline" },
    { text: "Invite family members", completed: stats.familyMembersCount > 0, targetTab: "family" },
    { text: "Add important documents", completed: stats.documentsCount > 0, targetTab: "vault" },
    { text: "Create a biography book", completed: stats.storiesGeneratedCount > 0, targetTab: "stories" },
  ];

  // Count both fully completed and started steps as progress toward getting started.
  const completedCount = checklist.filter((c) => c.completed || c.partial).length;
  const remainingSteps = checklist.length - completedCount;
  const pct = checklist.length > 0 ? Math.round((completedCount / checklist.length) * 100) : 0;
  const ringRadius = 42;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - pct / 100);
  const firstName = capitalizeName(user.name);
  const ownerFirstName = capitalizeName((user as { ownerName?: string }).ownerName || user.name);
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const promptOfTheDay = DAILY_PROMPTS[new Date().getDate() % DAILY_PROMPTS.length];

  const statCards = [
    {
      id: "stat-memories",
      label: pluralize(stats.totalMemories, "Memory", "Memories"),
      value: stats.totalMemories,
      sub: `${stats.totalMemories === 1 ? "Reflection" : "Reflections"} preserved`,
      icon: Heart,
      tab: "memories",
      tint: "bg-[#F9EFEB] text-[#B4543E] border-[#E8CDC4]",
    },
    {
      id: "stat-media",
      label: "Photos & clips",
      value: stats.photosCount + stats.videosCount + stats.voicesCount,
      sub: `${stats.photosCount} ${pluralize(stats.photosCount, "photo")} · ${stats.videosCount} ${pluralize(stats.videosCount, "video")} · ${stats.voicesCount} ${pluralize(stats.voicesCount, "audio clip")}`,
      icon: Image,
      tab: "memories",
      tint: "bg-[#EBF2EE] text-[#3D6B59] border-[#CFE0D7]",
    },
    {
      id: "stat-vault",
      label: pluralize(stats.documentsCount, "Document"),
      value: stats.documentsCount,
      sub: "Wills, policies & keys",
      icon: Shield,
      tab: "vault",
      tint: "bg-[#F7F0E0] text-[#8A6B3B] border-[#E5D5B3]",
    },
    {
      id: "stat-stories",
      label: pluralize(stats.storiesGeneratedCount, "Memoir book"),
      value: stats.storiesGeneratedCount,
      sub: `${pluralize(stats.storiesGeneratedCount, "Biography", "Biographies")} written`,
      icon: BookOpen,
      tab: "stories",
      tint: "bg-[#EFF4F7] text-[#2F5B73] border-[#CFE0EA]",
    },
  ];

  return (
    <div id="dashboard-home" className="space-y-6 max-w-7xl mx-auto pb-8">
      {/* Storage Banner (only shown when monetization enabled) */}
      {!guestMode && MONETIZATION_ENABLED && (
        <motion.div variants={fadeUp} initial="hidden" animate="visible" custom={0}>
          <StorageBanner
            planTier={user.planTier || "Free"}
            storageUsedGB={storageUsedGB}
            storageLimitGB={storageLimitGB}
            onLearnMore={() => onNavigate("plans")}
            onUpgradeStorage={() => onNavigate("plans")}
          />
        </motion.div>
      )}

      {/* Hero Welcome Banner */}
      <motion.section
        id="dashboard-hero"
        variants={fadeUp}
        initial="hidden"
        animate="visible"
        custom={1}
        className="relative overflow-hidden rounded-[24px] border border-[#243B31] bg-gradient-to-br from-[#1F342B] via-[#1B2D25] to-[#13201A] p-7 md:p-10 shadow-lg text-white"
      >
        <div className="pointer-events-none absolute -top-24 -right-16 w-80 h-80 rounded-full bg-[#6FA68C]/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-28 left-1/3 w-72 h-72 rounded-full bg-[#D4A962]/15 blur-3xl" />

        <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-8">
          <div className="space-y-3.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/10 text-[#C8E4D5] border border-white/15">
                <Sparkles className="w-3.5 h-3.5" />
                Digital legacy space
              </span>
              {guestMode && (
                <span className="px-3 py-1 rounded-full text-xs font-medium bg-[#C9A66B]/20 text-[#F3DFB8] border border-[#C9A66B]/40">
                  Family guest view
                </span>
              )}
            </div>

            <h2 className="text-3xl md:text-4xl lg:text-[2.7rem] font-serif font-medium text-white tracking-tight leading-[1.12]">
              {guestMode
                ? `Exploring ${ownerFirstName}'s LifeBook`
                : `${greeting}, ${firstName}`}
            </h2>

            <p className="text-[#B6C8BE] text-[15px] leading-relaxed max-w-xl">
              {guestMode
                ? "You have view-only access to explore preserved memories, read biographies, review milestones, and view shared documents."
                : remainingSteps === 0
                  ? "Your legacy profile is complete. Add new memories anytime to keep your story growing."
                  : `You have ${remainingSteps} ${pluralize(remainingSteps, "step")} left to finish your legacy profile.`}
            </p>

            {!guestMode && (
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onNavigate("memories")}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[10px] bg-[#FAF8F4] hover:bg-white text-[#1A2D24] text-sm font-semibold cursor-pointer transition-colors shadow-md"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add a memory</span>
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onNavigate("companion")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-white/10 hover:bg-white/15 border border-white/15 text-white text-sm font-medium cursor-pointer transition-colors"
                >
                  <MessageSquare className="w-4 h-4 text-[#C8E4D5]" />
                  <span>Talk with companion</span>
                </motion.button>
              </div>
            )}
          </div>

          {/* Animated SVG Legacy Progress Ring */}
          <div
            id="completion-gauge"
            className="flex items-center gap-5 p-5 rounded-[24px] bg-white/[0.07] border border-white/15 backdrop-blur-sm min-w-[235px]"
          >
            <div className="relative w-24 h-24 flex-shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="rgba(255,255,255,0.14)"
                  strokeWidth="7"
                />
                <motion.circle
                  cx="50"
                  cy="50"
                  r={ringRadius}
                  fill="none"
                  stroke="#9ED0B6"
                  strokeWidth="7"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 1.05, ease: [0.22, 1, 0.36, 1], delay: 0.15 }}
                />
              </svg>
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="text-xl font-serif font-medium text-white tabular-nums">
                  {pct}%
                </span>
              </div>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#A8D0BB]">Legacy progress</p>
              <p className="text-sm text-white font-semibold leading-snug">
                {pct === 100 ? "Vault complete!" : `${completedCount} of ${checklist.length} steps`}
              </p>
              <p className="text-xs text-[#A7B9AF]">
                {pct === 100 ? "All milestones logged" : "Keep adding memories"}
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Bento Stat Cards */}
      <div id="stats-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.id}
              id={card.id}
              type="button"
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={idx + 2}
              whileHover={{ y: -3 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => onNavigate(card.tab)}
              className="group text-left p-5 rounded-[24px] bg-white hover:bg-[#FCFBF8] border border-[#E4E2DA] hover:border-[#3D6B59]/45 transition-colors cursor-pointer flex flex-col justify-between min-h-[144px] shadow-xs hover:shadow-md"
            >
              <div className="flex justify-between items-start">
                <div className={`p-2.5 rounded-[10px] border ${card.tint}`}>
                  <Icon className="w-4.5 h-4.5" />
                </div>
                <ArrowUpRight className="w-4 h-4 text-[#9AA49E] group-hover:text-[#3D6B59] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
              </div>

              <div className="mt-5">
                <div className="flex items-baseline gap-2">
                  <span className="text-3xl font-serif font-medium text-[#1E2522] tabular-nums">
                    {card.value}
                  </span>
                  <span className="text-xs font-medium text-[#5E6B64]">{card.label}</span>
                </div>
                <p className="text-xs text-[#7B8680] mt-1">{card.sub}</p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Legacy Checklist */}
        <motion.section
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          custom={6}
          className="lg:col-span-2 p-6 md:p-7 rounded-[24px] bg-white border border-[#E4E2DA] shadow-xs space-y-5"
        >
          <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-[#EFECE5]">
            <div className="flex items-center gap-3">
              <h3 className="font-serif font-medium text-2xl text-[#1E2522]">
                Your legacy checklist
              </h3>
              <span className="text-xs font-mono text-[#2F5546] bg-[#EBF2EE] border border-[#CFE0D7] px-2.5 py-0.5 rounded-full tabular-nums">
                {completedCount}/{checklist.length}
              </span>
            </div>
            <button
              onClick={() => onNavigate("companion")}
              className="text-xs font-medium text-[#3D6B59] hover:text-[#2F5546] flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Ask companion</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-2.5">
            {checklist.map((item, idx) => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.22 + idx * 0.035, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => !guestMode && onNavigate(item.targetTab)}
                className={`group p-3.5 rounded-[10px] border flex items-center justify-between gap-4 transition-all ${
                  item.completed
                    ? "bg-[#F6F5F1]/70 border-[#E9E6DE] text-[#6B7670]"
                    : "bg-white border-[#E4E2DA] text-[#1E2522] hover:bg-[#F9FAF8] hover:border-[#3D6B59]/45 cursor-pointer"
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 transition-colors ${
                      item.completed
                        ? "bg-[#3D6B59] text-white"
                        : item.partial
                          ? "bg-[#EBF2EE] text-[#3D6B59] border border-[#3D6B59]/40"
                          : "bg-[#F6F5F1] border border-[#D4D1C8] text-transparent group-hover:border-[#3D6B59]"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </span>
                  <div className="min-w-0">
                    <span
                      className={`text-sm font-medium block truncate ${
                        item.completed ? "text-[#6B7670] line-through decoration-[#B8C0BA]" : "text-[#1E2522]"
                      }`}
                    >
                      {item.text}
                    </span>
                    {item.count !== undefined && item.max && item.count > 0 && (
                      <div className="flex items-center gap-2 mt-1">
                        <div className="w-24 h-1.5 rounded-full bg-[#ECEAE3] overflow-hidden">
                          <motion.div
                            className="h-full rounded-full bg-[#3D6B59]"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, (item.count / item.max) * 100)}%` }}
                            transition={{ duration: 0.7, delay: 0.3 + idx * 0.04 }}
                          />
                        </div>
                        <span className="text-[11px] font-mono text-[#6B7670] tabular-nums">
                          {item.count} of {item.max}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <span
                  className={`flex-shrink-0 w-[84px] text-center text-xs font-medium px-2.5 py-1 rounded-full transition-colors ${
                    item.completed
                      ? "bg-[#EBF2EE] text-[#2F5546]"
                      : item.partial
                        ? "bg-[#EBF2EE]/70 text-[#3D6B59] group-hover:bg-[#3D6B59] group-hover:text-white"
                        : "bg-[#F6F5F1] text-[#5E6B64] group-hover:bg-[#3D6B59] group-hover:text-white"
                  }`}
                >
                  {item.completed ? "Done" : item.partial ? "Add more" : "Start"}
                </span>
              </motion.div>
            ))}
          </div>
        </motion.section>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Companion Card */}
          <motion.section
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={7}
            className="relative overflow-hidden p-6 rounded-[24px] border border-[#CFE0D7] bg-gradient-to-b from-[#EFF5F1] to-white space-y-4 shadow-xs"
          >
            <div className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#3D6B59]/10 blur-2xl" />
            <div className="relative z-10 flex items-center gap-3">
              <div className="p-2.5 rounded-[10px] bg-[#3D6B59] text-white shadow-xs">
                <MessageSquare className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-[11px] font-medium text-[#3D6B59]">Today&rsquo;s prompt</p>
                <h4 className="font-serif font-medium text-lg text-[#1E2522] leading-tight">
                  Life Companion
                </h4>
              </div>
            </div>

            <p className="relative z-10 text-sm leading-relaxed text-[#4F5B54]">
              &ldquo;{promptOfTheDay}&rdquo;
            </p>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onNavigate("companion")}
              className="relative z-10 w-full py-2.5 rounded-[10px] bg-[#3D6B59] hover:bg-[#2F5546] text-white text-sm font-medium flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>Answer this prompt</span>
            </motion.button>
          </motion.section>

          {/* Compact Progress Summary */}
          <motion.section
            variants={fadeUp}
            initial="hidden"
            animate="visible"
            custom={8}
            className="rounded-[24px] bg-white border border-[#E4E2DA] shadow-xs overflow-hidden"
          >
            <details className="group">
              <summary className="list-none p-5 flex items-center justify-between cursor-pointer select-none text-sm font-medium text-[#1E2522] hover:bg-[#FAF9F6] transition-colors">
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[#5E6B64]" />
                  How progress is calculated
                </span>
                <ChevronRight className="w-4 h-4 text-[#7B8680] group-open:rotate-90 transition-transform" />
              </summary>
              <p className="px-5 pb-5 pt-1 text-xs text-[#5E6B64] leading-relaxed">
                Each of the {checklist.length} checklist steps counts equally toward your legacy profile progress ({completedCount} of {checklist.length} completed = {pct}%).
              </p>
            </details>
          </motion.section>
        </div>
      </div>
    </div>
  );
}
