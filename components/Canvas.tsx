"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Rect, Circle, Ellipse, Text, Line, RegularPolygon, Image as KonvaImage, Group, Transformer } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import { supabase } from "@/lib/supabase";
import { Type, Heading, List, MousePointer2, Table, Image as ImageIcon, Brush, Pencil, Shapes, Camera, Trash2, StickyNote, Save, Users, Send } from "lucide-react";

type Tool = "select" | "text" | "heading" | "bullet" | "brush" | "pencil" | "image" | "table" | "sticky" | "rect" | "circle" | "oval" | "line" | "triangle";

type CanvasObject = { id: string; type: string; x?: number; y?: number; text?: string; fontSize?: number; fill?: string; [key: string]: any };

export default function Canvas({ userId, currentNoteId, title, onSaved, onChange }: { userId?: string | null; currentNoteId?: string | null; title?: string; onSaved?: () => void; onChange?: () => void }) {
  const [objects, setObjects] = useState<CanvasObject[]>([
    { id: "demo-heading", type: "text", x: 40, y: 30, text: "My Note Title", fontSize: 36, fill: "#111827" },
    { id: "demo-body", type: "text", x: 40, y: 90, text: "Click empty space to type…", fontSize: 18, fill: "#374151" },
  ]);
  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 500 });
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  useEffect(() => {
    setMounted(true);
    const update = () => {
      if (containerRef.current) {
        const r = containerRef.current.getBoundingClientRect();
        setSize({ width: Math.max(320, r.width - 8), height: Math.max(320, r.height - 8) });
      }
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  if (!mounted) return <div className="flex-1 flex items-center justify-center text-zinc-400">Loading…</div>;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-3 py-2 border-b bg-white dark:bg-zinc-900 text-sm">
        <span className="text-zinc-500">Canvas (build restored)</span>
        <button onClick={() => alert("Save coming back")} className="ml-auto p-2 rounded-lg bg-blue-50 text-blue-700">Save</button>
      </div>
      <div ref={containerRef} className="flex-1 relative bg-white" style={{ minHeight: "50vh" }}>
        <Stage ref={stageRef} width={size.width} height={size.height} style={{ background: "#fff" }}>
          <Layer>
            {objects.map((o) => o.type === "text" ? <Text key={o.id} x={o.x} y={o.y} text={o.text || ""} fontSize={o.fontSize || 18} fill={o.fill || "#111827"} /> : null)}
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
