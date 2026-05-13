import { createFileRoute } from "@tanstack/react-router";
import { useState, useEffect, useRef } from "react";
import { Play, Pause, RotateCcw, Coffee, Brain } from "lucide-react";
import { Layout } from "@/components/Layout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/timer")({
  head: () => ({ meta: [{ title: "Study timer — StudyHub" }] }),
  component: TimerPage,
});

const PRESETS = [
  { label: "Pomodoro", focus: 25, brk: 5, icon: Brain },
  { label: "Deep work", focus: 50, brk: 10, icon: Brain },
  { label: "Quick", focus: 15, brk: 3, icon: Coffee },
];

function TimerPage() {
  const [focusMin, setFocusMin] = useState(25);
  const [breakMin, setBreakMin] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [mode, setMode] = useState<"focus" | "break">("focus");
  const [completed, setCompleted] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!running) { if (intervalRef.current) clearInterval(intervalRef.current); return; }
    intervalRef.current = setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          if (mode === "focus") {
            toast.success("Focus session done! Time for a break.");
            setCompleted((c) => c + 1);
            setMode("break");
            return breakMin * 60;
          } else {
            toast.success("Break over. Back to focus!");
            setMode("focus");
            return focusMin * 60;
          }
        }
        return s - 1;
      });
    }, 1000);
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, mode, focusMin, breakMin]);

  const reset = () => { setRunning(false); setMode("focus"); setSecondsLeft(focusMin * 60); };

  const applyPreset = (f: number, b: number) => {
    setFocusMin(f); setBreakMin(b);
    setMode("focus"); setSecondsLeft(f * 60); setRunning(false);
  };

  const mm = Math.floor(secondsLeft / 60).toString().padStart(2, "0");
  const ss = (secondsLeft % 60).toString().padStart(2, "0");
  const total = mode === "focus" ? focusMin * 60 : breakMin * 60;
  const progress = ((total - secondsLeft) / total) * 100;

  return (
    <Layout>
      <div className="mx-auto max-w-3xl px-4 sm:px-6 py-12">
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-center">Study timer</h1>
        <p className="text-center text-muted-foreground mt-2">Focus deeply with the pomodoro technique</p>

        <Card className="mt-10 overflow-hidden">
          <div className={`p-12 text-center transition-colors ${mode === "focus" ? "bg-paper" : "bg-accent/40"}`}>
            <div className="inline-flex items-center gap-2 mb-4 text-xs font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-background/60 backdrop-blur">
              {mode === "focus" ? <><Brain className="h-3.5 w-3.5" /> Focus</> : <><Coffee className="h-3.5 w-3.5" /> Break</>}
            </div>
            <div className="font-display text-7xl sm:text-9xl font-bold tabular-nums tracking-tight">{mm}:{ss}</div>

            <div className="mt-6 max-w-md mx-auto h-2 rounded-full bg-background/60 overflow-hidden">
              <div className="h-full bg-foreground transition-all duration-1000" style={{ width: `${progress}%` }} />
            </div>

            <div className="mt-8 flex justify-center gap-3">
              <Button size="lg" onClick={() => setRunning((r) => !r)} className="bg-foreground text-background hover:bg-foreground/90 min-w-[140px] h-12 rounded-xl ">
                {running ? <><Pause className="h-5 w-5 mr-2" />Pause</> : <><Play className="h-5 w-5 mr-2" />Start</>}
              </Button>
              <Button size="lg" variant="outline" onClick={reset} className="h-12 rounded-xl"><RotateCcw className="h-5 w-5" /></Button>
            </div>
          </div>

          <div className="p-6 border-t">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Sessions completed today</span>
              <span className="font-display text-2xl font-bold">{completed}</span>
            </div>
          </div>
        </Card>

        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3">
          {PRESETS.map((p) => {
            const Icon = p.icon;
            const active = focusMin === p.focus && breakMin === p.brk;
            return (
              <button key={p.label} onClick={() => applyPreset(p.focus, p.brk)}
                className={`rounded-xl border p-4 text-left transition-all ${active ? "border-brand bg-brand/5 shadow-soft" : "hover:border-foreground/30"}`}>
                <Icon className="h-5 w-5 text-brand mb-2" />
                <div className="font-medium">{p.label}</div>
                <div className="text-xs text-muted-foreground">{p.focus} min focus · {p.brk} min break</div>
              </button>
            );
          })}
        </div>
      </div>
    </Layout>
  );
}
