import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useState, useEffect, useRef } from "react";
import {
  Eye,
  FileText,
  Copy,
  Download,
  Trash2,
  Edit,
  ArrowLeft,
  Sparkles,
  ListChecks,
  Minus,
  Plus,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  Loader2,
  Flame,
  Clock,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Eraser,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Layout } from "@/components/Layout";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";
import { FileViewer, useFileViewer } from "@/components/FileViewer";

export const Route = createFileRoute("/notes/$noteId")({
  validateSearch: (search: Record<string, unknown>) => ({
    from: (search.from as string) || "",
  }),
  component: NoteReader,
});

const HL_COLORS = [
  { name: "yellow", bg: "#FDE68A", text: "#92400E" },
  { name: "pink", bg: "#FBCFE8", text: "#9D174D" },
  { name: "green", bg: "#BBF7D0", text: "#14532D" },
  { name: "blue", bg: "#BFDBFE", text: "#1E3A8A" },
];

interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

type CategoryKey =
  | "important_topics"
  | "past_questions"
  | "probable"
  | "syllabus"
  | "tips"
  | "mistakes";

const CATEGORY_META: Record<
  CategoryKey,
  { bn: string; color: string; bg: string; border: string; icon: React.ReactNode }
> = {
  important_topics: {
    bn: "গুরুত্বপূর্ণ বিষয়",
    color: "#dc2626",
    bg: "#fff5f5",
    border: "#fecaca",
    icon: <Flame className="h-3.5 w-3.5" />,
  },
  past_questions: {
    bn: "বিগত বছরের প্রশ্ন",
    color: "#7c3aed",
    bg: "#f5f3ff",
    border: "#ddd6fe",
    icon: <Clock className="h-3.5 w-3.5" />,
  },
  probable: {
    bn: "সম্ভাব্য প্রশ্ন",
    color: "#d97706",
    bg: "#fffbeb",
    border: "#fde68a",
    icon: <Sparkles className="h-3.5 w-3.5" />,
  },
  syllabus: {
    bn: "সংক্ষিপ্ত সিলেবাস",
    color: "#059669",
    bg: "#f0fdf4",
    border: "#a7f3d0",
    icon: <BookOpen className="h-3.5 w-3.5" />,
  },
  tips: {
    bn: "টিপস ও কৌশল",
    color: "#0284c7",
    bg: "#f0f9ff",
    border: "#bae6fd",
    icon: <Lightbulb className="h-3.5 w-3.5" />,
  },
  mistakes: {
    bn: "সাধারণ ভুল",
    color: "#9f1239",
    bg: "#fff1f2",
    border: "#fecdd3",
    icon: <AlertTriangle className="h-3.5 w-3.5" />,
  },
};

// ─── Inline markdown renderer ─────────────────────────────────────────────────
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**"))
      return (
        <strong key={i} style={{ fontWeight: 600 }}>
          {part.slice(2, -2)}
        </strong>
      );
    if (part.startsWith("*") && part.endsWith("*")) return <em key={i}>{part.slice(1, -1)}</em>;
    if (part.startsWith("`") && part.endsWith("`"))
      return (
        <code
          key={i}
          style={{
            fontFamily: "monospace",
            fontSize: "0.875em",
            background: "hsl(var(--muted))",
            padding: "1px 5px",
            borderRadius: 4,
          }}
        >
          {part.slice(1, -1)}
        </code>
      );
    return part;
  });
}

// ─── Block markdown parser ────────────────────────────────────────────────────
function renderContent(raw: string, fontScale: number) {
  const blocks = raw.split(/\n\n+/);
  return blocks.map((block, i) => {
    const lines = block.split("\n");
    if (block.startsWith("# "))
      return (
        <h2
          key={i}
          className="font-display text-2xl font-bold tracking-tight mt-8 mb-3 text-foreground"
          style={{ letterSpacing: "-0.02em" }}
        >
          {renderInline(block.slice(2))}
        </h2>
      );
    if (block.startsWith("## "))
      return (
        <h3
          key={i}
          className="font-display text-xl font-semibold tracking-tight mt-7 mb-2 text-foreground"
          style={{ letterSpacing: "-0.01em" }}
        >
          {renderInline(block.slice(3))}
        </h3>
      );
    if (block.startsWith("### "))
      return (
        <h4
          key={i}
          className="font-display text-base font-semibold tracking-tight mt-5 mb-1.5 text-foreground/90"
        >
          {renderInline(block.slice(4))}
        </h4>
      );
    if (block.startsWith("> "))
      return (
        <blockquote
          key={i}
          className="mb-4 pl-4 border-l-[3px] italic text-muted-foreground rounded-r-sm"
          style={{
            borderColor: "hsl(var(--border))",
            background: "hsl(var(--muted)/0.4)",
            padding: "10px 16px",
            fontSize: `${fontScale}rem`,
            lineHeight: 1.7,
          }}
        >
          {renderInline(block.slice(2))}
        </blockquote>
      );
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(block.trim()))
      return (
        <hr
          key={i}
          className="my-8"
          style={{ border: "none", borderTop: "1px solid hsl(var(--border))" }}
        />
      );
    if (block.startsWith("```")) {
      const codeLines = block.split("\n");
      const lang = codeLines[0].slice(3).trim();
      const code = codeLines
        .slice(1, codeLines[codeLines.length - 1] === "```" ? -1 : undefined)
        .join("\n");
      return (
        <div key={i} className="mb-4 rounded-lg overflow-hidden border border-border/70 shadow-sm">
          {lang && (
            <div className="px-4 py-1.5 bg-muted/80 text-xs font-mono text-muted-foreground border-b border-border/60 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-red-400/70" />
              <span className="w-2 h-2 rounded-full bg-yellow-400/70" />
              <span className="w-2 h-2 rounded-full bg-green-400/70" />
              <span className="ml-2">{lang}</span>
            </div>
          )}
          <pre className="px-5 py-4 bg-muted/40 overflow-x-auto">
            <code className="text-sm font-mono text-foreground/85 leading-relaxed">{code}</code>
          </pre>
        </div>
      );
    }
    if (lines.every((l) => /^[-*]\s/.test(l)))
      return (
        <ul key={i} className="mb-4 pl-1 space-y-1.5">
          {lines.map((line, j) => (
            <li
              key={j}
              className="flex items-start gap-3 text-foreground/80"
              style={{ fontSize: `${fontScale}rem`, lineHeight: 1.7 }}
            >
              <span
                className="mt-[0.45em] h-1.5 w-1.5 rounded-full shrink-0"
                style={{ background: "hsl(var(--foreground)/0.35)" }}
              />
              {renderInline(line.replace(/^[-*]\s/, ""))}
            </li>
          ))}
        </ul>
      );
    if (lines.every((l) => /^\d+\.\s/.test(l)))
      return (
        <ol key={i} className="mb-4 pl-1 space-y-1.5 counter-reset-list">
          {lines.map((line, j) => (
            <li
              key={j}
              className="flex items-start gap-3 text-foreground/80"
              style={{ fontSize: `${fontScale}rem`, lineHeight: 1.7 }}
            >
              <span
                className="mt-[0.15em] flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                style={{
                  background: "hsl(var(--muted))",
                  color: "hsl(var(--muted-foreground))",
                }}
              >
                {j + 1}
              </span>
              {renderInline(line.replace(/^\d+\.\s/, ""))}
            </li>
          ))}
        </ol>
      );
    return (
      <p
        key={i}
        className="mb-4 text-foreground/80"
        style={{ whiteSpace: "pre-wrap", fontSize: `${fontScale}rem`, lineHeight: 1.8 }}
      >
        {renderInline(block)}
      </p>
    );
  });
}

// ─── AI Quiz ──────────────────────────────────────────────────────────────────
async function generateQuizWithAI(noteContent: string, noteTitle: string): Promise<QuizQuestion[]> {
  const apiKey = import.meta.env.VITE_GROQ_API_KEY;
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: "llama-3.1-8b-instant",
      max_tokens: 2048,
      messages: [
        {
          role: "user",
          content: `You are a quiz generator. Based on the following note titled "${noteTitle}", generate exactly 5 multiple choice questions.\n\nReturn ONLY a valid JSON array (no markdown, no explanation) with this exact structure:\n[\n  {\n    "question": "Question text here?",\n    "options": ["Option A", "Option B", "Option C", "Option D"],\n    "correct_index": 0,\n    "explanation": "Brief explanation"\n  }\n]\n\nNote content:\n${noteContent.slice(0, 4000)}`,
        },
      ],
    }),
  });
  if (!res.ok) throw new Error("AI API error");
  const data = await res.json();
  const text = data.choices?.[0]?.message?.content || "";
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

function getSessionId(): string {
  let id = localStorage.getItem("session_id");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("session_id", id);
  }
  return id;
}

// ─── Vote Buttons ─────────────────────────────────────────────────────────────
function VoteButtons({ noteId, subjectColor }: { noteId: string; subjectColor: string }) {
  const queryClient = useQueryClient();
  const VOTE_KEY = `vote_${noteId}`;
  const [localVote, setLocalVote] = useState<number>(() =>
    parseInt(localStorage.getItem(VOTE_KEY) || "0"),
  );
  const { data: votes } = useQuery({
    queryKey: ["votes", noteId],
    queryFn: async () => {
      const { data } = await supabase.from("note_votes").select("vote").eq("note_id", noteId);
      return data || [];
    },
  });
  const upvotes = votes?.filter((v) => v.vote === 1).length || 0;
  const downvotes = votes?.filter((v) => v.vote === -1).length || 0;
  const voteMutation = useMutation({
    mutationFn: async (vote: 1 | -1) => {
      const prev = localVote;
      if (prev === vote) {
        setLocalVote(0);
        localStorage.setItem(VOTE_KEY, "0");
        await supabase
          .from("note_votes")
          .delete()
          .eq("note_id", noteId)
          .eq("session_id", getSessionId());
      } else {
        setLocalVote(vote);
        localStorage.setItem(VOTE_KEY, String(vote));
        await supabase
          .from("note_votes")
          .upsert(
            { note_id: noteId, session_id: getSessionId(), vote },
            { onConflict: "note_id,session_id" },
          );
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["votes", noteId] }),
  });
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => voteMutation.mutate(1)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${localVote === 1 ? "text-white border-transparent" : "text-muted-foreground border-border hover:border-current"}`}
        style={localVote === 1 ? { background: subjectColor, borderColor: subjectColor } : {}}
      >
        <ThumbsUp className="h-3.5 w-3.5" />
        <span>{upvotes}</span>
      </button>
      <button
        onClick={() => voteMutation.mutate(-1)}
        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all border ${localVote === -1 ? "bg-red-500 text-white border-transparent" : "text-muted-foreground border-border hover:border-red-400"}`}
      >
        <ThumbsDown className="h-3.5 w-3.5" />
        <span>{downvotes}</span>
      </button>
    </div>
  );
}

// ─── Quiz Section ─────────────────────────────────────────────────────────────
function QuizSection({
  noteId,
  noteContent,
  noteTitle,
  subjectColor,
}: {
  noteId: string;
  noteContent: string;
  noteTitle: string;
  subjectColor: string;
}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [currentQ, setCurrentQ] = useState(0);
  const [selected, setSelected] = useState<(number | null)[]>([]);
  const [submitted, setSubmitted] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [quizStarted, setQuizStarted] = useState(false);

  const { data: quizData, refetch } = useQuery({
    queryKey: ["quiz", noteId],
    queryFn: async () => {
      const { data } = await supabase
        .from("note_quizzes")
        .select("*")
        .eq("note_id", noteId)
        .maybeSingle();
      return data;
    },
  });
  const { data: lastAttempt } = useQuery({
    queryKey: ["quiz-attempt", noteId, user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("quiz_attempts")
        .select("*")
        .eq("note_id", noteId)
        .eq("user_id", user!.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      return data;
    },
  });

  const questions: QuizQuestion[] = quizData?.questions || [];

  const generateQuiz = async () => {
    setGenerating(true);
    try {
      const qs = await generateQuizWithAI(noteContent, noteTitle);
      const { error } = await supabase
        .from("note_quizzes")
        .upsert({ note_id: noteId, questions: qs }, { onConflict: "note_id" });
      if (error) throw error;
      await refetch();
      toast.success("Quiz তৈরি হয়েছে!");
    } catch (err: any) {
      toast.error("Quiz তৈরি করতে পারিনি: " + err.message);
    } finally {
      setGenerating(false);
    }
  };

  const startQuiz = () => {
    setSelected(new Array(questions.length).fill(null));
    setCurrentQ(0);
    setSubmitted(false);
    setQuizStarted(true);
  };
  const selectOption = (idx: number) => {
    if (submitted) return;
    const next = [...selected];
    next[currentQ] = idx;
    setSelected(next);
  };
  const submitQuiz = async () => {
    setSubmitted(true);
    const score = questions.filter((q, i) => selected[i] === q.correct_index).length;
    if (user) {
      await supabase.from("quiz_attempts").insert({
        note_id: noteId,
        user_id: user.id,
        score,
        total: questions.length,
        answers: selected,
      });
      queryClient.invalidateQueries({ queryKey: ["quiz-attempt", noteId, user.id] });
    }
  };

  const score = submitted ? questions.filter((q, i) => selected[i] === q.correct_index).length : 0;
  const q = questions[currentQ];

  if (!quizData)
    return (
      <div className="mt-3 pt-10 border-t border-dashed">
        <div className="text-center py-12">
          <h3 className="text-xl font-bold mb-2">এই note এর quiz নেই</h3>
          <p className="text-sm text-muted-foreground mb-6 max-w-xs mx-auto">
            AI দিয়ে এক ক্লিকেই quiz বানিয়ে নিজেকে test করো
          </p>
          <Button
            onClick={generateQuiz}
            disabled={generating}
            className="rounded-full px-6"
            style={{ background: subjectColor, color: "#fff" }}
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                তৈরি হচ্ছে...
              </>
            ) : (
              "Quiz তৈরি করো"
            )}
          </Button>
        </div>
      </div>
    );

  if (!quizStarted)
    return (
      <div className="mt-3 pt-10 border-t">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
            Quiz
          </span>
          <button
            onClick={generateQuiz}
            disabled={generating}
            className="text-[10px] text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1 disabled:opacity-40"
          >
            {generating ? (
              <Loader2 className="h-2.5 w-2.5 animate-spin" />
            ) : (
              <RotateCcw className="h-2.5 w-2.5" />
            )}
            নতুন বানাও
          </button>
        </div>
        {lastAttempt && (
          <div className="mb-5 rounded-xl p-4 text-sm" style={{ background: `${subjectColor}10` }}>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">সর্বশেষ ফলাফল</span>
              <span className="font-black text-lg" style={{ color: subjectColor }}>
                {lastAttempt.score}/{lastAttempt.total}
              </span>
            </div>
            <div className="mt-2 h-1.5 bg-black/10 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${(lastAttempt.score / lastAttempt.total) * 100}%`,
                  background: subjectColor,
                }}
              />
            </div>
          </div>
        )}
        <div
          className="rounded-xl p-8 text-center"
          style={{ background: `${subjectColor}08`, border: `1.5px solid ${subjectColor}20` }}
        >
          <div className="text-5xl font-black mb-1" style={{ color: subjectColor }}>
            {questions.length}
          </div>
          <div className="text-sm text-muted-foreground mb-6">টি প্রশ্ন আছে</div>
          <Button
            onClick={startQuiz}
            className="rounded-xl px-8 text-base font-bold"
            style={{ background: subjectColor, color: "#fff" }}
          >
            শুরু করো
          </Button>
        </div>
      </div>
    );

  if (submitted) {
    const wrong = questions.length - score;
    const pct = Math.round((score / questions.length) * 100);
    return (
      <div className="mt-16 pt-10 border-t">
        <h2 className="text-2xl font-black tracking-tight mb-6">ফলাফল</h2>
        <div
          className="rounded-2xl p-8 text-center mb-8"
          style={{ background: `${subjectColor}08`, border: `1.5px solid ${subjectColor}20` }}
        >
          <div className="text-7xl font-black mb-1" style={{ color: subjectColor }}>
            {pct}%
          </div>
          <div className="text-muted-foreground text-sm mb-4">
            {score}/{questions.length} সঠিক
          </div>
          <div className="flex items-center justify-center gap-6">
            <div className="text-center">
              <div className="text-2xl font-black text-green-600">{score}</div>
              <div className="text-xs text-muted-foreground">সঠিক</div>
            </div>
            <div className="w-px h-8 bg-border" />
            <div className="text-center">
              <div className="text-2xl font-black text-red-500">{wrong}</div>
              <div className="text-xs text-muted-foreground">ভুল</div>
            </div>
          </div>
        </div>
        <div className="space-y-3 mb-8">
          {questions.map((q, i) => {
            const isCorrect = selected[i] === q.correct_index;
            return (
              <div
                key={i}
                className="rounded-xl border p-4"
                style={{
                  borderColor: isCorrect ? "#bbf7d0" : "#fecaca",
                  background: isCorrect ? "#f0fdf4" : "#fff1f2",
                }}
              >
                <div className="flex items-start gap-3 mb-2">
                  <div
                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0 mt-0.5 text-white text-xs font-bold"
                    style={{ background: isCorrect ? "#16a34a" : "#ef4444" }}
                  >
                    {isCorrect ? "✓" : "✗"}
                  </div>
                  <p className="text-sm font-semibold leading-relaxed">{q.question}</p>
                </div>
                {!isCorrect && (
                  <p className="text-xs ml-8 mb-1 text-red-500">
                    তোমার উত্তর: {q.options[selected[i]!]}
                  </p>
                )}
                <p className="text-xs ml-8 text-green-700 font-medium mb-1">
                  সঠিক: {q.options[q.correct_index]}
                </p>
                <p className="text-xs ml-8 text-muted-foreground italic">{q.explanation}</p>
              </div>
            );
          })}
        </div>
        <Button
          onClick={startQuiz}
          className="w-full rounded-xl py-5 text-base font-bold"
          style={{ background: subjectColor, color: "#fff" }}
        >
          আবার চেষ্টা করো
        </Button>
      </div>
    );
  }

  return (
    <div className="mt-16 pt-10 border-t">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-black tracking-tight">Quiz</h2>
        <span className="text-sm font-bold" style={{ color: subjectColor }}>
          {currentQ + 1}/{questions.length}
        </span>
      </div>
      <div className="h-1 bg-muted rounded-full overflow-hidden mb-8">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${((currentQ + 1) / questions.length) * 100}%`,
            background: subjectColor,
          }}
        />
      </div>
      <p className="text-lg font-bold leading-relaxed mb-6">{q.question}</p>
      <div className="space-y-3 mb-8">
        {q.options.map((opt, idx) => (
          <button
            key={idx}
            onClick={() => selectOption(idx)}
            className="w-full text-left px-5 py-4 rounded-xl border-2 transition-all font-medium text-sm"
            style={
              selected[currentQ] === idx
                ? { background: subjectColor, borderColor: subjectColor, color: "#fff" }
                : { borderColor: "hsl(var(--border))", color: "hsl(var(--foreground))" }
            }
          >
            <span className="font-black mr-3 opacity-50">{String.fromCharCode(65 + idx)}.</span>
            {opt}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-3">
        {currentQ > 0 && (
          <Button
            variant="outline"
            onClick={() => setCurrentQ((q) => q - 1)}
            className="rounded-xl"
          >
            আগে
          </Button>
        )}
        {currentQ < questions.length - 1 ? (
          <Button
            onClick={() => setCurrentQ((q) => q + 1)}
            disabled={selected[currentQ] === null}
            className="flex-1 rounded-xl py-5 font-bold"
            style={{ background: subjectColor, color: "#fff" }}
          >
            পরের প্রশ্ন
          </Button>
        ) : (
          <Button
            onClick={submitQuiz}
            disabled={selected.some((s) => s === null)}
            className="flex-1 rounded-xl py-5 font-bold"
            style={{ background: subjectColor, color: "#fff" }}
          >
            জমা দাও
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Suggestion Category Badge ────────────────────────────────────────────────
function SuggestionBadge({ category }: { category: CategoryKey }) {
  const meta = CATEGORY_META[category];
  if (!meta) return null;
  return (
    <Link to="/suggestions">
      <div
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all hover:opacity-80"
        style={{ background: meta.bg, color: meta.color, borderColor: meta.border }}
      >
        <span style={{ color: meta.color }}>{meta.icon}</span>
        {meta.bn}
      </div>
    </Link>
  );
}

// ─── Reading Toolbar ──────────────────────────────────────────────────────────
function ReadingToolbar({
  wordCount,
  fontScale,
  setFontScale,
  activeColor,
  setActiveColor,
  onCopy,
  copied,
  onClearHighlights,
}: {
  wordCount: number;
  fontScale: number;
  setFontScale: (fn: (s: number) => number) => void;
  activeColor: string;
  setActiveColor: (c: string) => void;
  onCopy: () => void;
  copied: boolean;
  onClearHighlights: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className="flex items-center bg-background border border-border/60 rounded-full overflow-hidden shadow-sm"
      style={{
        height: 34,
        width: open ? 330 : 34,
        transition: "width 0.42s cubic-bezier(0.77,0,0.175,1)",
      }}
    >
      <div
        className="flex items-center gap-0.5 pl-2 flex-1 overflow-hidden whitespace-nowrap"
        style={{
          opacity: open ? 1 : 0,
          transform: open ? "translateX(0)" : "translateX(10px)",
          transition: open
            ? "opacity 0.2s 0.2s, transform 0.2s 0.2s"
            : "opacity 0.15s 0s, transform 0.2s 0s",
          pointerEvents: open ? "all" : "none",
        }}
      >
        <button
          onClick={onCopy}
          className="inline-flex items-center gap-1 px-2 py-[3px] rounded-full border border-border/60 bg-muted/60 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:border-border transition-colors shrink-0"
        >
          {copied ? (
            <>
              <Check className="h-2.5 w-2.5 text-green-500" />
              <span>copied</span>
            </>
          ) : (
            <>
              <Copy className="h-2.5 w-2.5" />
              <span>copy</span>
            </>
          )}
        </button>
        <div className="w-px h-3 bg-border/50 mx-1.5 shrink-0" />
        <button
          onClick={() => setFontScale((s) => Math.max(0.85, s - 0.1))}
          className="w-5 h-5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
        >
          <Minus className="h-2.5 w-2.5" />
        </button>
        <span className="text-[10px] tabular-nums text-muted-foreground w-7 text-center shrink-0">
          {Math.round(fontScale * 100)}%
        </span>
        <button
          onClick={() => setFontScale((s) => Math.min(1.4, s + 0.1))}
          className="w-5 h-5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
        >
          <Plus className="h-2.5 w-2.5" />
        </button>
        <div className="w-px h-3 bg-border/50 mx-1.5 shrink-0" />
        <span className="text-[10px] text-muted-foreground shrink-0">{wordCount}w</span>
        <div className="w-px h-3 bg-border/50 mx-1.5 shrink-0" />
        <div className="flex items-center gap-1 shrink-0">
          {HL_COLORS.map((c) => (
            <button
              key={c.name}
              onClick={() => setActiveColor(c.name)}
              className="w-3 h-3 rounded-full transition-transform hover:scale-125 shrink-0"
              style={{
                background: c.bg,
                boxShadow:
                  activeColor === c.name
                    ? `0 0 0 1.5px hsl(var(--background)), 0 0 0 3px ${c.text}`
                    : "none",
              }}
              aria-label={c.name}
            />
          ))}
        </div>
        <div className="w-px h-3 bg-border/50 mx-1.5 shrink-0" />
        <button
          onClick={onClearHighlights}
          className="w-5 h-5 rounded-full flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted transition-colors shrink-0"
          aria-label="Clear highlights"
        >
          <Eraser className="h-2.5 w-2.5" />
        </button>
      </div>
      <button
        onClick={() => setOpen((p) => !p)}
        className="w-[34px] h-[34px] rounded-full flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors shrink-0"
        aria-label={open ? "Close toolbar" : "Open toolbar"}
        aria-expanded={open}
      >
        <Plus
          className="h-[14px] w-[14px]"
          style={{
            transform: open ? "rotate(135deg)" : "rotate(0deg)",
            color: open ? "hsl(var(--foreground))" : undefined,
            transition: "transform 0.38s cubic-bezier(0.77,0,0.175,1), color 0.2s",
          }}
        />
      </button>
    </div>
  );
}

// ─── Reading Progress Bar ─────────────────────────────────────────────────────
function ReadingProgressBar({ subjectColor }: { subjectColor: string }) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const handler = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(docHeight > 0 ? (scrollTop / docHeight) * 100 : 0);
    };
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);
  return (
    <div className="fixed top-0 left-0 right-0 z-50 h-[2px] bg-transparent pointer-events-none">
      <div
        className="h-full transition-all duration-100"
        style={{ width: `${progress}%`, background: subjectColor }}
      />
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────
function NoteReader() {
  const { noteId } = Route.useParams();
  const { from } = Route.useSearch();
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const contentRef = useRef<HTMLDivElement>(null);
  const [activeColor, setActiveColor] = useState("yellow");
  const [fontScale, setFontScale] = useState(1);
  const [hlBar, setHlBar] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const fileViewer = useFileViewer();

  const { data: note } = useQuery({
    queryKey: ["note", noteId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("notes")
        .select(
          "*, profiles:author_id(display_name, avatar_url, bio), subjects(name, slug, color), note_files(*)",
        )
        .eq("id", noteId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (note) {
      supabase
        .from("notes")
        .update({ views: (note.views || 0) + 1 })
        .eq("id", noteId)
        .then(() => {});
    }
  }, [noteId]);

  const wordCount = note?.content ? note.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const readingTime = Math.max(1, Math.ceil(wordCount / 200));

  const copyAll = () => {
    if (!note?.content) return;
    navigator.clipboard.writeText(note.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success("Copied to clipboard");
  };

  const applyHighlight = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return;
    const range = sel.getRangeAt(0);
    if (!contentRef.current?.contains(range.commonAncestorContainer)) return;
    const color = HL_COLORS.find((c) => c.name === activeColor)!;
    const span = document.createElement("span");
    span.style.background = color.bg;
    span.style.color = color.text;
    span.style.borderRadius = "3px";
    span.style.padding = "0 2px";
    try {
      range.surroundContents(span);
      sel.removeAllRanges();
      setHlBar(null);
    } catch {
      toast.error("Can't highlight across elements");
    }
  };

  const clearHighlightsInSelection = () => {
    if (!contentRef.current) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const spans = contentRef.current.querySelectorAll("span[style*='background']");
    spans.forEach((span) => {
      if (sel.containsNode(span, true)) {
        const parent = span.parentNode!;
        while (span.firstChild) parent.insertBefore(span.firstChild, span);
        parent.removeChild(span);
      }
    });
    sel.removeAllRanges();
    setHlBar(null);
  };

  useEffect(() => {
    const handler = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || sel.toString().trim().length === 0) {
        setHlBar(null);
        return;
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setHlBar({ x: rect.left + rect.width / 2, y: rect.top + window.scrollY - 56 });
    };
    document.addEventListener("selectionchange", handler);
    return () => document.removeEventListener("selectionchange", handler);
  }, []);

  const deleteNote = async () => {
    if (!confirm("Delete this note?")) return;
    const { error } = await supabase.from("notes").delete().eq("id", noteId);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Note deleted");
    navigate({ to: "/" });
  };

  if (!note) {
    return (
      <Layout>
        <div className="mx-auto max-w-3xl px-4 py-32 text-center">
          <div className="h-1 w-12 rounded-full bg-muted mx-auto mb-6 animate-pulse" />
          <p className="text-muted-foreground text-sm">Loading note...</p>
        </div>
      </Layout>
    );
  }

  const initials = (note.profiles?.display_name || "U")
    .split(" ")
    .map((s: string) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const isAuthor = user?.id === note.author_id;
  const subjectColor = note.subjects?.color || "#6366f1";
  const activeHl = HL_COLORS.find((c) => c.name === activeColor)!;

  return (
    <Layout>
      {/* Reading progress bar */}
      <ReadingProgressBar subjectColor={subjectColor} />

      {/* Highlight popover on text selection */}
      {hlBar && (
        <div
          className="fixed z-50 flex items-center gap-1 rounded-xl border bg-popover/98 backdrop-blur-xl shadow-xl p-1.5"
          style={{
            left: Math.min(Math.max(hlBar.x, 90), window.innerWidth - 90),
            top: hlBar.y,
            transform: "translateX(-50%)",
          }}
        >
          {HL_COLORS.map((c) => (
            <button
              key={c.name}
              onClick={() => setActiveColor(c.name)}
              className="h-6 w-6 rounded-full transition-transform hover:scale-110 flex items-center justify-center"
              style={{
                background: c.bg,
                outline: activeColor === c.name ? `2px solid ${c.bg}` : "none",
                outlineOffset: 2,
              }}
            >
              {activeColor === c.name && (
                <div className="h-2 w-2 rounded-full" style={{ background: c.text }} />
              )}
            </button>
          ))}
          <div className="w-px h-4 bg-border mx-1" />
          <button
            onClick={applyHighlight}
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg transition-colors"
            style={{ background: activeHl.bg, color: activeHl.text }}
          >
            Highlight
          </button>
          <button
            onClick={clearHighlightsInSelection}
            className="flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            ✕
          </button>
        </div>
      )}

      <article className="mx-auto max-w-2xl px-4 sm:px-6 py-6 sm:py-14">
        {/* Back nav */}
        {from === "author" ? (
          <button
            onClick={() => window.history.back()}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back
          </button>
        ) : (
          <Link
            to="/subjects/$slug"
            params={{ slug: note.subjects?.slug || "" }}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors mb-6"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {note.subjects?.name}
          </Link>
        )}

        {/* Hero header */}
        <div className="mb-8 -mx-4 sm:-mx-6 relative overflow-hidden border-b py-8 px-4 sm:px-6 text-center">
          <div className="absolute inset-0 flex items-center overflow-hidden pointer-events-none select-none">
            <div
              className="flex gap-8 whitespace-nowrap font-display font-bold"
              style={{
                fontSize: "8rem",
                color: subjectColor,
                opacity: 0.07,
                lineHeight: 1,
                animation: `marquee ${Math.max(20, note.title.length * 1.5)}s linear infinite`,
              }}
            >
              {Array(12)
                .fill(null)
                .map((_, i) => (
                  <span key={i}>{note.title.toUpperCase()} •</span>
                ))}
            </div>
          </div>
          <div className="relative">
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tighter leading-[1.02] text-balance uppercase mx-auto max-w-2xl">
              {note.title}
            </h1>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground flex-wrap">
              <span>BY</span>
              <span className="inline-flex items-center gap-1.5">
                {note.profiles?.avatar_url && (
                  <Avatar className="h-4 w-4 shrink-0">
                    <AvatarImage src={note.profiles.avatar_url} />
                    <AvatarFallback className="text-[8px] bg-foreground text-background">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                )}
                <Link
                  to="/author/$userId"
                  params={{ userId: note.author_id }}
                  className="font-semibold text-foreground hover:underline underline-offset-2"
                >
                  {note.profiles?.display_name || "Anonymous"}
                </Link>
              </span>
              <span>—</span>
              <span className="font-semibold text-foreground">
                {new Date(note.created_at)
                  .toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
                  .toUpperCase()}
              </span>
              <span>·</span>
              <Eye className="h-3 w-3" />
              <span>{note.views}</span>
              <span>·</span>
              <span>{readingTime} min read</span>
              {(isAuthor || isAdmin) && (
                <>
                  <span>·</span>
                  <Button asChild size="sm" variant="ghost" className="h-6 w-6 p-0">
                    <Link to="/notes/$noteId/edit" params={{ noteId }}>
                      <Edit className="h-3 w-3" />
                    </Link>
                  </Button>
                  <Button size="sm" variant="ghost" className="h-6 w-6 p-0" onClick={deleteNote}>
                    <Trash2 className="h-3 w-3 text-destructive" />
                  </Button>
                </>
              )}
            </div>
            {note.suggestion_category && (
              <div className="mt-3 flex justify-center">
                <SuggestionBadge category={note.suggestion_category as CategoryKey} />
              </div>
            )}
            {note.summary && (
              <p className="mt-4 text-base text-muted-foreground leading-relaxed text-pretty font-light max-w-xl mx-auto">
                {note.summary}
              </p>
            )}
          </div>
        </div>

        {/* ── Sticky Toolbar ── */}
        <div className="sticky top-14 z-20 flex justify-end -mx-4 px-4 sm:-mx-6 sm:px-6 mb-6">
          <ReadingToolbar
            wordCount={wordCount}
            fontScale={fontScale}
            setFontScale={setFontScale}
            activeColor={activeColor}
            setActiveColor={setActiveColor}
            onCopy={copyAll}
            copied={copied}
            onClearHighlights={clearHighlightsInSelection}
          />
        </div>

        {/* Key takeaways */}
        {note.bullet_points && note.bullet_points.length > 0 && (
          <div
            className="mb-8 rounded-xl border p-5"
            style={{ borderColor: `${subjectColor}30`, background: `${subjectColor}06` }}
          >
            <div className="flex items-center gap-2 mb-3 text-sm font-semibold">
              <ListChecks className="h-4 w-4" style={{ color: subjectColor }} /> Key takeaways
            </div>
            <ul className="space-y-2.5">
              {note.bullet_points.map((b: string, i: number) => (
                <li key={i} className="flex gap-3 text-sm leading-relaxed">
                  <div
                    className="h-1.5 w-1.5 rounded-full mt-2 shrink-0"
                    style={{ background: subjectColor }}
                  />
                  {b}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* ── CONTENT CARD (Notion-style) ── */}
        <div
          className="relative rounded-2xl border bg-white dark:bg-card overflow-hidden mb-8"
          style={{
            boxShadow:
              "0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.04), 0 0 0 1px rgba(0,0,0,0.06)",
          }}
        >
          {/* Subject color accent top bar */}
          <div className="h-[3px] w-full" style={{ background: subjectColor }} />

          {/* Content body */}
          <div ref={contentRef} className="select-text px-6 sm:px-9 py-8">
            {renderContent(note.content, fontScale)}
          </div>

          {/* Bottom subtle gradient fade */}
          <div
            className="h-4 w-full"
            style={{
              background: `linear-gradient(to bottom, transparent, ${subjectColor}08)`,
            }}
          />
        </div>

        {/* Attached files */}
        {note.note_files && note.note_files.length > 0 && (
          <div className="mt-2 mb-8">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
                Attached files
              </span>
              <div className="flex-1 h-px bg-border/60" />
            </div>
            <div className="space-y-2">
              {note.note_files.map((f: any, index: number) => (
                <div
                  key={f.id}
                  className="flex items-center gap-3 p-3 rounded-xl border hover:bg-muted/40 transition-colors cursor-pointer group"
                  onClick={() =>
                    fileViewer.open(
                      note.note_files.map((file: any) => ({
                        id: file.id,
                        file_name: file.file_name,
                        file_url: file.file_url,
                        file_type: file.file_type,
                        file_size: file.file_size,
                      })),
                      index,
                    )
                  }
                >
                  <div
                    className="h-9 w-9 flex items-center justify-center rounded-lg shrink-0"
                    style={{ background: `${subjectColor}15` }}
                  >
                    <FileText className="h-4 w-4" style={{ color: subjectColor }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{f.file_name}</div>
                    <div className="text-xs text-muted-foreground">
                      {f.file_size ? `${(f.file_size / 1024).toFixed(0)} KB` : f.file_type}
                    </div>
                  </div>
                  <span
                    className="text-xs font-medium px-2.5 py-1 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity"
                    style={{ background: `${subjectColor}15`, color: subjectColor }}
                  >
                    দেখুন
                  </span>
                  <a href={f.file_url} download={f.file_name} onClick={(e) => e.stopPropagation()}>
                    <Button size="sm" variant="outline" className="h-8 shrink-0">
                      <Download className="h-3.5 w-3.5 sm:mr-1.5" />
                      <span className="hidden sm:inline text-xs">Download</span>
                    </Button>
                  </a>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Vote */}
        <div className="mt-8 pt-3 border-t flex items-center justify-between">
          <span className="text-sm text-muted-foreground">এই note টা কেমন লাগলো?</span>
          <VoteButtons noteId={noteId} subjectColor={subjectColor} />
        </div>

        {/* Quiz */}
        <QuizSection
          noteId={noteId}
          noteContent={note.content}
          noteTitle={note.title}
          subjectColor={subjectColor}
        />

        {/* Author bio */}
        {note.profiles?.bio && (
          <div className="mt-12 pt-8 border-t flex items-start gap-4">
            <Avatar className="h-11 w-11 shrink-0">
              <AvatarImage src={note.profiles?.avatar_url ?? undefined} />
              <AvatarFallback className="bg-foreground text-background text-sm">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div>
              <div className="text-xs text-muted-foreground flex items-center gap-1 mb-1">
                <Sparkles className="h-3 w-3" /> Written by
              </div>
              <div className="font-display font-semibold tracking-tight">
                {note.profiles.display_name}
              </div>
              <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                {note.profiles.bio}
              </p>
            </div>
          </div>
        )}
      </article>

      {fileViewer.state.open && (
        <FileViewer
          files={fileViewer.state.files}
          initialIndex={fileViewer.state.index}
          onClose={fileViewer.close}
          subjectColor={subjectColor}
        />
      )}
    </Layout>
  );
}
