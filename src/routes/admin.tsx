import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Shield, Check, X, Trash2, Plus, Users as UsersIcon, BookOpen, FileText, Clock } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth-context";
import * as Icons from "lucide-react";

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin panel — StudyHub" }] }),
  component: AdminPage,
});

function AdminPage() {
  const navigate = useNavigate();
  const { user, isAdmin, loading } = useAuth();
  const qc = useQueryClient();

  useEffect(() => {
    if (!loading && (!user || !isAdmin)) { toast.error("Admin only"); navigate({ to: "/" }); }
  }, [loading, user, isAdmin]);

  const { data: requests } = useQuery({
    queryKey: ["admin-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("contributor_requests")
        .select("*, profiles:user_id(display_name, avatar_url, email)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!isAdmin,
  });

  const { data: users } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*, user_roles(role)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    enabled: !!isAdmin,
  });

  const { data: subjects } = useQuery({
    queryKey: ["admin-subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("*, notes(count)").order("name");
      if (error) throw error;
      return data;
    },
    enabled: !!isAdmin,
  });

  const { data: notes } = useQuery({
    queryKey: ["admin-notes"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select("id, title, created_at, views, profiles:author_id(display_name), subjects(name, color)")
        .order("created_at", { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    },
    enabled: !!isAdmin,
  });

  const approve = async (req: any) => {
    const { error: e1 } = await supabase.from("contributor_requests").update({
      status: "approved", reviewed_by: user!.id, reviewed_at: new Date().toISOString(),
    }).eq("id", req.id);
    if (e1) { toast.error(e1.message); return; }
    const { error: e2 } = await supabase.from("user_roles").insert({ user_id: req.user_id, role: "contributor" });
    if (e2 && !e2.message.includes("duplicate")) { toast.error(e2.message); return; }
    toast.success("Contributor approved");
    qc.invalidateQueries({ queryKey: ["admin-requests"] });
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const reject = async (req: any) => {
    const { error } = await supabase.from("contributor_requests").update({
      status: "rejected", reviewed_by: user!.id, reviewed_at: new Date().toISOString(),
    }).eq("id", req.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Request rejected");
    qc.invalidateQueries({ queryKey: ["admin-requests"] });
  };

  const deleteNote = async (id: string) => {
    if (!confirm("Delete this note?")) return;
    const { error } = await supabase.from("notes").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Note deleted");
    qc.invalidateQueries({ queryKey: ["admin-notes"] });
  };

  const deleteSubject = async (id: string) => {
    if (!confirm("Delete this subject? All notes inside will be deleted too.")) return;
    const { error } = await supabase.from("subjects").delete().eq("id", id);
    if (error) { toast.error(error.message); return; }
    toast.success("Subject deleted");
    qc.invalidateQueries({ queryKey: ["admin-subjects"] });
  };

  const toggleRole = async (uid: string, role: "contributor" | "admin", has: boolean) => {
    if (has) {
      const { error } = await supabase.from("user_roles").delete().eq("user_id", uid).eq("role", role);
      if (error) { toast.error(error.message); return; }
    } else {
      const { error } = await supabase.from("user_roles").insert({ user_id: uid, role });
      if (error) { toast.error(error.message); return; }
    }
    toast.success("Role updated");
    qc.invalidateQueries({ queryKey: ["admin-users"] });
  };

  const pendingCount = requests?.filter((r: any) => r.status === "pending").length ?? 0;

  if (!isAdmin) return null;

  return (
    <Layout>
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 flex items-center justify-center rounded-xl bg-foreground text-background">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight">Admin panel</h1>
            <p className="text-muted-foreground text-xs sm:text-sm">Manage users, subjects, and content</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard icon={UsersIcon} label="Users" value={users?.length ?? 0} />
          <StatCard icon={BookOpen} label="Subjects" value={subjects?.length ?? 0} />
          <StatCard icon={FileText} label="Notes" value={notes?.length ?? 0} />
          <StatCard icon={Clock} label="Pending" value={pendingCount} highlight={pendingCount > 0} />
        </div>

        <Tabs defaultValue="requests" className="mt-8">
          <TabsList className="w-full sm:w-auto overflow-x-auto justify-start">
            <TabsTrigger value="requests">Requests {pendingCount > 0 && <span className="ml-1.5 px-1.5 py-0.5 text-[10px] rounded-full bg-brand text-brand-foreground">{pendingCount}</span>}</TabsTrigger>
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="subjects">Subjects</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
          </TabsList>

          {/* REQUESTS */}
          <TabsContent value="requests" className="mt-6 space-y-2">
            {requests?.length === 0 && <Card className="p-8 text-center text-muted-foreground">No requests</Card>}
            {requests?.map((r: any) => {
              const initials = (r.profiles?.display_name || "U").split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase();
              return (
                <Card key={r.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 shrink-0"><AvatarImage src={r.profiles?.avatar_url} /><AvatarFallback className="bg-foreground text-background text-xs">{initials}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium truncate">{r.profiles?.display_name}</span>
                        <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full capitalize ${r.status === "pending" ? "bg-accent text-accent-foreground" : r.status === "approved" ? "bg-highlight-green text-foreground" : "bg-highlight-pink text-foreground"}`}>{r.status}</span>
                      </div>
                      <div className="text-xs text-muted-foreground truncate">{r.profiles?.email}</div>
                      {r.message && <div className="text-xs mt-1 italic text-muted-foreground">"{r.message}"</div>}
                    </div>
                  </div>
                  {r.status === "pending" && (
                    <div className="mt-3 flex gap-2 sm:justify-end">
                      <Button size="sm" onClick={() => approve(r)} className="flex-1 sm:flex-initial"><Check className="h-4 w-4 mr-1" />Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => reject(r)} className="flex-1 sm:flex-initial"><X className="h-4 w-4 mr-1" />Reject</Button>
                    </div>
                  )}
                </Card>
              );
            })}
          </TabsContent>

          {/* USERS */}
          <TabsContent value="users" className="mt-6 space-y-2">
            {users?.map((u: any) => {
              const initials = (u.display_name || "U").split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase();
              const roles: string[] = (u.user_roles ?? []).map((r: any) => r.role);
              const isContrib = roles.includes("contributor");
              const isAdm = roles.includes("admin");
              return (
                <Card key={u.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <Avatar className="h-10 w-10 shrink-0"><AvatarImage src={u.avatar_url} /><AvatarFallback className="bg-foreground text-background text-xs">{initials}</AvatarFallback></Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium truncate">{u.display_name}</div>
                      <div className="text-xs text-muted-foreground truncate">{u.email}</div>
                      <div className="flex gap-1.5 mt-1.5 flex-wrap">
                        {roles.map((r) => <span key={r} className="text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-full bg-secondary tracking-wider">{r}</span>)}
                      </div>
                    </div>
                  </div>
                  <div className="mt-3 flex gap-2 flex-wrap">
                    <Button size="sm" variant={isContrib ? "outline" : "default"} onClick={() => toggleRole(u.id, "contributor", isContrib)} disabled={u.id === user?.id && isAdm} className="flex-1 sm:flex-initial text-xs">
                      {isContrib ? "Revoke contrib" : "Make contrib"}
                    </Button>
                    <Button size="sm" variant={isAdm ? "outline" : "default"} onClick={() => toggleRole(u.id, "admin", isAdm)} disabled={u.id === user?.id} className="flex-1 sm:flex-initial text-xs">
                      {isAdm ? "Revoke admin" : "Make admin"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </TabsContent>

          {/* SUBJECTS */}
          <TabsContent value="subjects" className="mt-6">
            <NewSubjectDialog onCreated={() => qc.invalidateQueries({ queryKey: ["admin-subjects"] })} />
            <div className="mt-4 space-y-2">
              {subjects?.map((s: any) => (
                <Card key={s.id} className="p-4 flex items-center gap-3">
                  <div className="h-9 w-9 rounded-lg shrink-0" style={{ background: `${s.color}25`, border: `1px solid ${s.color}40` }} />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{s.name}</div>
                    <div className="text-xs text-muted-foreground truncate">{s.notes?.[0]?.count ?? 0} notes · /{s.slug}</div>
                  </div>
                  <Button size="sm" variant="ghost" onClick={() => deleteSubject(s.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* NOTES */}
          <TabsContent value="notes" className="mt-6 space-y-2">
            {notes?.map((n: any) => (
              <Card key={n.id} className="p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap mb-1">
                    <span className="text-[10px] font-medium px-2 py-0.5 rounded-full" style={{ background: `${n.subjects?.color || "#6366f1"}20`, color: n.subjects?.color || "#6366f1" }}>{n.subjects?.name}</span>
                  </div>
                  <div className="font-medium truncate">{n.title}</div>
                  <div className="text-xs text-muted-foreground truncate">by {n.profiles?.display_name} · {n.views} views</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => deleteNote(n.id)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
              </Card>
            ))}
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}

function StatCard({ icon: Icon, label, value, highlight }: any) {
  return (
    <Card className={`p-4 sm:p-5 shadow-xs ${highlight ? "border-brand/40 bg-brand/5" : ""}`}>
      <Icon className="h-4 w-4 text-muted-foreground mb-2" />
      <div className="font-display text-2xl sm:text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-muted-foreground">{label}</div>
    </Card>
  );
}

function NewSubjectDialog({ onCreated }: { onCreated: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [desc, setDesc] = useState("");
  const [icon, setIcon] = useState("BookOpen");
  const [color, setColor] = useState("#6366f1");
  const [saving, setSaving] = useState(false);

  const create = async () => {
    if (!name.trim()) return;
    if (!slug.trim()) { toast.error("Slug দিতে হবে"); return; }
    setSaving(true);
    const finalSlug = slug.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const { error } = await supabase.from("subjects").insert({
      name: name.trim(), slug: finalSlug, description: desc, icon, color,
    });
    setSaving(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Subject created");
    setOpen(false); setName(""); setSlug(""); setDesc(""); onCreated();
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="rounded-full gap-2"><Plus className="h-4 w-4" />New subject</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold">New subject</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 pt-1">
          <div>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Subject name" className="h-11" />
          </div>
          <div className="flex items-center border rounded-lg overflow-hidden h-11 focus-within:ring-2 focus-within:ring-ring">
            <span className="px-3 text-muted-foreground text-sm bg-muted h-full flex items-center border-r">/</span>
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="url-slug" className="flex-1 px-3 text-sm bg-transparent outline-none" />
          </div>
          <div>
            <Input value={desc} onChange={(e) => setDesc(e.target.value)} placeholder="Short description" className="h-11" />
          </div>
          <div className="flex gap-3">
            <Input value={icon} onChange={(e) => setIcon(e.target.value)} placeholder="Icon (lucide)" className="h-11 flex-1" />
            <div className="flex items-center gap-2 border rounded-lg px-3 h-11 w-32">
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0 rounded" />
              <span className="text-xs text-muted-foreground font-mono">{color}</span>
            </div>
          </div>
          <Button onClick={create} disabled={saving} className="w-full h-11">
            {saving ? "Creating..." : "Create subject"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
