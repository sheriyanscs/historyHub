import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Search,
  BookOpen,
  ArrowRight,
  ArrowUpRight,
  Clock,
  Users,
  FileText,
  ChevronDown,
} from "lucide-react";
import * as Icons from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "StudyHub — Beautiful notes for exam preparation" },
      {
        name: "description",
        content:
          "Search thousands of study notes by subject. Highlight, copy, and master your exam content.",
      },
    ],
  }),
  loader: async () => {
    await Promise.allSettled([supabase.from("subjects").select("*").order("name")]);
  },
  component: HomePage,
});

const QK = {
  subjects: ["subjects"] as const,
  stats: ["home-stats"] as const,
  search: (q: string) => ["search", q] as const,
};

const SUBJECTS_INITIAL = 3;

// ─── Skeletons ────────────────────────────────────────────────────────────────
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-muted/70 ${className ?? ""}`} aria-hidden="true" />
  );
}

function SubjectCardSkeleton() {
  return (
    <div className="relative bg-card p-7 rounded-2xl border w-full sm:w-[420px] overflow-hidden">
      <Shimmer className="h-2 w-2 rounded-full mb-6" />
      <Shimmer className="h-5 w-2/5 mb-3" />
      <Shimmer className="h-3.5 w-full mb-2" />
      <Shimmer className="h-3.5 w-3/4" />
    </div>
  );
}

function StatsSkeleton() {
  return (
    <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3">
      <Shimmer className="h-4 w-20" />
      <Shimmer className="h-4 w-24" />
      <Shimmer className="h-4 w-16" />
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
function HomePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [showAll, setShowAll] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  const { data: subjects, isLoading: subjectsLoading } = useQuery({
    queryKey: QK.subjects,
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("*").order("name");
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: QK.stats,
    queryFn: async () => {
      const [{ count: notes }, { count: contributors }] = await Promise.all([
        supabase.from("notes").select("*", { count: "exact", head: true }).eq("published", true),
        supabase
          .from("user_roles")
          .select("*", { count: "exact", head: true })
          .eq("role", "contributor"),
      ]);
      return {
        notes: notes ?? 0,
        contributors: contributors ?? 0,
        subjects: subjects?.length ?? 0,
      };
    },
    enabled: !!subjects,
    staleTime: 2 * 60 * 1000,
  });

  const { data: searchResults, isFetching: isSearching } = useQuery({
    queryKey: QK.search(debounced),
    queryFn: async () => {
      if (!debounced) return [];
      const { data, error } = await supabase
        .from("notes")
        .select("id, title, summary, subject_id, subjects(name, slug, color)")
        .eq("published", true)
        .or(`title.ilike.%${debounced}%,content.ilike.%${debounced}%,summary.ilike.%${debounced}%`)
        .limit(8);
      if (error) throw error;
      return data;
    },
    enabled: debounced.length > 1,
    staleTime: 60 * 1000,
    placeholderData: (prev) => prev,
  });

  const prefetchSubject = (slug: string) => {
    queryClient.prefetchQuery({
      queryKey: ["subject-notes", slug],
      queryFn: async () => {
        const { data } = await supabase
          .from("notes")
          .select("id, title, summary, reading_time, created_at, subjects(name, color)")
          .eq("published", true)
          .eq("subjects.slug", slug)
          .order("created_at", { ascending: false })
          .limit(10);
        return data;
      },
      staleTime: 2 * 60 * 1000,
    });
  };

  const visibleSubjects = showAll ? subjects : subjects?.slice(0, SUBJECTS_INITIAL);
  const hasMore = (subjects?.length ?? 0) > SUBJECTS_INITIAL;
  const hiddenCount = (subjects?.length ?? 0) - SUBJECTS_INITIAL;

  return (
    <Layout>
      {/* HERO */}
      <section className="relative overflow-hidden bg-paper border-b">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 pt-20 pb-16 sm:pt-28 sm:pb-24 text-center">
          <div className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground mb-8">
            <span className="h-1.5 w-1.5 rounded-full bg-brand animate-pulse" />
            Built by students, for students
          </div>

          <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-semibold tracking-tighter text-balance leading-[1.05]">
            Study notes,
            <br />
            <span className="italic font-normal text-muted-foreground">history department.</span>
          </h1>

          <p className="mt-8 text-base sm:text-lg text-muted-foreground max-w-xl mx-auto text-pretty leading-relaxed">
            A modern library of exam-ready notes. Search, read, highlight, and master — all in one
            quiet, focused space.
          </p>

          {/* SEARCH */}
          <div className="relative mt-12 max-w-xl mx-auto">
            <div className="relative">
              <Search className="absolute left-5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
              <Input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && debounced)
                    navigate({ to: "/notes", search: { q: debounced } as never });
                  if (e.key === "Escape") {
                    setQuery("");
                    inputRef.current?.blur();
                  }
                }}
                placeholder="Search notes, topics, formulas…"
                className="h-14 pl-12 pr-28 text-base rounded-full border bg-card shadow-soft focus-visible:ring-2 focus-visible:ring-foreground/10 focus-visible:border-foreground/30"
                autoComplete="off"
                spellCheck={false}
              />
              <Button
                onClick={() =>
                  debounced && navigate({ to: "/notes", search: { q: debounced } as never })
                }
                disabled={!debounced}
                className="absolute right-2 top-1/2 -translate-y-1/2 h-10 px-5 rounded-full"
              >
                Search
              </Button>
            </div>

            {debounced.length > 1 && (
              <div className="absolute left-0 right-0 top-full mt-2 rounded-2xl border bg-popover shadow-card overflow-hidden text-left z-10">
                {isSearching && (
                  <div className="p-4 space-y-3">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex items-start gap-3">
                        <Shimmer className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0" />
                        <div className="flex-1 space-y-1.5">
                          <Shimmer className="h-4 w-3/5" />
                          <Shimmer className="h-3 w-4/5" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {!isSearching && searchResults?.length === 0 && (
                  <div className="p-4 text-sm text-muted-foreground">
                    No notes found for "{debounced}"
                  </div>
                )}
                {!isSearching &&
                  searchResults?.map((n: any) => (
                    <Link
                      key={n.id}
                      to="/notes/$noteId"
                      params={{ noteId: n.id }}
                      className="block p-4 hover:bg-muted border-b last:border-0 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0"
                          style={{ background: n.subjects?.color || "var(--color-brand)" }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{n.title}</div>
                          {n.summary && (
                            <div className="text-sm text-muted-foreground line-clamp-1">
                              {n.summary}
                            </div>
                          )}
                          <div className="text-xs text-muted-foreground mt-1">
                            in {n.subjects?.name}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
              </div>
            )}
          </div>

          {statsLoading ? (
            <StatsSkeleton />
          ) : (
            stats && (
              <div className="mt-14 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <FileText className="h-3.5 w-3.5" />
                  <span>
                    <b className="text-foreground tabular-nums">{stats.notes}</b> notes
                  </span>
                </div>
                <div className="h-3 w-px bg-border hidden sm:block" />
                <div className="flex items-center gap-2">
                  <Users className="h-3.5 w-3.5" />
                  <span>
                    <b className="text-foreground tabular-nums">{stats.contributors}</b>{" "}
                    contributors
                  </span>
                </div>
                <div className="h-3 w-px bg-border hidden sm:block" />
                <div className="flex items-center gap-2">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>
                    <b className="text-foreground tabular-nums">{stats.subjects}</b> subjects
                  </span>
                </div>
              </div>
            )
          )}
        </div>
      </section>

      {/* SUBJECTS GRID */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 py-20">
        <div className="flex flex-wrap justify-center gap-4">
          {subjectsLoading
            ? Array.from({ length: SUBJECTS_INITIAL }).map((_, i) => (
                <SubjectCardSkeleton key={i} />
              ))
            : visibleSubjects?.map((s) => {
                const color = s.color || "#6366f1";
                const Icon = (Icons as any)[s.icon || "BookOpen"] || BookOpen;
                return (
                  <Link
                    key={s.id}
                    to="/subjects/$slug"
                    params={{ slug: s.slug }}
                    onMouseEnter={() => prefetchSubject(s.slug)}
                    onFocus={() => prefetchSubject(s.slug)}
                    className="group relative bg-card p-7 hover:bg-muted/30 transition-all duration-200 overflow-hidden rounded-2xl border w-full sm:w-[420px]"
                  >
                    <div
                      className="absolute -bottom-4 -right-3 font-display font-bold leading-none select-none pointer-events-none transition-transform duration-300 group-hover:scale-110"
                      style={{ fontSize: "9rem", color, opacity: 0.08 }}
                    >
                      {s.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="relative">
                      <div className="flex items-center justify-between mb-4">
                        <div className="h-2 w-2 rounded-full" style={{ background: color }} />
                        <ArrowUpRight
                          className="h-4 w-4 opacity-0 group-hover:opacity-60 -translate-x-1 translate-y-1 group-hover:translate-x-0 group-hover:translate-y-0 transition-all duration-200"
                          style={{ color }}
                        />
                      </div>
                      <h3 className="font-display text-xl font-semibold tracking-tight leading-snug">
                        {s.name}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-2 leading-relaxed">
                        {s.description}
                      </p>
                    </div>
                  </Link>
                );
              })}
        </div>

        {/* Show more / Show less */}
        {!subjectsLoading && hasMore && (
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              onClick={() => setShowAll((v) => !v)}
              className="rounded-full gap-2 text-sm"
            >
              {showAll ? (
                <>
                  Show less
                  <ChevronDown className="h-4 w-4 rotate-180 transition-transform duration-200" />
                </>
              ) : (
                <>
                  Show {hiddenCount} more subject{hiddenCount !== 1 ? "s" : ""}
                  <ChevronDown className="h-4 w-4 transition-transform duration-200" />
                </>
              )}
            </Button>
          </div>
        )}
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 pb-20">
        <div className="rounded-3xl border bg-foreground text-background p-10 sm:p-16">
          <div className="max-w-2xl">
            <div className="text-xs font-medium uppercase tracking-widest opacity-60 mb-4">
              Contribute
            </div>
            <h2 className="font-display text-3xl sm:text-5xl font-semibold tracking-tighter leading-[1.05]">
              Have notes worth sharing?
            </h2>
            <p className="mt-5 opacity-70 text-base sm:text-lg max-w-lg leading-relaxed">
              Become a contributor and help thousands of students prepare for exams.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" variant="secondary" className="rounded-full">
                <Link to="/signup">
                  Become a contributor <ArrowRight className="h-4 w-4 ml-1" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="rounded-full text-background hover:bg-background/10 hover:text-background"
              >
                <Link to="/timer">
                  <Clock className="h-4 w-4 mr-2" />
                  Try study timer
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </section>
    </Layout>
  );
}
