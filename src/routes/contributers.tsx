import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowLeft, FileText, Eye, ThumbsUp, Info, Star } from "lucide-react";

export const Route = createFileRoute("/contributers")({
  component: ContributorsPage,
});

interface Contributor {
  id: string;
  display_name: string;
  avatar_url: string | null;
  total_notes: number;
  total_views: number;
  total_upvotes: number;
}

type SortKey = "score" | "notes" | "views" | "likes";

function scoreOf(c: Contributor) {
  return c.total_notes * 10 + c.total_views + c.total_upvotes * 5;
}

function valueOf(c: Contributor, key: SortKey) {
  if (key === "score") return scoreOf(c);
  if (key === "notes") return c.total_notes;
  if (key === "views") return c.total_views;
  return c.total_upvotes;
}

function totalOf(contributors: Contributor[], key: SortKey) {
  return contributors.reduce((s, c) => s + valueOf(c, key), 0);
}

function fmt(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

function initials(name: string) {
  return name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

const AVATAR_COLORS = [
  { bg: "#e0f2fe", text: "#0369a1" },
  { bg: "#fce7f3", text: "#9d174d" },
  { bg: "#dcfce7", text: "#166534" },
  { bg: "#fef3c7", text: "#92400e" },
  { bg: "#ede9fe", text: "#5b21b6" },
  { bg: "#ffedd5", text: "#9a3412" },
];

function avatarColor(name: string) {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[h];
}

const MEDALS = ["🥇", "🥈", "🥉"];

// ─── Sort config ──────────────────────────────────────────────────────────────
const SORT_CONFIG: {
  key: SortKey;
  label: string;
  bn: string;
  icon: React.ReactNode;
  color: string;
  bg: string;
  unit: string;
}[] = [
  {
    key: "score",
    label: "Score",
    bn: "স্কোর",
    icon: <Star className="h-3.5 w-3.5" />,
    color: "#b45309",
    bg: "#fef3c7",
    unit: "pts",
  },
  {
    key: "notes",
    label: "Notes",
    bn: "নোট",
    icon: <FileText className="h-3.5 w-3.5" />,
    color: "#0369a1",
    bg: "#e0f2fe",
    unit: "টি",
  },
  {
    key: "views",
    label: "Views",
    bn: "ভিউ",
    icon: <Eye className="h-3.5 w-3.5" />,
    color: "#166534",
    bg: "#dcfce7",
    unit: "বার",
  },
  {
    key: "likes",
    label: "Likes",
    bn: "লাইক",
    icon: <ThumbsUp className="h-3.5 w-3.5" />,
    color: "#9d174d",
    bg: "#fce7f3",
    unit: "টি",
  },
];

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-md bg-muted/70 ${className ?? ""}`} aria-hidden="true" />
  );
}

function ContributorSkeleton({ delay = 0 }: { delay?: number }) {
  return (
    <div
      className="flex items-center gap-2.5 px-3 py-2.5 rounded-md border border-border/50 bg-background"
      style={{ animationDelay: `${delay}ms` }}
    >
      <Shimmer className="h-4 w-6 rounded" />
      <Shimmer className="h-7 w-7 rounded-full shrink-0" />
      <div className="flex-1 space-y-2">
        <Shimmer className="h-3.5 w-28" />
        <div className="flex gap-3">
          <Shimmer className="h-3 w-10" />
          <Shimmer className="h-3 w-10" />
          <Shimmer className="h-3 w-10" />
        </div>
      </div>
      <Shimmer className="h-5 w-10 shrink-0" />
    </div>
  );
}

// ─── Sort selector ────────────────────────────────────────────────────────────
function SortSelector({
  sortBy,
  onChange,
  contributors,
}: {
  sortBy: SortKey;
  onChange: (k: SortKey) => void;
  contributors: Contributor[];
}) {
  return (
    <div className="grid grid-cols-4 gap-2 mb-7">
      {SORT_CONFIG.map((s) => {
        const active = sortBy === s.key;
        const total = totalOf(contributors, s.key);
        return (
          <button
            key={s.key}
            onClick={() => onChange(s.key)}
            className="relative flex flex-col items-center gap-1 py-2 px-2 rounded-md border transition-all duration-200"
            style={
              active
                ? {
                    background: s.bg,
                    borderColor: s.color + "55",
                    boxShadow: `0 0 0 1px ${s.color}22, 0 2px 8px ${s.color}18`,
                  }
                : {
                    background: "hsl(var(--background))",
                    borderColor: "hsl(var(--border))",
                  }
            }
          >
            {/* Icon */}
            <span
              className="flex items-center justify-center h-6 w-6 rounded-md transition-colors"
              style={
                active
                  ? { background: s.color + "18", color: s.color }
                  : { background: "hsl(var(--muted))", color: "hsl(var(--muted-foreground))" }
              }
            >
              {s.icon}
            </span>

            {/* Label */}
            <span
              className="text-[10px] font-bold tracking-wide"
              style={{ color: active ? s.color : "hsl(var(--muted-foreground))" }}
            >
              {s.bn}
            </span>

            {/* Aggregate total — only if data loaded */}
            {contributors.length > 0 && (
              <span
                className="text-[10px] tabular-nums font-semibold leading-none"
                style={{
                  color: active ? s.color : "hsl(var(--muted-foreground))",
                  opacity: active ? 0.8 : 0.45,
                }}
              >
                {fmt(total)}
              </span>
            )}

            {/* Active dot */}
            {active && (
              <span
                className="absolute top-2 right-2 h-1.5 w-1.5 rounded-full"
                style={{ background: s.color }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function ContributorsPage() {
  const [sortBy, setSortBy] = useState<SortKey>("score");
  const [showInfo, setShowInfo] = useState(false);

  const { data: raw = [], isLoading } = useQuery({
    queryKey: ["contributors"],
    queryFn: async () => {
      const [profilesRes, notesRes, votesRes] = await Promise.all([
        supabase.from("profiles").select("id, display_name, avatar_url"),
        supabase.from("notes").select("id, author_id, views").eq("published", true),
        supabase.from("note_votes").select("note_id, vote").eq("vote", 1),
      ]);

      const profiles = profilesRes.data || [];
      const notes = notesRes.data || [];
      const votes = votesRes.data || [];

      const upvoteMap = new Map<string, number>();
      for (const v of votes) upvoteMap.set(v.note_id, (upvoteMap.get(v.note_id) || 0) + 1);

      const notesByAuthor = new Map<string, typeof notes>();
      for (const n of notes) {
        if (!notesByAuthor.has(n.author_id)) notesByAuthor.set(n.author_id, []);
        notesByAuthor.get(n.author_id)!.push(n);
      }

      return profiles.map((p) => {
        const authorNotes = notesByAuthor.get(p.id) || [];
        const totalViews = authorNotes.reduce((s, n) => s + (n.views || 0), 0);
        const totalUpvotes = authorNotes.reduce((s, n) => s + (upvoteMap.get(n.id) || 0), 0);
        return {
          id: p.id,
          display_name: p.display_name || "Anonymous",
          avatar_url: p.avatar_url,
          total_notes: authorNotes.length,
          total_views: totalViews,
          total_upvotes: totalUpvotes,
        } as Contributor;
      });
    },
    staleTime: 3 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
  });

  const sorted = [...raw].sort((a, b) => valueOf(b, sortBy) - valueOf(a, sortBy));
  const maxVal = Math.max(...sorted.map((c) => valueOf(c, sortBy)), 1);
  const activeCfg = SORT_CONFIG.find((s) => s.key === sortBy)!;

  return (
    <Layout>
      <div className="mx-auto max-w-xl px-4 py-8 sm:py-12">
        {/* Back */}
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors group mb-8"
        >
          <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        {/* Header */}
        <div className="mb-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-foreground">
                Contributors
              </h1>
              <p className="text-sm text-muted-foreground mt-1.5">
                {isLoading ? "লোড হচ্ছে…" : `${sorted.length} জন লেখক`}
              </p>
            </div>
            <button
              onClick={() => setShowInfo((v) => !v)}
              className="mt-1 p-2 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
              aria-label="স্কোর সম্পর্কে জানুন"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>

          {showInfo && (
            <div className="mt-4 p-4 rounded-md bg-muted/50 border border-border/50 text-xs text-muted-foreground space-y-1.5">
              <p className="font-semibold text-foreground text-sm mb-2">স্কোর হিসাব</p>
              <p>
                📄 ১টি নোট = <strong className="text-foreground">১০ pts</strong>
              </p>
              <p>
                👁 ১টি ভিউ = <strong className="text-foreground">১ pt</strong>
              </p>
              <p>
                👍 ১টি লাইক = <strong className="text-foreground">৫ pts</strong>
              </p>
            </div>
          )}
        </div>

        {/* Sort selector — new design */}
        <SortSelector sortBy={sortBy} onChange={setSortBy} contributors={raw} />

        {/* Skeleton */}
        {isLoading && (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <ContributorSkeleton key={i} delay={i * 50} />
            ))}
          </div>
        )}

        {/* Empty */}
        {!isLoading && sorted.length === 0 && (
          <div className="py-20 text-center text-sm text-muted-foreground">
            কোনো contributor নেই এখনো।
          </div>
        )}

        {/* List */}
        {!isLoading && sorted.length > 0 && (
          <div className="space-y-2">
            {sorted.map((c, i) => {
              const col = avatarColor(c.display_name);
              const pct = Math.round((valueOf(c, sortBy) / maxVal) * 100);
              const isTop3 = i < 3;
              const isFirst = i === 0;

              return (
                <a key={c.id} href={`/author/${c.id}`} className="group block">
                  <div
                    className={`relative flex items-center gap-2.5 px-3 py-2.5 rounded-md border transition-all duration-150 group-hover:shadow-sm group-hover:-translate-y-px overflow-hidden ${
                      isFirst
                        ? "border-amber-200/60 bg-amber-50/40 dark:border-amber-800/30 dark:bg-amber-950/20"
                        : "border-border/50 bg-background hover:border-border hover:bg-muted/10"
                    }`}
                  >
                    {/* Progress fill */}
                    <div
                      className="absolute inset-y-0 left-0 opacity-[0.05] transition-all duration-500 rounded-md"
                      style={{
                        width: `${pct}%`,
                        background: isFirst ? "#f59e0b" : activeCfg.color,
                      }}
                    />

                    {/* Rank */}
                    <div className="relative shrink-0 w-6 text-center">
                      {isTop3 ? (
                        <span className="text-sm leading-none">{MEDALS[i]}</span>
                      ) : (
                        <span className="text-[10px] font-bold tabular-nums text-muted-foreground/40">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                      )}
                    </div>

                    {/* Avatar */}
                    <Avatar className={`shrink-0 ${isFirst ? "h-8 w-8" : "h-7 w-7"}`}>
                      <AvatarImage src={c.avatar_url ?? undefined} />
                      <AvatarFallback
                        className="text-xs font-bold"
                        style={{ background: col.bg, color: col.text }}
                      >
                        {initials(c.display_name)}
                      </AvatarFallback>
                    </Avatar>

                    {/* Name + stats */}
                    <div className="relative flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate max-w-[110px] sm:max-w-xs">
                          {c.display_name}
                        </span>
                        {isFirst && (
                          <span className="shrink-0 text-[9px] font-bold uppercase tracking-widest px-1.5 py-0.5 rounded-md bg-amber-100/80 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400 border border-amber-200/60 dark:border-amber-800/40">
                            #1
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <StatChip
                          icon={<FileText className="h-2.5 w-2.5" />}
                          value={c.total_notes}
                          label="নোট"
                          active={sortBy === "notes"}
                          color={SORT_CONFIG[1].color}
                        />
                        <StatChip
                          icon={<Eye className="h-2.5 w-2.5" />}
                          value={c.total_views}
                          label="ভিউ"
                          active={sortBy === "views"}
                          color={SORT_CONFIG[2].color}
                        />
                        <StatChip
                          icon={<ThumbsUp className="h-2.5 w-2.5" />}
                          value={c.total_upvotes}
                          label="লাইক"
                          active={sortBy === "likes"}
                          color={SORT_CONFIG[3].color}
                        />
                      </div>
                    </div>

                    {/* Value — tinted by active sort color */}
                    <div className="relative shrink-0 text-right">
                      <p
                        className="font-black tabular-nums leading-tight text-sm"
                        style={{ color: isFirst ? "#b45309" : activeCfg.color }}
                      >
                        {fmt(valueOf(c, sortBy))}
                      </p>
                      <p className="text-[10px] text-muted-foreground/50 uppercase tracking-wide">
                        {activeCfg.unit}
                      </p>
                    </div>
                  </div>
                </a>
              );
            })}
          </div>
        )}

        {!isLoading && sorted.length > 0 && (
          <p className="mt-8 text-center text-xs text-muted-foreground/40">
            নোট × ১০ · ভিউ × ১ · লাইক × ৫ = স্কোর
          </p>
        )}
      </div>
    </Layout>
  );
}

function StatChip({
  icon,
  value,
  label,
  active,
  color,
}: {
  icon: React.ReactNode;
  value: number;
  label: string;
  active?: boolean;
  color?: string;
}) {
  return (
    <span
      className="flex items-center gap-1 text-[11px] transition-colors"
      style={{
        color: active ? color : "hsl(var(--muted-foreground))",
        fontWeight: active ? 700 : 500,
      }}
    >
      {icon}
      <span className="tabular-nums">{value}</span>
      <span className="hidden sm:inline">{label}</span>
    </span>
  );
}
