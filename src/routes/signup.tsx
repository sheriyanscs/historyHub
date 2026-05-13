import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { z } from "zod";
import { toast } from "sonner";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth-context";

const schema = z.object({
  display_name: z.string().trim().min(2, "Name too short").max(60),
  email: z.string().trim().email().max(255),
  password: z.string().min(6, "Password must be 6+ chars").max(72),
});

export const Route = createFileRoute("/signup")({
  head: () => ({ meta: [{ title: "Sign up — StudyHub" }] }),
  component: SignupPage,
});

function SignupPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [contributor, setContributor] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) navigate({ to: "/" });
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = schema.safeParse({ display_name: name, email, password });
    if (!r.success) {
      toast.error(r.error.issues[0].message);
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: r.data.email,
      password: r.data.password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: { display_name: r.data.display_name, wants_contributor: contributor },
      },
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success(
      contributor ? "Account created! Contributor request submitted." : "Account created!",
    );
    navigate({ to: "/" });
  };

  return (
    <Layout hideFooter>
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4 bg-paper py-12">
        <Card className="w-full max-w-md p-8 shadow-card">
          <h1 className="font-display text-3xl font-bold">Create account</h1>
          <p className="text-muted-foreground mt-1">Join HistoryHub for free</p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="name">Display name</Label>
              <Input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1.5 h-11"
                required
              />
            </div>
            <div>
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 h-11"
                required
              />
            </div>
            <div>
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 h-11"
                required
              />
            </div>
            <div className="flex items-start gap-3 rounded-xl border bg-muted/30 p-4">
              <Checkbox
                id="contrib"
                checked={contributor}
                onCheckedChange={(v) => setContributor(!!v)}
                className="mt-0.5"
              />
              <div>
                <Label htmlFor="contrib" className="cursor-pointer font-medium">
                  Apply to be a contributor
                </Label>
                <p className="text-xs text-muted-foreground mt-1">
                  Contributors can post notes after admin approval. You can post articles, share
                  PDFs, and more.
                </p>
              </div>
            </div>
            <Button
              type="submit"
              disabled={loading}
              className="w-full h-11 bg-foreground text-background hover:bg-foreground/90"
            >
              {loading ? "Creating..." : "Create account"}
            </Button>
          </form>
          <p className="mt-6 text-sm text-center text-muted-foreground">
            Already have one?{" "}
            <Link to="/login" className="text-brand font-medium hover:underline">
              Log in
            </Link>
          </p>
        </Card>
      </div>
    </Layout>
  );
}
