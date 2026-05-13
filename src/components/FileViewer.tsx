import { useState, useRef, useEffect, useCallback } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  FileText,
  Image,
  Video,
  Music,
  File,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";

// ─── Types ────────────────────────────────────────────────────────────────────
export interface ViewableFile {
  id: string;
  file_name: string;
  file_url: string;
  file_type: string; // MIME type
  file_size?: number;
}

interface FileViewerProps {
  files: ViewableFile[];
  initialIndex?: number;
  onClose: () => void;
  subjectColor?: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function getFileCategory(mimeType: string): "pdf" | "image" | "video" | "audio" | "other" {
  if (mimeType === "application/pdf") return "pdf";
  if (mimeType.startsWith("image/")) return "image";
  if (mimeType.startsWith("video/")) return "video";
  if (mimeType.startsWith("audio/")) return "audio";
  return "other";
}

function formatBytes(bytes?: number) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ mime, size = 5, color }: { mime: string; size?: number; color?: string }) {
  const cat = getFileCategory(mime);
  const cls = `h-${size} w-${size}`;
  const style = color ? { color } : {};
  if (cat === "pdf") return <FileText className={cls} style={style} />;
  if (cat === "image") return <Image className={cls} style={style} />;
  if (cat === "video") return <Video className={cls} style={style} />;
  if (cat === "audio") return <Music className={cls} style={style} />;
  return <File className={cls} style={style} />;
}

// ─── PDF Viewer ───────────────────────────────────────────────────────────────
function PDFViewer({ file, color }: { file: ViewableFile; color: string }) {
  const [loading, setLoading] = useState(true);
  return (
    <div className="flex flex-col h-full">
      {loading && (
        <div className="absolute inset-0 flex items-center justify-center z-10">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin" style={{ color }} />
            <span className="text-sm text-muted-foreground">লোড হচ্ছে...</span>
          </div>
        </div>
      )}
      <iframe
        src={`${file.file_url}#toolbar=1&navpanes=0&scrollbar=1`}
        className="w-full flex-1 rounded-b-xl"
        style={{ border: "none", minHeight: 0 }}
        onLoad={() => setLoading(false)}
        title={file.file_name}
      />
    </div>
  );
}

// ─── Image Viewer ─────────────────────────────────────────────────────────────
function ImageViewer({ file, color }: { file: ViewableFile; color: string }) {
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [loading, setLoading] = useState(true);
  const [dragging, setDragging] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [startPos, setStartPos] = useState({ x: 0, y: 0 });
  const imgRef = useRef<HTMLImageElement>(null);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    setZoom((z) => Math.min(5, Math.max(0.5, z - e.deltaY * 0.001)));
  }, []);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (zoom <= 1) return;
    setDragging(true);
    setStartPos({ x: e.clientX - pos.x, y: e.clientY - pos.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!dragging) return;
    setPos({ x: e.clientX - startPos.x, y: e.clientY - startPos.y });
  };

  const resetView = () => {
    setZoom(1);
    setRotation(0);
    setPos({ x: 0, y: 0 });
  };

  return (
    <div className="flex flex-col h-full">
      {/* Image Controls */}
      <div className="flex items-center gap-2 px-4 py-2 border-b bg-muted/30 shrink-0">
        <button
          onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          onClick={resetView}
          className="text-xs font-mono tabular-nums text-muted-foreground hover:text-foreground px-2 py-1 rounded-md hover:bg-muted transition-colors min-w-[52px] text-center"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          onClick={() => setZoom((z) => Math.min(5, z + 0.25))}
          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
        <div className="w-px h-4 bg-border mx-1" />
        <button
          onClick={() => setRotation((r) => (r + 90) % 360)}
          className="h-7 w-7 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
        >
          <RotateCw className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Canvas */}
      <div
        className="flex-1 overflow-hidden flex items-center justify-center relative"
        style={{
          background: "repeating-conic-gradient(hsl(var(--muted)/60%) 0% 25%, transparent 0% 50%) 0 0 / 20px 20px",
          cursor: zoom > 1 ? (dragging ? "grabbing" : "grab") : "default",
        }}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={() => setDragging(false)}
        onMouseLeave={() => setDragging(false)}
      >
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 z-10">
            <Loader2 className="h-8 w-8 animate-spin" style={{ color }} />
          </div>
        )}
        <img
          ref={imgRef}
          src={file.file_url}
          alt={file.file_name}
          onLoad={() => setLoading(false)}
          draggable={false}
          className="max-h-full max-w-full object-contain select-none shadow-2xl"
          style={{
            transform: `translate(${pos.x}px, ${pos.y}px) scale(${zoom}) rotate(${rotation}deg)`,
            transition: dragging ? "none" : "transform 0.15s ease",
          }}
        />
      </div>
    </div>
  );
}

// ─── Video Viewer ─────────────────────────────────────────────────────────────
function VideoViewer({ file }: { file: ViewableFile }) {
  return (
    <div className="flex items-center justify-center h-full bg-black rounded-b-xl">
      <video
        src={file.file_url}
        controls
        className="max-h-full max-w-full"
        style={{ outline: "none" }}
        title={file.file_name}
      />
    </div>
  );
}

// ─── Audio Viewer ─────────────────────────────────────────────────────────────
function AudioViewer({ file, color }: { file: ViewableFile; color: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-8 p-8">
      <div
        className="h-32 w-32 rounded-3xl flex items-center justify-center"
        style={{ background: `${color}15`, border: `2px solid ${color}30` }}
      >
        <Music className="h-14 w-14" style={{ color }} />
      </div>
      <div className="text-center">
        <p className="font-semibold text-lg">{file.file_name}</p>
        {file.file_size && (
          <p className="text-sm text-muted-foreground mt-1">{formatBytes(file.file_size)}</p>
        )}
      </div>
      <audio src={file.file_url} controls className="w-full max-w-sm" />
    </div>
  );
}

// ─── Other File Viewer ────────────────────────────────────────────────────────
function OtherViewer({ file, color }: { file: ViewableFile; color: string }) {
  return (
    <div className="flex flex-col items-center justify-center h-full gap-6 p-8">
      <div
        className="h-28 w-28 rounded-3xl flex items-center justify-center"
        style={{ background: `${color}10`, border: `2px solid ${color}20` }}
      >
        <FileIcon mime={file.file_type} size={12} color={color} />
      </div>
      <div className="text-center">
        <p className="font-semibold text-lg text-balance">{file.file_name}</p>
        <p className="text-sm text-muted-foreground mt-1">
          {file.file_type} {file.file_size ? `· ${formatBytes(file.file_size)}` : ""}
        </p>
      </div>
      <p className="text-sm text-muted-foreground text-center max-w-xs">
        এই ফাইল ধরনটি সরাসরি দেখা যায় না। নিচের বাটন থেকে ডাউনলোড করুন।
      </p>
      <div className="flex gap-3">
        <Button asChild variant="outline" className="rounded-xl gap-2">
          <a href={file.file_url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" /> নতুন ট্যাবে খুলুন
          </a>
        </Button>
        <Button asChild className="rounded-xl gap-2" style={{ background: color, color: "#fff" }}>
          <a href={file.file_url} download={file.file_name}>
            <Download className="h-4 w-4" /> ডাউনলোড
          </a>
        </Button>
      </div>
    </div>
  );
}

// ─── Main FileViewer Modal ────────────────────────────────────────────────────
export function FileViewer({
  files,
  initialIndex = 0,
  onClose,
  subjectColor = "#6366f1",
}: FileViewerProps) {
  const [idx, setIdx] = useState(initialIndex);
  const [fullscreen, setFullscreen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const file = files[idx];
  const category = getFileCategory(file.file_type);
  const hasMultiple = files.length > 1;

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && idx > 0) setIdx((i) => i - 1);
      if (e.key === "ArrowRight" && idx < files.length - 1) setIdx((i) => i + 1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [idx, files.length, onClose]);

  // Fullscreen API
  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen();
      setFullscreen(true);
    } else {
      document.exitFullscreen();
      setFullscreen(false);
    }
  };

  useEffect(() => {
    const handler = () => setFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Trap scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div
        ref={containerRef}
        className="relative z-10 w-full max-w-5xl rounded-2xl border bg-background shadow-2xl flex flex-col overflow-hidden"
        style={{
          height: fullscreen ? "100dvh" : "min(90dvh, 800px)",
          maxWidth: fullscreen ? "100vw" : undefined,
          borderRadius: fullscreen ? 0 : undefined,
          borderColor: `${subjectColor}30`,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center gap-3 px-4 py-3 border-b shrink-0 bg-background/95">
          {/* File icon + name */}
          <div
            className="h-8 w-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `${subjectColor}15` }}
          >
            <FileIcon mime={file.file_type} size={4} color={subjectColor} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate leading-tight">{file.file_name}</p>
            <p className="text-xs text-muted-foreground capitalize leading-tight">
              {category === "other" ? file.file_type : category}
              {file.file_size ? ` · ${formatBytes(file.file_size)}` : ""}
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1 shrink-0">
            <a
              href={file.file_url}
              download={file.file_name}
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <Download className="h-4 w-4" />
            </a>
            <a
              href={file.file_url}
              target="_blank"
              rel="noopener noreferrer"
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <ExternalLink className="h-4 w-4" />
            </a>
            <button
              onClick={toggleFullscreen}
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              {fullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
            <div className="w-px h-4 bg-border mx-0.5" />
            <button
              onClick={onClose}
              className="h-8 w-8 flex items-center justify-center rounded-lg hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Viewer Area */}
        <div className="flex-1 overflow-hidden relative">
          {category === "pdf" && <PDFViewer file={file} color={subjectColor} />}
          {category === "image" && <ImageViewer file={file} color={subjectColor} />}
          {category === "video" && <VideoViewer file={file} />}
          {category === "audio" && <AudioViewer file={file} color={subjectColor} />}
          {category === "other" && <OtherViewer file={file} color={subjectColor} />}
        </div>

        {/* Multi-file navigation footer */}
        {hasMultiple && (
          <div className="flex items-center gap-3 px-4 py-3 border-t bg-muted/30 shrink-0">
            <button
              onClick={() => setIdx((i) => i - 1)}
              disabled={idx === 0}
              className="h-8 w-8 flex items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            {/* Thumbnail strip */}
            <div className="flex-1 flex items-center gap-2 overflow-x-auto scrollbar-none">
              {files.map((f, i) => (
                <button
                  key={f.id}
                  onClick={() => setIdx(i)}
                  className="shrink-0 h-10 rounded-lg border-2 transition-all overflow-hidden flex items-center justify-center"
                  style={{
                    width: getFileCategory(f.file_type) === "image" ? "auto" : "2.5rem",
                    maxWidth: "5rem",
                    borderColor: i === idx ? subjectColor : "transparent",
                    background: i === idx ? `${subjectColor}10` : "hsl(var(--muted))",
                  }}
                >
                  {getFileCategory(f.file_type) === "image" ? (
                    <img
                      src={f.file_url}
                      alt={f.file_name}
                      className="h-10 w-auto object-cover"
                    />
                  ) : (
                    <FileIcon mime={f.file_type} size={4} color={i === idx ? subjectColor : undefined} />
                  )}
                </button>
              ))}
            </div>

            <span className="text-xs font-mono text-muted-foreground shrink-0">
              {idx + 1} / {files.length}
            </span>

            <button
              onClick={() => setIdx((i) => i + 1)}
              disabled={idx === files.length - 1}
              className="h-8 w-8 flex items-center justify-center rounded-lg border hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useFileViewer() {
  const [state, setState] = useState<{
    open: boolean;
    files: ViewableFile[];
    index: number;
  }>({ open: false, files: [], index: 0 });

  const open = (files: ViewableFile[], index = 0) =>
    setState({ open: true, files, index });

  const close = () => setState((s) => ({ ...s, open: false }));

  return { state, open, close };
}
