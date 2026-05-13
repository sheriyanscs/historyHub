import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, useCallback, memo } from "react";
import { Search, Eye, Clock } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { z } from "zod";
import { fallback, zodValidator } from "@tanstack/zod-adapter";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

interface NoteProfile {
  display_name: string | null;
  avatar_url: string | null;
}

interface NoteSubject {
  name: string;
  slug: string;
  color: string | null;
}

interface Note {
  id: string;
  title: string;
  summary: string | null;
  content: string | null;
  created_at: string;
  reading_time: number | null;
  views: number;
  published: boolean;
  profiles: NoteProfile | null;
  subjects: NoteSubject | null;
}

// ─── Route ────────────────────────────────────────────────────────────────────

const searchSchema = z.object({ q: fallback(z.string(), "").default("") });

export const Route = createFileRoute("/notes/")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({ meta: [{ title: "All notes — StudyHub" }] }),
  component: NotesPage,
});

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getInitials(name: string | null | undefined): string {
  if (!name) return "U";
  return name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

async function fetchNotes(query: string): Promise<Note[]> {
  let q = supabase
    .from("notes")
    .select(
      "id, title, summary, created_at, reading_time, views, profiles:author_id(display_name, avatar_url), subjects(name, slug, color)",
    )
    .eq("published", true)
    .order("created_at", { ascending: false })
    .limit(60);

  if (query) {
    // Use full-text search if available, otherwise fall back to ilike
    q = q.or(`title.ilike.%${query}%,summary.ilike.%${query}%`);
  }

  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as unknown as Note[];
}

// ─── Skeleton ─────────────────────────────────────────────────────────────────

function NoteCardSkeleton() {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-soft animate-pulse">
      {/* Subject badge */}
      <div className="mb-3">
        <div className="h-5 w-20 rounded-full bg-muted" />
      </div>
      {/* Title */}
      <div className="space-y-2">
        <div className="h-4 w-full rounded bg-muted" />
        <div className="h-4 w-3/4 rounded bg-muted" />
      </div>
      {/* Summary */}
      <div className="mt-2 space-y-1.5">
        <div className="h-3 w-full rounded bg-muted/70" />
        <div className="h-3 w-5/6 rounded bg-muted/70" />
      </div>
      {/* Author row */}
      <div className="mt-4 flex items-center gap-2">
        <div className="h-6 w-6 rounded-full bg-muted" />
        <div className="h-3 w-28 rounded bg-muted" />
      </div>
      {/* Meta row */}
      <div className="mt-3 flex items-center gap-3">
        <div className="h-3 w-12 rounded bg-muted/60" />
        <div className="h-3 w-10 rounded bg-muted/60" />
        <div className="ml-auto h-3 w-20 rounded bg-muted/60" />
      </div>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
      {Array.from({ length: 9 }).map((_, i) => (
        <NoteCardSkeleton key={i} />
      ))}
    </div>
  );
}

// ─── Note Card (memoised) ─────────────────────────────────────────────────────

interface NoteCardProps {
  note: Note;
}

const NoteCard = memo(function NoteCard({ note }: NoteCardProps) {
  const initials = getInitials(note.profiles?.display_name);
  const subjectColor = note.subjects?.color ?? "#6366f1";

  return (
    <Link
      to="/notes/$noteId"
      params={{ noteId: note.id }}
      className="group rounded-2xl border bg-card p-5 shadow-soft hover:shadow-card hover:-translate-y-1 transition-all"
    >
      {/* Subject badge */}
      <div className="flex items-center gap-2 mb-3">
        <span
          className="text-xs font-medium px-2 py-0.5 rounded-full"
          style={{
            background: `${subjectColor}20`,
            color: subjectColor,
          }}
        >
          {note.subjects?.name}
        </span>
      </div>

      {/* Title */}
      <h3 className="font-display text-lg font-semibold line-clamp-2 group-hover:text-brand transition-colors">
        {note.title}
      </h3>

      {/* Summary */}
      {note.summary && (
        <p className="text-sm text-muted-foreground line-clamp-2 mt-2">{note.summary}</p>
      )}

      {/* Author */}
      <div className="mt-4 flex items-center gap-2">
        <Avatar className="h-6 w-6">
          <AvatarImage src={note.profiles?.avatar_url ?? undefined} loading="lazy" />
          <AvatarFallback className="text-[10px] bg-foreground text-background">
            {initials}
          </AvatarFallback>
        </Avatar>
        <span className="text-xs text-muted-foreground truncate flex-1">
          {note.profiles?.display_name || "Anonymous"}
        </span>
      </div>

      {/* Meta */}
      <div className="mt-3 flex items-center gap-3 text-xs text-muted-foreground">
        <span className="flex items-center gap-1">
          <Clock className="h-3 w-3" />
          {note.reading_time ?? 1} min
        </span>
        <span className="flex items-center gap-1">
          <Eye className="h-3 w-3" />
          {note.views}
        </span>
        <span className="ml-auto">
          {formatDistanceToNow(new Date(note.created_at), { addSuffix: true })}
        </span>
      </div>
    </Link>
  );
});

// ─── Search Input (memoised) ──────────────────────────────────────────────────

interface SearchInputProps {
  value: string;
  onChange: (v: string) => void;
}

const SearchInput = memo(function SearchInput({ value, onChange }: SearchInputProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value),
    [onChange],
  );

  return (
    <div className="relative mt-6 max-w-xl">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
      <Input
        value={value}
        onChange={handleChange}
        placeholder="Search by title or summary..."
        className="h-12 pl-11 rounded-xl"
        aria-label="Search notes"
        autoComplete="off"
        spellCheck={false}
      />
    </div>
  );
});

// ─── Page ─────────────────────────────────────────────────────────────────────

function NotesPage() {
  const { q: initialQ } = Route.useSearch();
  const [query, setQuery] = useState(initialQ);
  const debounced = useDebounce(query.trim(), 300);

  const {
    data: notes,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["all-notes", debounced],
    queryFn: () => fetchNotes(debounced),
    staleTime: 60_000, // cache for 1 minute — reduces redundant fetches
    placeholderData: (prev) => prev, // keep old data visible while refetching
  });

  const handleQueryChange = useCallback((v: string) => setQuery(v), []);

  return (
    <Layout>
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-12">
        <h1 className="font-display text-4xl font-bold">All notes</h1>

        <SearchInput value={query} onChange={handleQueryChange} />

        {/* Loading state → skeleton grid */}
        {isLoading && <SkeletonGrid />}

        {/* Error state */}
        {isError && !isLoading && (
          <p className="text-destructive mt-10 text-center">
            Failed to load notes. Please try again.
          </p>
        )}

        {/* Results */}
        {!isLoading && notes && (
          <>
            <div
              className={cn(
                "mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5",
                // fade in once data arrives
                "animate-in fade-in duration-300",
              )}
            >
              {notes.map((note) => (
                <NoteCard key={note.id} note={note} />
              ))}
            </div>

            {notes.length === 0 && (
              <p className="text-muted-foreground mt-10 text-center">
                No notes found{debounced ? ` for "${debounced}"` : ""}.
              </p>
            )}
          </>
        )}
      </div>
    </Layout>
  );
}
