import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { Plus, FileText, Eye } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/my-notes")({
  head: () => ({ meta: [{ title: "My notes — StudyHub" }] }),
  component: MyNotesPage,
});

function MyNotesPage() {
  const navigate = useNavigate();
  const { user, loading, isContributor } = useAuth();

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user]);

  const { data: notes } = useQuery({
    queryKey: ["my-notes", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("notes")
        .select("*, subjects(name, color)")
        .eq("author_id", user.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!user,
  });

  return (
    <Layout>
      <div className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="font-display text-4xl font-bold">My notes</h1>
            <p className="text-muted-foreground mt-1">{notes?.length ?? 0} {notes?.length === 1 ? "note" : "notes"}</p>
          </div>
          {isContributor && (
            <Button asChild className="bg-foreground text-background hover:bg-foreground/90"><Link to="/notes/new"><Plus className="h-4 w-4 mr-1.5" />New note</Link></Button>
          )}
        </div>

        {notes?.length === 0 && (
          <Card className="mt-10 p-12 text-center">
            <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
            <p className="text-muted-foreground">You haven't written any notes yet.</p>
            {isContributor && <Button asChild className="mt-4 bg-foreground"><Link to="/notes/new">Write your first note</Link></Button>}
            {!isContributor && <p className="text-sm text-muted-foreground mt-3">Your contributor request is pending admin approval.</p>}
          </Card>
        )}

        <div className="mt-6 space-y-3">
          {notes?.map((n: any) => (
            <Link key={n.id} to="/notes/$noteId" params={{ noteId: n.id }}
              className="block rounded-xl border bg-card p-5 hover:shadow-card transition-all">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium px-2 py-0.5 rounded-full" style={{ background: `${n.subjects?.color || "#6366f1"}20`, color: n.subjects?.color || "#6366f1" }}>{n.subjects?.name}</span>
                <span className="text-xs text-muted-foreground">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</span>
                <span className="ml-auto flex items-center gap-1 text-xs text-muted-foreground"><Eye className="h-3 w-3" />{n.views}</span>
              </div>
              <h3 className="mt-2 font-display text-lg font-semibold">{n.title}</h3>
              {n.summary && <p className="text-sm text-muted-foreground line-clamp-1 mt-1">{n.summary}</p>}
            </Link>
          ))}
        </div>
      </div>
    </Layout>
  );
}
