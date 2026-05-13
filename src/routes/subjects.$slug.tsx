import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as Icons from "lucide-react";
import { BookOpen, Eye, Clock, FileText, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export const Route = createFileRoute("/subjects/$slug")({
  component: SubjectPage,
});

// ─── Skeletons ────────────────────────────────────────────────────────────────
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-muted/70 ${className ?? ""}`} aria-hidden="true" />
  );
}

function NoteCardSkeleton() {
  return (
    <div className="bg-card p-7 rounded-2xl border overflow-hidden">
      <div className="flex items-center justify-between mb-5">
        <Shimmer className="h-2 w-2 rounded-full" />
        <Shimmer className="h-3 w-16" />
      </div>
      <Shimmer className="h-5 w-4/5 mb-2" />
      <Shimmer className="h-5 w-3/5 mb-3" />
      <Shimmer className="h-3.5 w-full mb-1.5" />
      <Shimmer className="h-3.5 w-5/6 mb-6" />
      <div className="flex items-center gap-2 mt-8">
        <Shimmer className="h-5 w-5 rounded-[4px]" />
        <Shimmer className="h-3 w-24" />
      </div>
    </div>
  );
}

function HeaderSkeleton({ color }: { color: string }) {
  return (
    <section className="border-b relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ background: `linear-gradient(135deg, ${color}0c 0%, transparent 60%)` }}
      />
      <div className="relative mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-16 text-center">
        <div className="flex justify-start mb-6">
          <Shimmer className="h-3.5 w-12" />
        </div>
        <div className="flex items-center justify-center gap-2 mb-2">
          <Shimmer className="h-[7px] w-[7px] rounded-full" />
          <Shimmer className="h-3 w-14" />
        </div>
        <div className="flex justify-center mb-3">
          <Shimmer className="h-10 w-48 sm:w-64" />
        </div>
        <div className="flex justify-center">
          <Shimmer className="h-4 w-72" />
        </div>
      </div>
    </section>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────
function SubjectPage() {
  const { slug } = Route.useParams();
  const queryClient = useQueryClient();

  const { data: subject, isLoading: subjectLoading } = useQuery({
    queryKey: ["subject", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("subjects")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const { data: notes, isLoading: notesLoading } = useQuery({
    queryKey: ["subject-notes", slug],
    queryFn: async () => {
      if (!subject) return [];
      const { data, error } = await supabase
        .from("notes")
        .select("*, profiles:author_id(id, display_name, avatar_url), note_files(count)")
        .eq("subject_id", subject.id)
        .eq("published", true)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!subject,
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  // Note card hover এ note content prefetch
  const prefetchNote = (noteId: string) => {
    queryClient.prefetchQuery({
      queryKey: ["note", noteId],
      queryFn: async () => {
        const { data } = await supabase
          .from("notes")
          .select("*, profiles:author_id(id, display_name, avatar_url), note_files(*)")
          .eq("id", noteId)
          .maybeSingle();
        return data;
      },
      staleTime: 2 * 60 * 1000,
    });
  };

  const color = subject?.color || "#6366f1";
  const Icon = (Icons as any)[subject?.icon || "BookOpen"] || BookOpen;

  // Notes loading state:
  // - subject এখনো loading → skeleton দেখাও (subject এর সাথে notes ও আসেনি)
  // - subject loaded, notes fetching → skeleton দেখাও
  // - দুটোই loaded → actual data দেখাও
  const showNotesSkeleton = subjectLoading || notesLoading;
  const totalNotes = notes?.length ?? 0;

  return (
    <Layout>
      {/* HEADER */}
      {subjectLoading ? (
        <HeaderSkeleton color={color} />
      ) : (
        <section className="border-b relative overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none"
            style={{ background: `linear-gradient(135deg, ${color}0c 0%, transparent 60%)` }}
          />
          <div className="relative mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-16 text-center">
            {/* Ghost word */}
            <div
              className="absolute inset-0 flex items-center justify-center font-bold leading-none select-none pointer-events-none overflow-hidden"
              style={{ fontSize: "clamp(5rem,20vw,11rem)", color, opacity: 0.055 }}
            >
              {subject?.name}
            </div>

            {/* Back — browser history */}
            <div className="relative flex justify-start mb-6">
              <button
                onClick={() => window.history.back()}
                className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors group"
              >
                <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
                Back
              </button>
            </div>

            {/* Subject label */}
            <div className="relative flex items-center justify-center gap-2 mb-2">
              <div
                className="h-[7px] w-[7px] rounded-full shrink-0"
                style={{ background: color }}
              />
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                Subject
              </span>
            </div>

            {/* Title */}
            <h1 className="relative text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.05] text-foreground mb-3">
              {subject?.name}
            </h1>

            {subject?.description && (
              <p className="relative text-sm text-muted-foreground leading-relaxed max-w-md mx-auto">
                {subject.description}
              </p>
            )}
          </div>
        </section>
      )}

      {/* NOTES GRID */}
      <section className="mx-auto max-w-4xl px-4 sm:px-6 py-8">
        {/* Section header */}
        <div className="flex items-center gap-3 mb-5">
          <span className="text-[10px] uppercase tracking-widest font-medium text-muted-foreground whitespace-nowrap">
            Notes
          </span>
          <div className="flex-1 h-px bg-border" />
          {!showNotesSkeleton && (
            <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-2 py-0.5 border border-border">
              {totalNotes}
            </span>
          )}
        </div>

        {/* Empty state — শুধু সব data loaded হলে তবেই দেখাবে */}
        {!showNotesSkeleton && totalNotes === 0 && (
          <div className="rounded-2xl border border-dashed py-20 text-center text-muted-foreground text-sm">
            No notes here yet. Be the first to contribute!
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {showNotesSkeleton
            ? Array.from({ length: 6 }).map((_, i) => <NoteCardSkeleton key={i} />)
            : notes?.map((n: any) => {
                const initials = (n.profiles?.display_name || "U")
                  .split(" ")
                  .map((w: string) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                const fileCount = n.note_files?.[0]?.count ?? 0;

                return (
                  <Link
                    key={n.id}
                    to="/notes/$noteId"
                    params={{ noteId: n.id }}
                    onMouseEnter={() => prefetchNote(n.id)}
                    onFocus={() => prefetchNote(n.id)}
                    className="group relative bg-card p-7 hover:bg-muted/30 transition-all duration-200 overflow-hidden rounded-2xl border"
                  >
                    {/* Ghost letter */}
                    <div
                      className="absolute -bottom-4 -right-3 font-bold leading-none select-none pointer-events-none transition-transform duration-300 group-hover:scale-110"
                      style={{ fontSize: "9rem", color, opacity: 0.08, fontFamily: "serif" }}
                    >
                      {n.title.charAt(0).toUpperCase()}
                    </div>

                    <div className="relative">
                      {/* Top row */}
                      <div className="flex items-center justify-between mb-5">
                        <div className="h-2 w-2 rounded-full" style={{ background: color }} />
                        <div className="flex items-center gap-3 text-xs text-muted-foreground tabular-nums">
                          <span className="flex items-center gap-1">
                            <Eye className="h-3 w-3" /> {n.views ?? 0}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {n.reading_time || 1}m
                          </span>
                          {fileCount > 0 && (
                            <span className="flex items-center gap-1">
                              <FileText className="h-3 w-3" /> {fileCount}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Title */}
                      <h3 className="font-semibold text-xl tracking-tight leading-snug line-clamp-2">
                        {n.title}
                      </h3>

                      {/* Summary */}
                      {n.summary && (
                        <p className="text-sm text-muted-foreground line-clamp-2 mt-1.5 leading-relaxed">
                          {n.summary}
                        </p>
                      )}

                      {/* Bottom line */}
                      <div
                        className="mt-5 h-px w-8 rounded-full opacity-40 group-hover:w-14 transition-all duration-300"
                        style={{ background: color }}
                      />

                      {/* Author */}
                      <Link
                        to="/author/$userId"
                        params={{ userId: n.profiles?.id }}
                        onClick={(e) => e.stopPropagation()}
                        className="flex items-center gap-2 mt-5 group/author"
                      >
                        <Avatar className="h-5 w-5 shrink-0">
                          <AvatarImage
                            src={n.profiles?.avatar_url ?? undefined}
                            className="rounded-[4px]"
                          />
                          <AvatarFallback className="rounded-[4px] text-[9px] bg-muted text-muted-foreground">
                            {initials}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-[11px] text-muted-foreground group-hover/author:text-foreground transition-colors truncate">
                          {n.profiles?.display_name || "Anonymous"}
                        </span>
                      </Link>
                    </div>
                  </Link>
                );
              })}
        </div>
      </section>
    </Layout>
  );
}
