import React, { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { useAuth } from "@/lib/auth-context";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  X,
  ChevronDown,
  ChevronUp,
  Flame,
  Clock,
  Sparkles,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Trash2,
  Pencil,
  Bold,
  Italic,
  List,
  ListOrdered,
  Quote,
  Code,
  Undo,
  Redo,
  FileText,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Typography from "@tiptap/extension-typography";

export const Route = createFileRoute("/suggestions")({
  component: SuggestionsPage,
});

// ─── Types ────────────────────────────────────────────────────────────────────
type CategoryKey =
  | "important_topics"
  | "past_questions"
  | "probable"
  | "syllabus"
  | "tips"
  | "mistakes";

interface Category {
  key: CategoryKey;
  label: string;
  bn: string;
  icon: React.ReactNode;
  color: string;
  border: string;
  bg: string;
  description: string;
}

interface Suggestion {
  id: string;
  subject_id: string;
  author_id: string;
  category: CategoryKey;
  title: string;
  content: string | null;
  year: number | null;
  created_at: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
  subjects: { name: string; color: string } | null;
}

interface NoteAnswer {
  id: string;
  title: string;
  author_id: string;
  views: number;
  created_at: string;
  profiles: { display_name: string; avatar_url: string | null } | null;
}

interface Subject {
  id: string;
  name: string;
  slug: string;
  color: string;
}

// ─── Category config ──────────────────────────────────────────────────────────
const CATEGORIES: Category[] = [
  {
    key: "important_topics",
    label: "Important Topics",
    bn: "গুরুত্বপূর্ণ বিষয়",
    icon: <Flame className="h-4 w-4" />,
    color: "#dc2626",
    border: "#fecaca",
    bg: "#fff5f5",
    description: "পরীক্ষায় বেশি নম্বর আসে এমন topics",
  },
  {
    key: "past_questions",
    label: "Past Questions",
    bn: "বিগত বছরের প্রশ্ন",
    icon: <Clock className="h-4 w-4" />,
    color: "#7c3aed",
    border: "#ddd6fe",
    bg: "#f5f3ff",
    description: "আগের বছরগুলোতে যে প্রশ্ন এসেছিল",
  },
  {
    key: "probable",
    label: "Probable Questions",
    bn: "সম্ভাব্য প্রশ্ন",
    icon: <Sparkles className="h-4 w-4" />,
    color: "#d97706",
    border: "#fde68a",
    bg: "#fffbeb",
    description: "এবার আসতে পারে এমন প্রশ্ন",
  },
  {
    key: "syllabus",
    label: "Short Syllabus",
    bn: "সংক্ষিপ্ত সিলেবাস",
    icon: <BookOpen className="h-4 w-4" />,
    color: "#059669",
    border: "#a7f3d0",
    bg: "#f0fdf4",
    description: "কী পড়তে হবে, কী বাদ দেওয়া যাবে",
  },
  {
    key: "tips",
    label: "Tips & Tricks",
    bn: "টিপস ও কৌশল",
    icon: <Lightbulb className="h-4 w-4" />,
    color: "#0284c7",
    border: "#bae6fd",
    bg: "#f0f9ff",
    description: "দ্রুত মনে রাখার উপায় ও কৌশল",
  },
  {
    key: "mistakes",
    label: "Common Mistakes",
    bn: "সাধারণ ভুল",
    icon: <AlertTriangle className="h-4 w-4" />,
    color: "#9f1239",
    border: "#fecdd3",
    bg: "#fff1f2",
    description: "যে ভুলগুলো এড়িয়ে চলতে হবে",
  },
];

// ─── Skeleton ─────────────────────────────────────────────────────────────────
function Shimmer({ className }: { className?: string }) {
  return (
    <div className={`animate-pulse rounded-lg bg-muted/70 ${className ?? ""}`} aria-hidden="true" />
  );
}

function CategorySkeleton({ delay = 0 }: { delay?: number }) {
  return (
    <div
      className="rounded-2xl border overflow-hidden border-border"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="px-4 py-3.5 bg-muted/30 flex items-center gap-3">
        <Shimmer className="h-4 w-4 rounded" />
        <Shimmer className="h-4 w-32" />
        <div className="flex-1" />
        <Shimmer className="h-4 w-4 rounded" />
      </div>
      <div className="divide-y">
        {[1, 2].map((i) => (
          <div key={i} className="px-4 py-3.5 bg-background flex gap-3">
            <Shimmer className="h-7 w-7 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Shimmer className="h-3 w-24" />
              <Shimmer className="h-4 w-3/4" />
              <Shimmer className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function initials(name: string) {
  return name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
function isHtmlContent(content: string): boolean {
  return /<[a-z][\s\S]*>/i.test(content);
}
function legacyToHtml(text: string): string {
  const lines = text.split("\n");
  let html = "",
    inUl = false,
    inOl = false;
  const closeList = () => {
    if (inUl) {
      html += "</ul>";
      inUl = false;
    }
    if (inOl) {
      html += "</ol>";
      inOl = false;
    }
  };
  const inline = (s: string) =>
    s
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`(.+?)`/g, "<code>$1</code>");
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) {
      closeList();
      html += "<p></p>";
      continue;
    }
    if (/^### (.+)/.test(line)) {
      closeList();
      html += `<h3>${inline(line.slice(4))}</h3>`;
    } else if (/^## (.+)/.test(line)) {
      closeList();
      html += `<h2>${inline(line.slice(3))}</h2>`;
    } else if (/^# (.+)/.test(line)) {
      closeList();
      html += `<h1>${inline(line.slice(2))}</h1>`;
    } else if (/^> (.+)/.test(line)) {
      closeList();
      html += `<blockquote><p>${inline(line.slice(2))}</p></blockquote>`;
    } else if (/^\d+\. (.+)/.test(line)) {
      if (inUl) {
        html += "</ul>";
        inUl = false;
      }
      if (!inOl) {
        html += "<ol>";
        inOl = true;
      }
      html += `<li><p>${inline(line.replace(/^\d+\. /, ""))}</p></li>`;
    } else if (/^- (.+)/.test(line)) {
      if (inOl) {
        html += "</ol>";
        inOl = false;
      }
      if (!inUl) {
        html += "<ul>";
        inUl = true;
      }
      html += `<li><p>${inline(line.slice(2))}</p></li>`;
    } else {
      closeList();
      html += `<p>${inline(line)}</p>`;
    }
  }
  closeList();
  return html || "<p></p>";
}
function toDisplayHtml(content: string): string {
  return isHtmlContent(content) ? content : legacyToHtml(content);
}

// ─── Toolbar button ───────────────────────────────────────────────────────────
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
      className={`h-7 w-7 flex items-center justify-center rounded-md transition-colors text-sm ${active ? "bg-foreground text-background" : "text-muted-foreground hover:text-foreground hover:bg-muted"} ${disabled ? "opacity-30 cursor-not-allowed" : ""}`}
    >
      {children}
    </button>
  );
}

// ─── Rich editor ──────────────────────────────────────────────────────────────
function RichEditor({
  placeholder,
  onUpdate,
  initialContent,
}: {
  placeholder: string;
  onUpdate: (html: string) => void;
  initialContent?: string;
}) {
  const onUpdateRef = React.useRef(onUpdate);
  React.useEffect(() => {
    onUpdateRef.current = onUpdate;
  });
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        bulletList: { keepMarks: true },
        orderedList: { keepMarks: true },
      }),
      Placeholder.configure({ placeholder }),
      Typography,
    ],
    content: initialContent || "",
    onCreate: ({ editor }) => onUpdateRef.current(editor.getHTML()),
    onUpdate: ({ editor }) => onUpdateRef.current(editor.getHTML()),
    editorProps: {
      attributes: {
        class:
          "outline-none min-h-[100px] px-3 py-2.5 text-sm leading-relaxed [&>p]:my-1 [&>h1]:font-bold [&>h1]:text-base [&>h1]:mt-2 [&>h2]:font-semibold [&>h2]:text-sm [&>h2]:mt-1.5 [&>h3]:font-semibold [&>h3]:text-sm [&>ul]:pl-4 [&>ul]:list-disc [&>ul>li]:my-0.5 [&>ol]:pl-4 [&>ol]:list-decimal [&>ol>li]:my-0.5 [&>blockquote]:border-l-2 [&>blockquote]:border-muted-foreground/30 [&>blockquote]:pl-3 [&>blockquote]:italic [&>blockquote]:text-muted-foreground [&>pre]:bg-muted [&>pre]:rounded [&>pre]:p-2 [&>pre]:text-xs [&>pre]:font-mono [&_code]:bg-muted [&_code]:px-1 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono",
      },
    },
  });
  React.useEffect(() => {
    if (!editor) return;
    const next = initialContent || "";
    if (editor.getHTML() !== next) {
      editor.commands.setContent(next, false);
      onUpdateRef.current(editor.getHTML());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor, initialContent]);
  return (
    <div className="rounded-xl border border-border overflow-hidden focus-within:ring-2 focus-within:ring-foreground/20">
      <div className="flex items-center gap-0.5 px-2 py-1.5 border-b bg-muted/30 flex-wrap">
        <ToolBtn
          title="Bold"
          onClick={() => editor?.chain().focus().toggleBold().run()}
          active={editor?.isActive("bold")}
        >
          <Bold className="h-3 w-3" />
        </ToolBtn>
        <ToolBtn
          title="Italic"
          onClick={() => editor?.chain().focus().toggleItalic().run()}
          active={editor?.isActive("italic")}
        >
          <Italic className="h-3 w-3" />
        </ToolBtn>
        <ToolBtn
          title="Code"
          onClick={() => editor?.chain().focus().toggleCode().run()}
          active={editor?.isActive("code")}
        >
          <Code className="h-3 w-3" />
        </ToolBtn>
        <div className="w-px h-3.5 bg-border mx-0.5" />
        <ToolBtn
          title="H1"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 1 }).run()}
          active={editor?.isActive("heading", { level: 1 })}
        >
          <span className="text-[10px] font-bold font-mono">H1</span>
        </ToolBtn>
        <ToolBtn
          title="H2"
          onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
          active={editor?.isActive("heading", { level: 2 })}
        >
          <span className="text-[10px] font-bold font-mono">H2</span>
        </ToolBtn>
        <div className="w-px h-3.5 bg-border mx-0.5" />
        <ToolBtn
          title="Bullet list"
          onClick={() => editor?.chain().focus().toggleBulletList().run()}
          active={editor?.isActive("bulletList")}
        >
          <List className="h-3 w-3" />
        </ToolBtn>
        <ToolBtn
          title="Numbered list"
          onClick={() => editor?.chain().focus().toggleOrderedList().run()}
          active={editor?.isActive("orderedList")}
        >
          <ListOrdered className="h-3 w-3" />
        </ToolBtn>
        <ToolBtn
          title="Blockquote"
          onClick={() => editor?.chain().focus().toggleBlockquote().run()}
          active={editor?.isActive("blockquote")}
        >
          <Quote className="h-3 w-3" />
        </ToolBtn>
        <div className="flex-1" />
        <ToolBtn
          title="Undo"
          onClick={() => editor?.chain().focus().undo().run()}
          disabled={!editor?.can().undo()}
        >
          <Undo className="h-3 w-3" />
        </ToolBtn>
        <ToolBtn
          title="Redo"
          onClick={() => editor?.chain().focus().redo().run()}
          disabled={!editor?.can().redo()}
        >
          <Redo className="h-3 w-3" />
        </ToolBtn>
      </div>
      <EditorContent editor={editor} />
    </div>
  );
}

// ─── Suggestion modal ─────────────────────────────────────────────────────────
function SuggestionModal({
  subjects,
  onClose,
  defaultSubjectId,
  editingSuggestion,
}: {
  subjects: Subject[];
  onClose: () => void;
  defaultSubjectId?: string;
  editingSuggestion?: Suggestion;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const isEdit = !!editingSuggestion;
  const [subjectId, setSubjectId] = useState(
    editingSuggestion?.subject_id || defaultSubjectId || subjects[0]?.id || "",
  );
  const [category, setCategory] = useState<CategoryKey>(
    editingSuggestion?.category || "important_topics",
  );
  const [title, setTitle] = useState(editingSuggestion?.title || "");
  const [year, setYear] = useState(editingSuggestion?.year?.toString() || "");
  const initialHtml = React.useMemo(
    () => (editingSuggestion ? toDisplayHtml(editingSuggestion.content ?? "") : ""),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editingSuggestion?.id],
  );
  const [htmlContent, setHtmlContent] = useState(initialHtml);
  React.useEffect(() => {
    setHtmlContent(initialHtml);
  }, [initialHtml]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Login করো আগে");
      if (!title.trim()) throw new Error("Title লিখো");
      const stripped = (htmlContent || "").replace(/<[^>]+>/g, "").trim();
      const payload = {
        subject_id: subjectId,
        category,
        title: title.trim(),
        content: stripped ? htmlContent : null,
        year: year ? parseInt(year) : null,
      };
      if (isEdit) {
        const { error } = await supabase
          .from("suggestions")
          .update(payload)
          .eq("id", editingSuggestion!.id)
          .select();
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("suggestions")
          .insert({ ...payload, author_id: user.id });
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suggestions"] });
      toast.success(isEdit ? "আপডেট হয়েছে!" : "Suggestion যোগ হয়েছে!");
      onClose();
    },
    onError: (e: any) => toast.error(e.message),
  });

  const cat = CATEGORIES.find((c) => c.key === category)!;
  const charCount = (htmlContent || "").replace(/<[^>]+>/g, "").length;
  const placeholderMap: Record<CategoryKey, string> = {
    important_topics: "যেমন: অধ্যায় ৩ — রাসায়নিক বিক্রিয়া সবচেয়ে বেশি আসে…",
    past_questions: "যেমন: ২০২২ সালে সৃজনশীলে এসেছিল — আলোর প্রতিফলন…",
    probable: "যেমন: এবার কোষ বিভাজন থেকে প্রশ্ন আসার সম্ভাবনা বেশি…",
    syllabus: "যেমন: অধ্যায় ৭-৮ বাদ দিলেও চলবে, ১-৫ ভালো করে পড়ো…",
    tips: "যেমন: সালোকসংশ্লেষণ মনে রাখতে 'CO₂+H₂O=C₆H₁₂O₆+O₂' ছবি আঁকো…",
    mistakes: "যেমন: সময় ও গতির সূত্র উল্টো লেখার ভুল করো না…",
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-background rounded-2xl border border-border shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-border">
          <h2 className="font-bold text-base">
            {isEdit ? "Suggestion সম্পাদনা" : "নতুন Suggestion"}
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-muted transition-colors">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
              বিষয়
            </label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-foreground/20"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
              ধরন
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              {CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  onClick={() => setCategory(c.key)}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-all text-left"
                  style={
                    category === c.key
                      ? { borderColor: c.color, background: c.bg, color: c.color }
                      : { borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }
                  }
                >
                  <span style={{ color: category === c.key ? c.color : undefined }}>{c.icon}</span>
                  {c.bn}
                </button>
              ))}
            </div>
          </div>
          {category === "past_questions" && (
            <div>
              <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
                সাল (ঐচ্ছিক)
              </label>
              <input
                type="number"
                placeholder="যেমন: ২০২৩"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-foreground/20"
              />
            </div>
          )}
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
              Title <span style={{ color: cat.color }}>*</span>
            </label>
            <input
              type="text"
              placeholder="যেমন: আলোর প্রতিফলন — গুরুত্বপূর্ণ সূত্র"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-foreground/20"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5 block">
              বিস্তারিত লিখো{" "}
              <span className="text-muted-foreground/50 normal-case font-normal">(ঐচ্ছিক)</span>
            </label>
            <RichEditor
              key={editingSuggestion?.id ?? "new"}
              placeholder={placeholderMap[category]}
              initialContent={initialHtml}
              onUpdate={setHtmlContent}
            />
            <p className="text-xs text-muted-foreground mt-1 text-right">{charCount} অক্ষর</p>
          </div>
          <Button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !title.trim()}
            className="w-full rounded-xl"
            style={{ background: cat.color, color: "#fff" }}
          >
            {mutation.isPending
              ? isEdit
                ? "আপডেট হচ্ছে…"
                : "যোগ হচ্ছে…"
              : isEdit
                ? "আপডেট করো"
                : "Suggestion যোগ করো"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Note card ────────────────────────────────────────────────────────────────
function NoteCard({ note, cat }: { note: NoteAnswer; cat: Category }) {
  return (
    <Link
      to="/notes/$noteId"
      params={{ noteId: note.id }}
      className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-background/70 hover:bg-background transition-colors border group"
      style={{ borderColor: cat.border }}
    >
      <Avatar className="h-5 w-5 shrink-0">
        <AvatarImage src={note.profiles?.avatar_url ?? undefined} />
        <AvatarFallback className="text-[8px] font-bold bg-muted">
          {initials(note.profiles?.display_name || "?")}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 min-w-0">
        <span className="text-xs font-medium truncate block">{note.title}</span>
        <span className="text-[10px] text-muted-foreground">{note.profiles?.display_name}</span>
      </div>
      <div className="flex items-center gap-1 text-[10px] text-muted-foreground shrink-0">
        <Eye className="h-2.5 w-2.5" />
        <span>{note.views || 0}</span>
      </div>
      <FileText
        className="h-3 w-3 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity"
        style={{ color: cat.color }}
      />
    </Link>
  );
}

// ─── Category section ─────────────────────────────────────────────────────────
function CategorySection({
  cat,
  suggestions,
  notes,
  currentUserId,
  isAdmin,
  isContributor,
  activeSubjectId,
  onEdit,
}: {
  cat: Category;
  suggestions: Suggestion[];
  notes: NoteAnswer[];
  currentUserId?: string;
  isAdmin?: boolean;
  isContributor?: boolean;
  activeSubjectId: string;
  onEdit: (s: Suggestion) => void;
}) {
  const [open, setOpen] = useState(true);
  const queryClient = useQueryClient();

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("suggestions").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["suggestions"] });
      toast.success("মুছে ফেলা হয়েছে");
    },
    onError: () => toast.error("মুছতে পারিনি"),
  });

  const totalItems = suggestions.length + notes.length;
  if (totalItems === 0) return null;

  const writeSearch =
    activeSubjectId !== "all"
      ? { subject_id: activeSubjectId, category: cat.key }
      : { category: cat.key };

  return (
    <div className="rounded-2xl border overflow-hidden" style={{ borderColor: cat.border }}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center gap-3 px-4 py-3.5 transition-colors hover:opacity-80"
        style={{ background: cat.bg }}
      >
        <span style={{ color: cat.color }}>{cat.icon}</span>
        <div className="flex-1 text-left">
          <span className="font-bold text-sm" style={{ color: cat.color }}>
            {cat.bn}
          </span>
          <span className="ml-2 text-xs font-medium text-muted-foreground">({totalItems})</span>
        </div>
        <span style={{ color: cat.color }}>
          {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </span>
      </button>

      {open && (
        <div className="divide-y" style={{ borderColor: cat.border }}>
          {suggestions.map((s) => (
            <div key={s.id} className="px-4 py-3.5 bg-background group">
              <div className="flex items-start gap-3">
                <Avatar className="h-7 w-7 shrink-0 mt-0.5">
                  <AvatarImage src={s.profiles?.avatar_url ?? undefined} />
                  <AvatarFallback className="text-[10px] font-bold bg-muted">
                    {initials(s.profiles?.display_name || "?")}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs font-semibold text-muted-foreground">
                      {s.profiles?.display_name || "Anonymous"}
                    </span>
                    {s.year && (
                      <span
                        className="text-[10px] font-bold px-1.5 py-0.5 rounded-md"
                        style={{
                          background: cat.bg,
                          color: cat.color,
                          border: `1px solid ${cat.border}`,
                        }}
                      >
                        {s.year}
                      </span>
                    )}
                    <span className="text-[10px] text-muted-foreground/50 ml-auto">
                      {new Date(s.created_at).toLocaleDateString("bn-BD", {
                        day: "numeric",
                        month: "short",
                      })}
                    </span>
                  </div>
                  {s.title && (
                    <p className="text-sm font-semibold mb-1" style={{ color: cat.color }}>
                      {s.title}
                    </p>
                  )}
                  {s.content && (
                    <div
                      className="text-sm leading-relaxed text-foreground/85 [&>p]:my-1 [&>h1]:font-bold [&>h1]:text-base [&>h1]:mt-1 [&>h2]:font-semibold [&>h2]:text-sm [&>h3]:font-semibold [&>h3]:text-sm [&>ul]:pl-4 [&>ul]:list-disc [&>ul>li]:my-0.5 [&>ol]:pl-4 [&>ol]:list-decimal [&>ol>li]:my-0.5 [&>blockquote]:border-l-2 [&>blockquote]:border-muted-foreground/30 [&>blockquote]:pl-3 [&>blockquote]:italic [&>blockquote]:text-muted-foreground [&_pre]:bg-muted [&_pre]:rounded [&_pre]:p-2 [&_pre]:text-xs [&_pre]:font-mono [&_code]:bg-muted [&_code]:px-1 [&_code]:rounded [&_code]:text-xs [&_code]:font-mono [&_strong]:font-bold [&_em]:italic"
                      dangerouslySetInnerHTML={{ __html: toDisplayHtml(s.content) }}
                    />
                  )}
                </div>
                {(currentUserId === s.author_id || isAdmin) && (
                  <div className="shrink-0 flex gap-1 sm:opacity-0 sm:group-hover:opacity-100 transition-all">
                    <button
                      onClick={() => onEdit(s)}
                      className="p-1.5 rounded-lg hover:bg-muted transition-all"
                      title="সম্পাদনা করো"
                    >
                      <Pencil className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                    <button
                      onClick={() => deleteMutation.mutate(s.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 hover:text-red-500 transition-all"
                      title="মুছো"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </div>
                )}
              </div>
              {isContributor && (
                <div className="mt-2.5 pl-10">
                  <Link
                    to="/notes/new"
                    search={{
                      subject_id: s.subject_id,
                      category: s.category,
                      title: s.title ?? "",
                    }}
                  >
                    <button
                      className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all hover:opacity-75"
                      style={{
                        background: cat.bg,
                        color: cat.color,
                        border: `1px solid ${cat.border}`,
                      }}
                    >
                      <Plus className="h-3 w-3" />
                      এই suggestion এর উত্তর লিখো
                    </button>
                  </Link>
                </div>
              )}
            </div>
          ))}

          {notes.length > 0 && (
            <div className="px-4 py-3" style={{ background: `${cat.bg}80` }}>
              <p
                className="text-[10px] font-semibold uppercase tracking-wide mb-2"
                style={{ color: cat.color }}
              >
                {notes.length}টি note এই বিষয়ে
              </p>
              <div className="flex flex-col gap-1.5">
                {notes.map((n) => (
                  <NoteCard key={n.id} note={n} cat={cat} />
                ))}
              </div>
            </div>
          )}

          {isContributor && (
            <div className="px-4 py-3" style={{ background: cat.bg }}>
              <Link to="/notes/new" search={writeSearch}>
                <button
                  className="flex items-center gap-1.5 text-[11px] font-semibold px-3 py-1.5 rounded-lg transition-all hover:opacity-75"
                  style={{ background: cat.color, color: "#fff" }}
                >
                  <Plus className="h-3 w-3" />
                  নোট যোগ করো।
                </button>
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
function SuggestionsPage() {
  const { user, isAdmin, isContributor } = useAuth();
  const [activeSubject, setActiveSubject] = useState<string>("all");
  const [showAdd, setShowAdd] = useState(false);
  const [editingSuggestion, setEditingSuggestion] = useState<Suggestion | undefined>();

  const { data: subjects = [] } = useQuery<Subject[]>({
    queryKey: ["subjects-list"],
    queryFn: async () => {
      const { data } = await supabase
        .from("subjects")
        .select("id, name, slug, color")
        .order("name");
      return data || [];
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 30 * 60 * 1000,
  });

  const { data: suggestions = [], isLoading: loadingSuggestions } = useQuery<Suggestion[]>({
    queryKey: ["suggestions"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("suggestions")
        .select("*, profiles:author_id(display_name, avatar_url), subjects(name, color)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as Suggestion[];
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  const { data: categoryNotes = [], isLoading: loadingNotes } = useQuery<NoteAnswer[]>({
    queryKey: ["suggestion-category-notes", activeSubject],
    queryFn: async () => {
      let q = supabase
        .from("notes")
        .select(
          "id, title, author_id, views, created_at, suggestion_category, profiles:author_id(display_name, avatar_url)",
        )
        .not("suggestion_category", "is", null);
      if (activeSubject !== "all") q = q.eq("subject_id", activeSubject);
      const { data, error } = await q.order("created_at", { ascending: false });
      if (error) throw error;
      return (data || []) as any[];
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  // suggestions loaded কিন্তু notes loading → তখনও skeleton দেখাও
  const isLoading = loadingSuggestions || loadingNotes;

  const filteredSuggestions =
    activeSubject === "all"
      ? suggestions
      : suggestions.filter((s) => s.subject_id === activeSubject);

  const activeSubjectObj = subjects.find((s) => s.id === activeSubject);
  const closeModal = () => {
    setShowAdd(false);
    setEditingSuggestion(undefined);
  };

  const notesByCategory = (catKey: CategoryKey) =>
    categoryNotes.filter((n: any) => n.suggestion_category === catKey);

  const hasAnything =
    !isLoading &&
    CATEGORIES.some(
      (cat) =>
        filteredSuggestions.filter((s) => s.category === cat.key).length > 0 ||
        notesByCategory(cat.key).length > 0,
    );

  return (
    <Layout>
      {(showAdd || editingSuggestion) && (
        <SuggestionModal
          subjects={subjects}
          onClose={closeModal}
          defaultSubjectId={activeSubject !== "all" ? activeSubject : undefined}
          editingSuggestion={editingSuggestion}
        />
      )}

      <div className="mx-auto max-w-xl px-4 py-8 sm:py-12">
        {/* Back button — browser history */}
        <button
          onClick={() => window.history.back()}
          className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors group mb-8"
        >
          <ArrowLeft className="h-3 w-3 transition-transform group-hover:-translate-x-0.5" />
          Back
        </button>

        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight">Suggestions</h1>
            <p className="text-sm text-muted-foreground mt-1.5">
              পরীক্ষার প্রস্তুতিতে সাহায্য করার জন্য
            </p>
          </div>
          {user && (
            <Button
              onClick={() => setShowAdd(true)}
              className="shrink-0 rounded-xl gap-1.5"
              size="sm"
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">যোগ করো</span>
              <span className="sm:hidden">যোগ</span>
            </Button>
          )}
        </div>

        {/* Subject filter */}
        <div className="flex gap-2 overflow-x-auto pb-2 mb-6 -mx-4 px-4 scrollbar-none">
          <button
            onClick={() => setActiveSubject("all")}
            className="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all"
            style={
              activeSubject === "all"
                ? {
                    background: "hsl(var(--foreground))",
                    color: "hsl(var(--background))",
                    borderColor: "transparent",
                  }
                : { borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }
            }
          >
            সব বিষয়
          </button>
          {subjects.map((s) => (
            <button
              key={s.id}
              onClick={() => setActiveSubject(s.id)}
              className="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all"
              style={
                activeSubject === s.id
                  ? { background: s.color, color: "#fff", borderColor: "transparent" }
                  : { borderColor: "hsl(var(--border))", color: "hsl(var(--muted-foreground))" }
              }
            >
              {s.name}
            </button>
          ))}
        </div>

        {activeSubjectObj && (
          <div
            className="mb-5 px-4 py-2.5 rounded-xl flex items-center gap-2 text-sm font-semibold"
            style={{ background: `${activeSubjectObj.color}12`, color: activeSubjectObj.color }}
          >
            <div className="h-2 w-2 rounded-full" style={{ background: activeSubjectObj.color }} />
            {activeSubjectObj.name}
          </div>
        )}

        {/* Skeleton */}
        {isLoading && (
          <div className="space-y-3">
            {CATEGORIES.slice(0, 3).map((_, i) => (
              <CategorySkeleton key={i} delay={i * 60} />
            ))}
          </div>
        )}

        {/* Empty state — শুধু fully loaded হলে */}
        {!isLoading && !hasAnything && (
          <div className="py-20 text-center">
            <p className="text-4xl mb-3">📭</p>
            <p className="text-sm font-semibold text-foreground mb-1">কোনো suggestion নেই</p>
            <p className="text-xs text-muted-foreground mb-4">
              {user ? "প্রথম suggestion যোগ করো!" : "Login করে suggestion যোগ করো।"}
            </p>
            {user && (
              <Button onClick={() => setShowAdd(true)} size="sm" className="rounded-xl gap-1.5">
                <Plus className="h-3.5 w-3.5" /> যোগ করো
              </Button>
            )}
          </div>
        )}

        {hasAnything && (
          <div className="space-y-3">
            {CATEGORIES.map((cat) => (
              <CategorySection
                key={cat.key}
                cat={cat}
                suggestions={filteredSuggestions.filter((s) => s.category === cat.key)}
                notes={notesByCategory(cat.key)}
                currentUserId={user?.id}
                isAdmin={isAdmin}
                isContributor={isContributor}
                activeSubjectId={activeSubject}
                onEdit={(s) => setEditingSuggestion(s)}
              />
            ))}
          </div>
        )}

        {!user && !isLoading && hasAnything && (
          <div className="mt-8 p-4 rounded-2xl border border-border/50 bg-muted/30 text-center">
            <p className="text-sm text-muted-foreground mb-3">
              তুমিও suggestion যোগ করতে পারো — অন্যদের সাহায্য করো
            </p>
            <Link to="/login">
              <Button size="sm" className="rounded-xl">
                Login করো
              </Button>
            </Link>
          </div>
        )}
      </div>
    </Layout>
  );
}
