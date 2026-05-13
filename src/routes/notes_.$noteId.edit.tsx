import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, type FormEvent } from "react";
import { toast } from "sonner";
import {
  Loader2,
  ArrowLeft,
  Plus,
  X,
  Upload,
  FileText,
  Bold,
  Italic,
  Code,
  List,
  ListOrdered,
  Quote,
  Undo,
  Redo,
  ChevronDown,
} from "lucide-react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/notes_/$noteId/edit")({
  component: EditNotePage,
});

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

function plainTextToHtml(text: string): string {
  if (!text) return "";
  return text
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`(.+?)`/g, "<code>$1</code>")
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>")
    .replace(/^> (.+)$/gm, "<blockquote>$1</blockquote>")
    .replace(/\n\n/g, "</p><p>")
    .replace(/^(?!<[hup]|<bl)(.+)$/gm, "<p>$1</p>")
    .replace(/<p><\/p>/g, "");
}

function ToolBtn({
  onClick,
  active,
  disabled,
  title,
  children,
}: {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      disabled={disabled}
      className={`h-8 w-8 flex items-center justify-center rounded-md transition-colors text-sm
        ${active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted"}
        ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  );
}

interface UploadedFile {
  url: string;
  name: string;
  type: string;
  size: number;
}

function EditNotePage() {
  const { noteId } = Route.useParams();
  const navigate = useNavigate();
  const { user, isAdmin, loading: authLoading } = useAuth();

  const [title, setTitle] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [summary, setSummary] = useState("");
  const [bullets, setBullets] = useState<string[]>([]);
  const [bulletInput, setBulletInput] = useState("");
  const [showBullets, setShowBullets] = useState(false);
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();
  const [editorReady, setEditorReady] = useState(false);

  const { data: subjects } = useQuery({
    queryKey: ["subjects"],
    queryFn: async () => {
      const { data, error } = await supabase.from("subjects").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: note, isLoading } = useQuery({
    queryKey: ["note-edit", noteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select("*, note_files(*)")
        .eq("id", noteId)
        .maybeSingle();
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
      Placeholder.configure({ placeholder: "Start writing your note…" }),
      Typography,
    ],
    editorProps: {
      attributes: {
        class:
          "outline-none min-h-[360px] px-5 py-5 text-base leading-[1.85] [&>h1]:font-display [&>h1]:text-2xl [&>h1]:font-bold [&>h1]:mt-8 [&>h1]:mb-3 [&>h1]:tracking-tight [&>h2]:font-display [&>h2]:text-xl [&>h2]:font-semibold [&>h2]:mt-6 [&>h2]:mb-2 [&>h3]:font-display [&>h3]:text-lg [&>h3]:font-semibold [&>h3]:mt-5 [&>h3]:mb-2 [&>p]:my-3 [&>p]:leading-[1.85] [&>ul]:my-3 [&>ul]:pl-5 [&>ul]:list-disc [&>ul>li]:my-1 [&>ol]:my-3 [&>ol]:pl-5 [&>ol]:list-decimal [&>ol>li]:my-1 [&>blockquote]:border-l-2 [&>blockquote]:border-muted-foreground/40 [&>blockquote]:pl-5 [&>blockquote]:italic [&>blockquote]:text-muted-foreground [&>blockquote]:my-4 [&>pre]:bg-muted [&>pre]:rounded-lg [&>pre]:p-4 [&>pre]:text-sm [&>pre]:font-mono [&>pre]:my-4 [&>code]:bg-muted [&>code]:px-1.5 [&>code]:py-0.5 [&>code]:rounded [&>code]:text-sm [&>code]:font-mono",
      },
    },
  });

  // Populate fields once note loads
  useEffect(() => {
    if (!note || !editor) return;
    if (editorReady) return;

    setTitle(note.title);
    setSubjectId(note.subject_id || "");
    setSummary(note.summary || "");
    setBullets(note.bullet_points || []);
    if (note.bullet_points?.length > 0) setShowBullets(true);

    const html = plainTextToHtml(note.content || "");
    editor.commands.setContent(html);
    setEditorReady(true);

    const noteFiles = (note as any).note_files;
    console.log("note_files raw:", noteFiles);

    if (Array.isArray(noteFiles) && noteFiles.length > 0) {
      setFiles(
        noteFiles.map((f: any) => ({
          url: f.file_url,
          name: f.file_name,
          type: f.file_type,
          size: f.file_size ?? 0,
        })),
      );
    }
  }, [note, editor, editorReady]);

  useEffect(() => {
    if (authLoading || !note) return;
    if (!user) {
      toast.error("Please log in");
      navigate({ to: "/login" });
      return;
    }
    if (note.author_id !== user.id && !isAdmin) {
      toast.error("Not allowed");
      navigate({ to: "/notes/$noteId", params: { noteId } });
    }
  }, [note, user, isAdmin, authLoading, navigate, noteId]);

  const wordCount = editor
    ? htmlToPlainText(editor.getHTML()).trim().split(/\s+/).filter(Boolean).length
    : 0;
  const readTime = Math.max(1, Math.ceil(wordCount / 200));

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
    setSaving(true);
    const plainContent = htmlToPlainText(editor.getHTML());

    const { error } = await supabase
      .from("notes")
      .update({
        title,
        subject_id: subjectId || undefined,
        content: plainContent,
        summary: summary || null,
        bullet_points: bullets.length > 0 ? bullets : null,
        word_count: wordCount,
        reading_time: readTime,
        updated_at: new Date().toISOString(),
      })
      .eq("id", noteId);

    if (error) {
      setSaving(false);
      toast.error(error.message);
      return;
    }

    // Replace note_files
    await supabase.from("note_files").delete().eq("note_id", noteId);
    if (files.length > 0) {
      await supabase.from("note_files").insert(
        files.map((f) => ({
          note_id: noteId,
          file_url: f.url,
          file_name: f.name,
          file_type: f.type,
          file_size: f.size,
        })),
      );
    }

    setSaving(false);
    toast.success("Note updated");
    await queryClient.invalidateQueries({ queryKey: ["note", noteId] });
    await queryClient.invalidateQueries({ queryKey: ["note-edit", noteId] });
    await queryClient.invalidateQueries({ queryKey: ["subject-notes"] });
    navigate({ to: "/notes/$noteId", params: { noteId } });
  };

  if (isLoading || authLoading) {
    return (
      <Layout>
        <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin inline" />
        </div>
      </Layout>
    );
  }
  if (!note) {
    return (
      <Layout>
        <div className="mx-auto max-w-3xl px-4 py-20 text-center text-muted-foreground">
          Note not found
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-10">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <button
              onClick={() => navigate({ to: "/notes/$noteId", params: { noteId } })}
              className="inline-flex items-center gap-1 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors mb-3"
            >
              <ArrowLeft className="h-3 w-3" /> Back to note
            </button>
            <h1 className="font-display text-3xl font-bold">Edit note</h1>
          </div>
        </div>

        <form onSubmit={submit} className="space-y-6">
          {/* Title */}
          <div>
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1.5 h-12 text-base"
              required
            />
          </div>

          {/* Subject */}
          <div>
            <Label>Subject</Label>
            <Select value={subjectId} onValueChange={setSubjectId}>
              <SelectTrigger className="mt-1.5 h-12">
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

          {/* Tiptap editor */}
          <div>
            <Label>Content</Label>
            <div className="mt-1.5 rounded-xl border overflow-hidden">
              <div className="flex items-center gap-0.5 px-3 py-2 border-b bg-muted/30 flex-wrap">
                <ToolBtn
                  title="Bold"
                  onClick={() => editor?.chain().focus().toggleBold().run()}
                  active={editor?.isActive("bold")}
                >
                  <Bold className="h-3.5 w-3.5" />
                </ToolBtn>
                <ToolBtn
                  title="Italic"
                  onClick={() => editor?.chain().focus().toggleItalic().run()}
                  active={editor?.isActive("italic")}
                >
                  <Italic className="h-3.5 w-3.5" />
                </ToolBtn>
                <ToolBtn
                  title="Inline code"
                  onClick={() => editor?.chain().focus().toggleCode().run()}
                  active={editor?.isActive("code")}
                >
                  <Code className="h-3.5 w-3.5" />
                </ToolBtn>
                <div className="w-px h-4 bg-border mx-1" />
                <ToolBtn
                  title="Heading 1"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
                  active={editor?.isActive("heading", { level: 1 })}
                >
                  <span className="text-[11px] font-bold font-mono">H1</span>
                </ToolBtn>
                <ToolBtn
                  title="Heading 2"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
                  active={editor?.isActive("heading", { level: 2 })}
                >
                  <span className="text-[11px] font-bold font-mono">H2</span>
                </ToolBtn>
                <ToolBtn
                  title="Heading 3"
                  onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()}
                  active={editor?.isActive("heading", { level: 3 })}
                >
                  <span className="text-[11px] font-bold font-mono">H3</span>
                </ToolBtn>
                <div className="w-px h-4 bg-border mx-1" />
                <ToolBtn
                  title="Bullet list"
                  onClick={() => editor?.chain().focus().toggleBulletList().run()}
                  active={editor?.isActive("bulletList")}
                >
                  <List className="h-3.5 w-3.5" />
                </ToolBtn>
                <ToolBtn
                  title="Numbered list"
                  onClick={() => editor?.chain().focus().toggleOrderedList().run()}
                  active={editor?.isActive("orderedList")}
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                </ToolBtn>
                <ToolBtn
                  title="Blockquote"
                  onClick={() => editor?.chain().focus().toggleBlockquote().run()}
                  active={editor?.isActive("blockquote")}
                >
                  <Quote className="h-3.5 w-3.5" />
                </ToolBtn>
                <div className="flex-1" />
                <ToolBtn
                  title="Undo"
                  onClick={() => editor?.chain().focus().undo().run()}
                  disabled={!editor?.can().undo()}
                >
                  <Undo className="h-3.5 w-3.5" />
                </ToolBtn>
                <ToolBtn
                  title="Redo"
                  onClick={() => editor?.chain().focus().redo().run()}
                  disabled={!editor?.can().redo()}
                >
                  <Redo className="h-3.5 w-3.5" />
                </ToolBtn>
              </div>
              <EditorContent editor={editor} />
              <div className="flex items-center justify-between px-4 py-2 border-t bg-muted/20 text-xs text-muted-foreground">
                <span>WYSIWYG · what you see is what readers get</span>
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
                  <li key={i} className="flex items-center gap-3 rounded-xl border px-4 py-3">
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
                      className="text-muted-foreground hover:text-destructive transition-colors shrink-0"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pt-4 border-t">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate({ to: "/notes/$noteId", params: { noteId } })}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={saving}
              className="bg-foreground text-background hover:bg-foreground/90 min-w-[140px]"
            >
              {saving ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Saving…
                </>
              ) : (
                "Save changes"
              )}
            </Button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
