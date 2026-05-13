import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, useEffect, type FormEvent } from "react";
import { z } from "zod";
import { toast } from "sonner";
import {
  Plus,
  X,
  Upload,
  FileText,
  Loader2,
  ChevronDown,
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Code,
  Undo,
  Redo,
  Flame,
  Clock,
  Sparkles,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Wand2,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";
import { markdownToHtml } from "@/lib/markdownToHtml";

export const Route = createFileRoute("/notes/new")({
  validateSearch: z.object({
    suggestion_id: z.string().optional(),
    subject_id: z.string().optional(),
    title: z.string().optional(),
    category: z.string().optional(),
  }),
  component: NewNotePage,
});

const schema = z.object({
  title: z.string().trim().min(3, "Title too short").max(200),
  subject_id: z.string().uuid("Pick a subject"),
  content: z.string().trim().min(10, "Content too short").max(50000),
  summary: z.string().trim().max(500).optional(),
});

type CategoryKey =
  | "important_topics"
  | "past_questions"
  | "probable"
  | "syllabus"
  | "tips"
  | "mistakes";

const CATEGORIES = [
  {
    key: "important_topics" as CategoryKey,
    bn: "গুরুত্বপূর্ণ বিষয়",
    icon: <Flame className="h-3.5 w-3.5" />,
    color: "#dc2626",
    bg: "#fff5f5",
    border: "#fecaca",
  },
  {
    key: "past_questions" as CategoryKey,
    bn: "বিগত বছরের প্রশ্ন",
    icon: <Clock className="h-3.5 w-3.5" />,
    color: "#7c3aed",
    bg: "#f5f3ff",
    border: "#ddd6fe",
  },
  {
    key: "probable" as CategoryKey,
    bn: "সম্ভাব্য প্রশ্ন",
    icon: <Sparkles className="h-3.5 w-3.5" />,
    color: "#d97706",
    bg: "#fffbeb",
    border: "#fde68a",
  },
  {
    key: "syllabus" as CategoryKey,
    bn: "সংক্ষিপ্ত সিলেবাস",
    icon: <BookOpen className="h-3.5 w-3.5" />,
    color: "#059669",
    bg: "#f0fdf4",
    border: "#a7f3d0",
  },
  {
    key: "tips" as CategoryKey,
    bn: "টিপস ও কৌশল",
    icon: <Lightbulb className="h-3.5 w-3.5" />,
    color: "#0284c7",
    bg: "#f0f9ff",
    border: "#bae6fd",
  },
  {
    key: "mistakes" as CategoryKey,
    bn: "সাধারণ ভুল",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
    color: "#9f1239",
    bg: "#fff1f2",
    border: "#fecdd3",
  },
];

interface UploadedFile {
  url: string;
  name: string;
  type: string;
  size: number;
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<h1[^>]*>/gi, "# ")
    .replace(/<h2[^>]*>/gi, "## ")
    .replace(/<h3[^>]*>/gi, "### ")
    .replace(/<\/h[1-6]>/gi, "\n\n")
    .replace(/<strong[^>]*>/gi, "**")
    .replace(/<\/strong>/gi, "**")
    .replace(/<em[^>]*>/gi, "*")
    .replace(/<\/em>/gi, "*")
    .replace(/<code[^>]*>/gi, "`")
    .replace(/<\/code>/gi, "`")
    .replace(/<blockquote[^>]*>/gi, "> ")
    .replace(/<\/blockquote>/gi, "\n\n")
    .replace(/<li[^>]*>/gi, "- ")
    .replace(/<\/li>/gi, "\n")
    .replace(/<\/ul>|<\/ol>/gi, "\n")
    .replace(/<p[^>]*>/gi, "")
    .replace(/<\/p>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ─── Toolbar Button ───────────────────────────────────────────────────────────
function ToolBtn({
  onClick,
  active,
  disabled,
  title,
  children,
  dark = false,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
  dark?: boolean;
}) {
  if (dark) {
    return (
      <button
        type="button"
        title={title}
        onClick={onClick}
        disabled={disabled}
        className={`h-7 w-7 flex items-center justify-center rounded transition-colors
          ${active ? "bg-white text-gray-900" : "text-white/75 hover:text-white hover:bg-white/20"}
          ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
      >
        {children}
      </button>
    );
  }
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`h-7 w-7 flex items-center justify-center rounded-md transition-colors
        ${active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted"}
        ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  );
}

// ─── Inline Editor Toolbar ────────────────────────────────────────────────────
function EditorToolbar({
  editor,
  onAiFormat,
  isFormatting,
}: {
  editor: ReturnType<typeof useEditor>;
  onAiFormat: () => void;
  isFormatting: boolean;
}) {
  if (!editor) return null;

  return (
    // FIX: onMouseDown preventDefault — toolbar-এ click করলে editor focus/selection হারায় না
    <div
      onMouseDown={(e) => e.preventDefault()}
      className="flex items-center gap-0.5 px-2 py-1.5 bg-muted/30 flex-wrap"
    >
      {/* Inline formatting */}
      <ToolBtn
        title="Bold (Ctrl+B)"
        onClick={() => editor.chain().focus().toggleBold().run()}
        active={editor.isActive("bold")}
      >
        <Bold className="h-3.5 w-3.5" />
      </ToolBtn>
      <ToolBtn
        title="Italic (Ctrl+I)"
        onClick={() => editor.chain().focus().toggleItalic().run()}
        active={editor.isActive("italic")}
      >
        <Italic className="h-3.5 w-3.5" />
      </ToolBtn>
      <ToolBtn
        title="Code"
        onClick={() => editor.chain().focus().toggleCode().run()}
        active={editor.isActive("code")}
      >
        <Code className="h-3.5 w-3.5" />
      </ToolBtn>

      <div className="w-px h-4 bg-border mx-0.5" />

      <ToolBtn
        title="Heading 1"
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        active={editor.isActive("heading", { level: 1 })}
      >
        <span className="text-[10px] font-bold font-mono">H1</span>
      </ToolBtn>
      <ToolBtn
        title="Heading 2"
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        active={editor.isActive("heading", { level: 2 })}
      >
        <span className="text-[10px] font-bold font-mono">H2</span>
      </ToolBtn>
      <ToolBtn
        title="Heading 3"
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        active={editor.isActive("heading", { level: 3 })}
      >
        <span className="text-[10px] font-bold font-mono">H3</span>
      </ToolBtn>

      <div className="w-px h-4 bg-border mx-0.5" />

      {/* Lists */}
      <ToolBtn
        title="Bullet list"
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        active={editor.isActive("bulletList")}
      >
        <List className="h-3.5 w-3.5" />
      </ToolBtn>
      <ToolBtn
        title="Numbered list"
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        active={editor.isActive("orderedList")}
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </ToolBtn>
      <ToolBtn
        title="Blockquote"
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        active={editor.isActive("blockquote")}
      >
        <Quote className="h-3.5 w-3.5" />
      </ToolBtn>

      <div className="w-px h-4 bg-border mx-0.5" />

      {/* Undo / Redo */}
      <ToolBtn
        title="Undo"
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().undo()}
      >
        <Undo className="h-3.5 w-3.5" />
      </ToolBtn>
      <ToolBtn
        title="Redo"
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().redo()}
      >
        <Redo className="h-3.5 w-3.5" />
      </ToolBtn>

      <div className="flex-1" />

      {/* ── AI Format Button ── */}
      <button
        type="button"
        onClick={onAiFormat}
        disabled={isFormatting}
        title="AI দিয়ে পুরো note format করো"
        className={`
          relative flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-semibold
          transition-all duration-200 select-none overflow-hidden
          ${
            isFormatting
              ? "opacity-60 cursor-not-allowed bg-muted text-muted-foreground border border-border"
              : "text-white shadow-md active:scale-95 border-0"
          }
        `}
        style={
          isFormatting
            ? {}
            : {
                background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 50%, #a855f7 100%)",
                boxShadow: "0 2px 12px rgba(139, 92, 246, 0.4)",
              }
        }
      >
        {/* shine overlay */}
        {!isFormatting && (
          <span
            className="absolute inset-0 opacity-20"
            style={{
              background:
                "linear-gradient(105deg, transparent 40%, rgba(255,255,255,0.6) 50%, transparent 60%)",
            }}
          />
        )}
        {isFormatting ? (
          <>
            <Loader2 className="h-3 w-3 animate-spin shrink-0" />
            <span className="hidden sm:inline">Formatting…</span>
          </>
        ) : (
          <>
            <Wand2 className="h-3 w-3 shrink-0" />
            <span className="hidden sm:inline">AI Format</span>
            <span className="sm:hidden">AI</span>
          </>
        )}
      </button>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
function NewNotePage() {
  const navigate = useNavigate();
  const { user, isContributor, loading } = useAuth();
  const search = useSearch({ from: "/notes/new" });

  const [title, setTitle] = useState(search.title ?? "");
  const [subjectId, setSubjectId] = useState(search.subject_id ?? "");
  const [summary, setSummary] = useState("");
  const [bullets, setBullets] = useState<string[]>([]);
  const [bulletInput, setBulletInput] = useState("");
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showBullets, setShowBullets] = useState(false);
  const [suggestionCategory, setSuggestionCategory] = useState<CategoryKey | undefined>(
    search.category as CategoryKey | undefined,
  );
  const [isFormatting, setIsFormatting] = useState(false);

  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
    if (!loading && user && !isContributor) {
      toast.error("Only approved contributors can post notes");
      navigate({ to: "/" });
    }
  }, [loading, user, isContributor]);

  const { data: subjects } = useQuery({
    queryKey: ["subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
      }),
      Placeholder.configure({
        placeholder:
          "এখানে লিখতে শুরু করো…\n\nTip: যেকোনো text select করলে উপরে formatting menu আসবে।",
      }),
      Typography,
    ],
    editorProps: {
      attributes: {
        class:
          "outline-none min-h-[360px] px-4 sm:px-5 py-5 text-base leading-[1.85] [&>h1]:font-display [&>h1]:text-2xl [&>h1]:font-bold [&>h1]:mt-8 [&>h1]:mb-3 [&>h2]:font-display [&>h2]:text-xl [&>h2]:font-semibold [&>h2]:mt-6 [&>h2]:mb-2 [&>h3]:font-display [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mt-5 [&>h3]:mb-2 [&>p]:my-3 [&>ul]:my-3 [&>ul]:pl-5 [&>ul]:list-disc [&>ul>li]:my-1 [&>ol]:my-3 [&>ol]:pl-5 [&>ol]:list-decimal [&>ol>li]:my-1 [&>blockquote]:border-l-2 [&>blockquote]:border-muted-foreground/40 [&>blockquote]:pl-5 [&>blockquote]:italic [&>blockquote]:text-muted-foreground [&>blockquote]:my-4 [&>pre]:bg-muted [&>pre]:rounded-lg [&>pre]:p-4 [&>pre]:text-sm [&>pre]:font-mono [&>pre]:my-4 [&>code]:bg-muted [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:rounded [&>code]:text-sm [&>code]:font-mono",
      },
    },
  });

  // ─── AI Format ───────────────────────────────────────────────────────────
  const handleAiFormat = async () => {
    if (!editor || !user) return;
    const plainText = htmlToPlainText(editor.getHTML()).trim();
    if (plainText.length < 10) {
      toast.error("কিছু লেখো আগে!");
      return;
    }

    setIsFormatting(true);
    const loadingToast = toast.loading("AI formatting করছে…");

    try {
      const { data, error } = await supabase.functions.invoke("ai-format", {
        body: { text: plainText, userId: user.id },
      });

      toast.dismiss(loadingToast);
      if (error) throw new Error(error.message);
      if (data?.error) throw new Error(data.error);

      const html = markdownToHtml(data.markdown);
      editor.commands.setContent(html, true);
      editor.commands.focus("end");
      toast.success("Format হয়ে গেছে! ✨", { duration: 2000 });
    } catch (err: unknown) {
      toast.dismiss(loadingToast);
      toast.error(err instanceof Error ? err.message : "কিছু একটা সমস্যা হয়েছে");
    } finally {
      setIsFormatting(false);
    }
  };

  const wordCount = editor
    ? htmlToPlainText(editor.getHTML()).trim().split(/\s+/).filter(Boolean).length
    : 0;
  const plainContent = editor ? htmlToPlainText(editor.getHTML()) : "";
  const readTime = Math.max(1, Math.ceil(wordCount / 200));
  const progress = [title.length >= 3, !!subjectId, plainContent.length >= 10].filter(
    Boolean,
  ).length;

  const uploadFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const list = e.target.files;
    if (!list || !user) return;
    setUploading(true);
    const uploaded: UploadedFile[] = [];
    for (const file of Array.from(list)) {
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^\w.-]/g, "_")}`;
      const { error } = await supabase.storage.from("note-files").upload(path, file);
      if (error) {
        toast.error(`${file.name}: ${error.message}`);
        continue;
      }
      const { data } = supabase.storage.from("note-files").getPublicUrl(path);
      uploaded.push({ url: data.publicUrl, name: file.name, type: file.type, size: file.size });
    }
    setFiles((p) => [...p, ...uploaded]);
    setUploading(false);
    e.target.value = "";
  };

  const addBullet = () => {
    const v = bulletInput.trim();
    if (!v) return;
    setBullets((p) => [...p, v]);
    setBulletInput("");
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !editor) return;
    const r = schema.safeParse({
      title,
      subject_id: subjectId,
      content: plainContent,
      summary: summary || undefined,
    });
    if (!r.success) {
      toast.error(r.error.issues[0].message);
      return;
    }
    setSaving(true);

    const { data: note, error } = await supabase
      .from("notes")
      .insert({
        title: r.data.title,
        subject_id: r.data.subject_id,
        content: r.data.content,
        summary: r.data.summary,
        bullet_points: bullets.length > 0 ? bullets : null,
        author_id: user.id,
        word_count: wordCount,
        reading_time: readTime,
        suggestion_category: suggestionCategory ?? null,
      })
      .select()
      .single();

    if (error || !note) {
      setSaving(false);
      toast.error(error?.message || "Failed");
      return;
    }

    if (files.length > 0) {
      await supabase.from("note_files").insert(
        files.map((f) => ({
          note_id: note.id,
          file_url: f.url,
          file_name: f.name,
          file_type: f.type,
          file_size: f.size,
        })),
      );
    }

    setSaving(false);
    toast.success("Published!");
    navigate({ to: "/notes/$noteId", params: { noteId: note.id } });
  };

  const selectedCat = CATEGORIES.find((c) => c.key === suggestionCategory);

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-6 sm:py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 sm:mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold">Write a note</h1>
            <p className="text-muted-foreground text-sm mt-1">
              Share your study notes with the community
            </p>
          </div>
          <div className="hidden sm:flex gap-1">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className={`h-1 w-5 rounded-full transition-all duration-300 ${progress >= n ? "bg-foreground" : "bg-muted"}`}
              />
            ))}
          </div>
        </div>

        <form onSubmit={submit} className="space-y-5 sm:space-y-6">
          {/* Title */}
          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Newton's Laws of Motion"
              className="mt-1.5 h-11 sm:h-12 text-base"
              required
            />
          </div>

          {/* Subject */}
          <div>
            <Label>Subject</Label>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger className="mt-1.5 h-11 sm:h-12">
                <SelectValue placeholder="Choose a subject" />
              </SelectTrigger>
              <SelectContent>
                {subjects?.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Suggestion category */}
          <div>
            <Label>
              Suggestion type
              <span className="ml-2 text-muted-foreground font-normal text-xs">(optional)</span>
            </Label>
            <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() =>
                    setSuggestionCategory(suggestionCategory === c.key ? undefined : c.key)
                  }
                  className="flex items-center gap-2 px-3 py-2.5 rounded-full border text-xs font-medium transition-all text-left"
                  style={
                    suggestionCategory === c.key
                      ? { borderColor: c.color, background: c.bg, color: c.color }
                      : { borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }
                  }
                >
                  <span style={{ color: suggestionCategory === c.key ? c.color : undefined }}>
                    {c.icon}
                  </span>
                  {c.bn}
                </button>
              ))}
            </div>
            {selectedCat && (
              <p className="mt-2 text-xs text-muted-foreground">
                এই note টা suggestions page এ{" "}
                <span className="font-semibold" style={{ color: selectedCat.color }}>
                  {selectedCat.bn}
                </span>{" "}
                section এ দেখাবে।
              </p>
            )}
          </div>

          {/* Summary */}
          <div>
            <Label htmlFor="summary">
              Summary <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <textarea
              id="summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="Brief overview shown below the title…"
              rows={2}
              className="mt-1.5 w-full px-3 py-2.5 text-sm rounded-md border bg-transparent outline-none resize-none focus:ring-1 focus:ring-foreground/20 placeholder:text-muted-foreground/50 leading-relaxed"
            />
          </div>

          {/* ─── Editor ─────────────────────────────────────────────────────── */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <Label>Content</Label>
              <span className="text-[10px] text-muted-foreground hidden sm:block">
                Text select করলে formatting menu আসবে
              </span>
            </div>
            <div className="rounded-xl border focus-within:ring-1 focus-within:ring-foreground/20 transition-shadow">
              {/* FIX: sticky wrapper-এও onMouseDown prevent করো */}
              <div
                className="sticky top-14 z-10 bg-background rounded-t-xl border-b"
                onMouseDown={(e) => e.preventDefault()}
              >
                <EditorToolbar
                  editor={editor}
                  onAiFormat={handleAiFormat}
                  isFormatting={isFormatting}
                />
              </div>
              <EditorContent editor={editor} />
              {/* Footer */}
              <div className="flex items-center justify-between px-3 sm:px-4 py-2 border-t bg-muted/20 text-xs text-muted-foreground">
                <span>
                  {isFormatting ? (
                    <span className="flex items-center gap-1">
                      <Loader2 className="h-3 w-3 animate-spin" />
                      AI formatting…
                    </span>
                  ) : (
                    <span className="hidden sm:inline">Text select করো → bubble menu দেখবে</span>
                  )}
                </span>
                <span>
                  {wordCount}w · {readTime}m read
                </span>
              </div>
            </div>
          </div>

          {/* Key takeaways */}
          <div className="rounded-xl border overflow-hidden">
            <button
              type="button"
              onClick={() => setShowBullets(!showBullets)}
              className="w-full flex items-center justify-between px-4 py-3.5 text-sm font-medium hover:bg-muted/40 transition-colors"
            >
              <span>
                Key takeaways
                <span className="ml-2 font-normal text-muted-foreground text-xs">(optional)</span>
                {bullets.length > 0 && (
                  <span className="ml-2 text-xs text-muted-foreground">{bullets.length} added</span>
                )}
              </span>
              <ChevronDown
                className={`h-4 w-4 text-muted-foreground transition-transform duration-200 ${showBullets ? "rotate-180" : ""}`}
              />
            </button>
            {showBullets && (
              <div className="px-4 pb-4 border-t pt-4 space-y-3">
                <div className="flex gap-2">
                  <Input
                    value={bulletInput}
                    onChange={(e) => setBulletInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addBullet();
                      }
                    }}
                    placeholder="Add a key point and press Enter…"
                    className="h-9 text-sm"
                  />
                  <Button
                    type="button"
                    onClick={addBullet}
                    variant="outline"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
                {bullets.length > 0 && (
                  <ul className="space-y-2">
                    {bullets.map((b, i) => (
                      <li
                        key={i}
                        className="group flex items-start gap-2.5 rounded-lg border bg-muted/20 px-4 py-2.5 text-sm"
                      >
                        <span className="mt-2 h-1.5 w-1.5 rounded-full bg-foreground shrink-0" />
                        <span className="flex-1 leading-relaxed">{b}</span>
                        <button
                          type="button"
                          onClick={() => setBullets((p) => p.filter((_, j) => j !== i))}
                          className="opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3.5 w-3.5 text-muted-foreground hover:text-foreground" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>

          {/* File upload */}
          <div>
            <Label>
              Attachments <span className="text-muted-foreground font-normal">(optional)</span>
            </Label>
            <label className="mt-1.5 flex items-center gap-3 rounded-xl border-2 border-dashed px-5 py-4 cursor-pointer text-muted-foreground hover:text-foreground hover:border-foreground/30 transition-colors">
              {uploading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Upload className="h-5 w-5" />
              )}
              <div>
                <div className="text-sm font-medium">
                  {uploading ? "Uploading…" : "Click to upload files"}
                </div>
                <div className="text-xs opacity-60">PDFs, images, documents</div>
              </div>
              <input
                type="file"
                multiple
                onChange={uploadFiles}
                className="hidden"
                disabled={uploading}
              />
            </label>
            {files.length > 0 && (
              <ul className="mt-2 space-y-2">
                {files.map((f, i) => (
                  <li key={i} className="group flex items-center gap-3 rounded-xl border px-4 py-3">
                    <div className="h-8 w-8 rounded-lg bg-muted flex items-center justify-center shrink-0">
                      <FileText className="h-4 w-4 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{f.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {(f.size / 1024).toFixed(0)} KB
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}
                      className="opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button type="button" variant="outline" onClick={() => navigate({ to: "/" })}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving || progress < 3}
              className="bg-foreground text-background hover:bg-foreground/90 min-w-[120px] sm:min-w-[140px]"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Publishing…
                </>
              ) : (
                "Publish note"
              )}
            </Button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
