import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Layout } from "@/components/Layout";
import { supabase } from "@/integrations/supabase/client";
import { Eye, ThumbsUp, ArrowLeft, BookOpen, TrendingUp, Calendar } from "lucide-react";
import { Link } from "@tanstack/react-router";

export const Route = createFileRoute("/author/$userId")({
  component: AuthorProfile,
});

// ── Badge ─────────────────────────────────────────────────────────────────────
function getBadge(n: number) {
  if (n >= 20) return { label: "Scholar", emoji: "📚" };
  if (n >= 10) return { label: "Contributor", emoji: "✍️" };
  if (n >= 5) return { label: "Rising Star", emoji: "🌱" };
  return { label: "Newcomer", emoji: "👋" };
}

// ── Main ─────────────────────────────────────────────────────────────────────
export default function AuthorProfile() {
  const { userId } = Route.useParams();
  const router = useRouter();

  const { data: author } = useQuery({
    queryKey: ["author", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const { data: notes } = useQuery({
    queryKey: ["author-notes", userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select("id, title, summary, created_at, views, subjects(name, slug, color)")
        .eq("author_id", userId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });

  const { data: upvoteCount } = useQuery({
    queryKey: ["author-votes", userId],
    enabled: !!notes && notes.length > 0,
    queryFn: async () => {
      if (!notes?.length) return 0;
      const { data } = await supabase
        .from("note_votes")
        .select("vote")
        .in(
          "note_id",
          notes.map((n) => n.id),
        )
        .eq("vote", 1);
      return data?.length || 0;
    },
  });

  if (!author) {
    return (
      <Layout>
        <div className="mx-auto max-w-2xl px-4 py-40 flex flex-col items-center gap-3">
          <div className="h-px w-12 bg-border animate-pulse" />
          <p className="text-xs uppercase tracking-widest text-muted-foreground">Loading</p>
        </div>
      </Layout>
    );
  }

  const initials = (author.display_name || "U")
    .split(" ")
    .map((s: string) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const totalNotes = notes?.length || 0;
  const totalViews = notes?.reduce((s, n) => s + (n.views || 0), 0) || 0;
  const upvotes = upvoteCount || 0;
  const badge = getBadge(totalNotes);

  const joinedDate = new Date(author.created_at).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  const fmtViews = (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(v));

  return (
    <Layout>
      <div className="mx-auto max-w-2xl px-4 sm:px-6 py-8 sm:py-14">
        {/* Back — goes to whichever page the user came from */}
        <button
          onClick={() => router.history.back()}
          className="inline-flex items-center gap-1.5 text-xs uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-8 group"
        >
          <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        {/* ══════════════════════════════════════════
            PROFILE CARD
        ══════════════════════════════════════════ */}
        <div className="rounded-[20px] border bg-card overflow-hidden mb-4">
          {/* Cover strip */}
          <div
            className="h-16 sm:h-20 relative"
            style={{
              background:
                "linear-gradient(120deg, hsl(var(--muted)) 0%, hsl(var(--muted)/0.4) 100%)",
            }}
          >
            {/* Avatar — overlaps cover */}
            <div className="absolute -bottom-7 left-5 p-[3px] rounded-[14px] bg-card border border-border">
              <Avatar className="h-14 w-14 rounded-[11px]">
                <AvatarImage
                  src={author.avatar_url ?? undefined}
                  className="rounded-[11px] object-cover"
                />
                <AvatarFallback className="rounded-[11px] text-lg font-semibold bg-muted text-muted-foreground">
                  {initials}
                </AvatarFallback>
              </Avatar>
            </div>

            {/* Badge */}
            <div className="absolute -bottom-3.5 right-5 flex items-center gap-1.5 bg-background border border-border rounded-full px-2.5 py-1 text-[10px] font-medium text-muted-foreground leading-none whitespace-nowrap">
              <span>{badge.emoji}</span>
              <span>{badge.label}</span>
            </div>
          </div>

          {/* Body */}
          <div className="px-5 pt-10 pb-5">
            <h1 className="text-[17px] font-semibold tracking-tight text-foreground mb-0.5">
              {author.display_name || "Anonymous"}
            </h1>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground mb-4">
              <Calendar className="h-2.5 w-2.5" />
              <span>Joined {joinedDate}</span>
            </div>

            {author.bio && (
              <p className="text-xs text-muted-foreground leading-relaxed mb-5 line-clamp-3">
                {author.bio}
              </p>
            )}

            {/* Stats */}
            <div className="grid grid-cols-3 border-t border-border pt-4">
              {[
                { icon: <BookOpen className="h-2.5 w-2.5" />, val: totalNotes, label: "Notes" },
                {
                  icon: <Eye className="h-2.5 w-2.5" />,
                  val: fmtViews(totalViews),
                  label: "Views",
                },
                { icon: <ThumbsUp className="h-2.5 w-2.5" />, val: upvotes, label: "Upvotes" },
              ].map(({ icon, val, label }, i) => (
                <div
                  key={label}
                  className={`flex flex-col items-center gap-1 py-2 ${i > 0 ? "border-l border-border" : ""}`}
                >
                  <div className="text-muted-foreground/50">{icon}</div>
                  <div className="text-[15px] font-semibold text-foreground leading-none">
                    {val}
                  </div>
                  <div className="text-[10px] text-muted-foreground tracking-wide">{label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ══════════════════════════════════════════
            NOTES LIST
        ══════════════════════════════════════════ */}
        <div className="flex items-center gap-3 mb-3 mt-6">
          <span className="text-[10px] uppercase tracking-widest font-medium text-muted-foreground whitespace-nowrap">
            Notes
          </span>
          <div className="flex-1 h-px bg-border" />
          <span className="text-[10px] text-muted-foreground bg-muted rounded-full px-2 py-0.5 border border-border">
            {totalNotes}
          </span>
        </div>

        {totalNotes === 0 ? (
          <div className="py-20 text-center rounded-2xl border border-dashed">
            <p className="text-sm text-muted-foreground">No notes published yet.</p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {notes!.map((note) => {
              const color = note.subjects?.color || "#6366f1";
              return (
                <Link
                  key={note.id}
                  to="/notes/$noteId"
                  params={{ noteId: note.id }}
                  search={{ from: "author" }}
                  className="group rounded-xl border bg-card p-4 sm:p-5 transition-colors hover:bg-muted/30 hover:border-border/80"
                >
                  {/* Top row */}
                  <div className="flex items-center gap-2 mb-2">
                    {note.subjects?.name && (
                      <span
                        className="text-[10px] font-semibold uppercase tracking-wider px-2.5 py-0.5 rounded-full"
                        style={{ background: `${color}18`, color }}
                      >
                        {note.subjects.name}
                      </span>
                    )}
                    <span className="text-[11px] text-muted-foreground ml-auto">
                      {new Date(note.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="font-medium text-[15px] leading-snug text-foreground mb-1.5 line-clamp-1 group-hover:text-foreground transition-colors">
                    {note.title}
                  </h3>

                  {/* Summary */}
                  {note.summary && (
                    <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed mb-3">
                      {note.summary}
                    </p>
                  )}

                  {/* Footer */}
                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Eye className="h-3 w-3" />
                      <span>{(note.views || 0).toLocaleString()}</span>
                    </div>
                    <span className="ml-auto text-sm text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity">
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Footer */}
        <div className="mt-10 pt-6 border-t flex items-center justify-between text-[11px] text-muted-foreground">
          <span>
            {totalNotes} note{totalNotes !== 1 ? "s" : ""}
          </span>
          <span className="flex items-center gap-1">
            <TrendingUp className="h-3 w-3" />
            {totalViews.toLocaleString()} views total
          </span>
        </div>
      </div>
    </Layout>
  );
}
