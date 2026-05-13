import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";

export const Route = createFileRoute("/subjects/")({
  head: () => ({ meta: [{ title: "All subjects — StudyHub" }] }),
  component: SubjectsPage,
});

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-muted/70 ${className ?? ""}`} aria-hidden="true" />
  );
}

function SubjectCardSkeleton() {
  return (
    <div className="bg-card p-7 rounded-2xl border w-full sm:w-[340px] overflow-hidden">
      <div className="flex items-center justify-between mb-5">
        <Shimmer className="h-2 w-2 rounded-full" />
        <Shimmer className="h-3 w-14" />
      </div>
      <Shimmer className="h-6 w-3/5 mb-2" />
      <Shimmer className="h-3.5 w-full mb-1.5" />
      <Shimmer className="h-3.5 w-4/5" />
      <div className="mt-5">
        <Shimmer className="h-px w-8 rounded-full opacity-40" />
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
function SubjectsPage() {
  const { data: subjects, isLoading } = useQuery({
    queryKey: ["subjects-with-counts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("*, notes(count)")
        .order("name");
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <div className="mt-2 mb-10">
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors group mb-6"
          >
            <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
            Back
          </button>
          <div className="flex items-baseline gap-3">
            <span className="text-xs font-mono tracking-widest text-muted-foreground uppercase select-none">
              —All subjects
            </span>
            <div className="h-px flex-1 bg-border/60" />
            {!isLoading && (
              <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-2 py-0.5 border border-border tabular-nums">
                {subjects?.length ?? 0}
              </span>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-4">
          {isLoading
            ? Array.from({ length: 6 }).map((_, i) => <SubjectCardSkeleton key={i} />)
            : subjects?.map((s: any) => {
                const color = s.color || "#6366f1";
                const count = s.notes?.[0]?.count ?? 0;

                return (
                  <Link
                    key={s.id}
                    to="/subjects/$slug"
                    params={{ slug: s.slug }}
                    className="group relative bg-card p-7 hover:bg-muted/30 transition-all duration-200 overflow-hidden rounded-2xl border w-full sm:w-[340px]"
                  >
                    {/* Ghost letter */}
                    <div
                      className="absolute -bottom-4 -right-3 font-display font-bold leading-none select-none pointer-events-none transition-transform duration-300 group-hover:scale-110"
                      style={{ fontSize: "9rem", color, opacity: 0.08 }}
                    >
                      {s.name.charAt(0).toUpperCase()}
                    </div>

                    <div className="relative">
                      <div className="flex items-center justify-between mb-5">
                        <div className="h-2 w-2 rounded-full" style={{ background: color }} />
                        <span className="text-xs text-muted-foreground tabular-nums">
                          {count} {count === 1 ? "note" : "notes"}
                        </span>
                      </div>
                      <h3 className="font-display text-xl font-semibold tracking-tight">
                        {s.name}
                      </h3>
                      <p className="text-sm text-muted-foreground line-clamp-2 mt-1.5 leading-relaxed">
                        {s.description}
                      </p>
                      <div
                        className="mt-5 h-px w-8 rounded-full opacity-40 group-hover:w-14 transition-all duration-300"
                        style={{ background: color }}
                      />
                    </div>
                  </Link>
                );
              })}
        </div>
      </div>
    </Layout>
  );
}
