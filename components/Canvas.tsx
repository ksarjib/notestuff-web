"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Rect, Circle, Text, Line, Transformer } from "react-konva";
import Konva from "konva";

type Tool = "select" | "text" | "heading" | "bullet" | "rect" | "circle" | "brush" | "pencil";

type CanvasObject =
  | { id: string; type: "rect"; x: number; y: number; width: number; height: number; fill: string }
  | { id: string; type: "circle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string; fontStyle?: string; fontWeight?: string }
  | { id: string; type: "line"; points: number[]; stroke: string; strokeWidth: number; tension: number };

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const textEditRef = useRef<HTMLTextAreaElement>(null);

  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 500 });

  const [tool, setTool] = useState<Tool>("text"); // default is text
  const [objects, setObjects] = useState<CanvasObject[]>([
    { id: "demo-heading", type: "text", x: 40, y: 30, text: "My Note Title", fontSize: 36, fill: "#111827", fontWeight: "bold" },
    { id: "demo-body", type: "text", x: 40, y: 90, text: "Click anywhere to add text\u2026", fontSize: 18, fill: "#374151" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState("#111827");
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [editPos, setEditPos] = useState({ x: 0, y: 0, fontSize: 18 });

  useEffect(() => {
    setMounted(true);
    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setSize({
          width: Math.max(320, rect.width - 16),
          height: Math.max(320, rect.height - 16),
        });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", updateSize);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (editingTextId) return;
      if ((e.key === "Delete" || e.key === "Backspace") && selectedId) {
        e.preventDefault();
        setObjects((prev) => prev.filter((o) => o.id !== selectedId));
        setSelectedId(null);
        transformerRef.current?.nodes([]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selectedId, editingTextId]);

  const startTextEdit = (id: string, text: string, x: number, y: number, fontSize = 18) => {
    setEditingTextId(id);
    setEditingValue(text);
    setEditPos({ x, y, fontSize });
    setTimeout(() => textEditRef.current?.focus(), 10);
  };

  const finishTextEdit = () => {
    if (!editingTextId) return;
    setObjects((prev) =>
      prev.map((o) =>
        o.id === editingTextId && o.type === "text"
          ? { ...o, text: editingValue.trim() || " " }
          : o
      )
    );
    setEditingTextId(null);
  };

  const createTextAt = (pos: { x: number; y: number }, style: "text" | "heading" | "bullet" = "text") => {
    const id = crypto.randomUUID();
    let text = "";
    let fontSize = 18;
    let fontWeight: string | undefined;
    let fontStyle: string | undefined;

    if (style === "heading") {
      text = "Heading";
      fontSize = 32;
      fontWeight = "bold";
    } else if (style === "bullet") {
      text = "\u2022 ";
      fontSize = 18;
    } else {
      text = "";
      fontSize = 18;
    }

    const newObj: CanvasObject = {
      id,
      type: "text",
      x: pos.x,
      y: pos.y - fontSize / 2,
      text,
      fontSize,
      fill: strokeColor,
      fontWeight,
      fontStyle,
    };

    setObjects((prev) => [...prev, newObj]);
    setTool("text");
    setTimeout(() => startTextEdit(id, text, newObj.x, newObj.y, fontSize), 30);
  };

  const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (e.target === e.target.getStage()) {
      setSelectedId(null);
      transformerRef.current?.nodes([]);
    }
  };

  const handleSelect = (id: string) => {
    if (tool !== "select") return;
    setSelectedId(id);
    const node = stageRef.current?.findOne("#" + id);
    if (node && transformerRef.current) {
      transformerRef.current.nodes([node]);
      transformerRef.current.getLayer()?.batchDraw();
    }
  };

  const getPointer = () => stageRef.current?.getPointerPosition() ?? null;

  const handlePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const pos = getPointer();
    if (!pos) return;

    if (tool === "text" || tool === "heading" || tool === "bullet") {
      if (e.target === e.target.getStage()) {
        createTextAt(pos, tool === "text" ? "text" : tool);
      }
      return;
    }

    if (tool === "select") {
      checkDeselect(e);
      return;
    }

    const id = crypto.randomUUID();

    if (tool === "rect") {
      setObjects((prev) => [...prev, { id, type: "rect", x: pos.x - 40, y: pos.y - 30, width: 90, height: 60, fill: fillColor }]);
      setTool("select");
    } else if (tool === "circle") {
      setObjects((prev) => [...prev, { id, type: "circle", x: pos.x, y: pos.y, radius: 36, fill: fillColor }]);
      setTool("select");
    } else if (tool === "brush" || tool === "pencil") {
      setIsDrawing(true);
      setObjects((prev) => [
        ...prev,
        {
          id,
          type: "line",
          points: [pos.x, pos.y],
          stroke: strokeColor,
          strokeWidth: tool === "pencil" ? Math.max(1, Math.round(strokeWidth / 2)) : strokeWidth,
          tension: tool === "pencil" ? 0 : 0.4,
        },
      ]);
    }
  };

  const handlePointerMove = () => {
    if (!isDrawing || (tool !== "brush" && tool !== "pencil")) return;
    const pos = getPointer();
    if (!pos) return;
    setObjects((prev) => {
      const last = prev[prev.length - 1];
      if (!last || last.type !== "line") return prev;
      return [...prev.slice(0, -1), { ...last, points: [...last.points, pos.x, pos.y] }];
    });
  };

  const handlePointerUp = () => setIsDrawing(false);

  const clearCanvas = () => {
    setObjects([]);
    setSelectedId(null);
    transformerRef.current?.nodes([]);
  };

  const exportSnapshot = useCallback(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const tr = transformerRef.current;
    const nodes = tr?.nodes() ?? [];
    tr?.nodes([]);
    tr?.getLayer()?.batchDraw();
    const dataURL = stage.toDataURL({ pixelRatio: 2 });
    const link = document.createElement("a");
    link.download = `notestuff-${Date.now()}.png`;
    link.href = dataURL;
    link.click();
    tr?.nodes(nodes);
    tr?.getLayer()?.batchDraw();
  }, []);

  if (!mounted) {
    return <div className="flex-1 flex items-center justify-center text-zinc-400">Loading note\u2026</div>;
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b bg-white dark:bg-zinc-950 text-sm shrink-0">
        <div className="flex flex-wrap gap-1">
          {([
            ["text", "Text"],
            ["heading", "Heading"],
            ["bullet", "Bullet"],
            ["select", "Select"],
            ["rect", "Rect"],
            ["circle", "Circle"],
            ["brush", "Brush"],
            ["pencil", "Pencil"],
          ] as [Tool, string][]).map(([t, label]) => (
            <button
              key={t}
              onClick={() => {
                setTool(t);
                setSelectedId(null);
                transformerRef.current?.nodes([]);
              }}
              className={`px-3 py-1.5 rounded-md transition ${
                tool === t
                  ? "bg-blue-600 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 ml-2">
          <label className="flex items-center gap-1 text-xs">
            Color
            <input type="color" value={strokeColor} onChange={(e) => setStrokeColor(e.target.value)} className="w-7 h-7 rounded cursor-pointer border" />
          </label>
          <label className="flex items-center gap-1 text-xs">
            Fill
            <input type="color" value={fillColor} onChange={(e) => setFillColor(e.target.value)} className="w-7 h-7 rounded cursor-pointer border" />
          </label>
          <label className="flex items-center gap-1 text-xs">
            Size
            <input type="range" min={1} max={24} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} className="w-20" />
            <span className="w-5">{strokeWidth}</span>
          </label>
        </div>

        <div className="ml-auto flex gap-2">
          <button onClick={exportSnapshot} className="px-3 py-1.5 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300">
            Snapshot
          </button>
          <button onClick={clearCanvas} className="px-3 py-1.5 rounded-md bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300">
            Clear
          </button>
        </div>
      </div>

      <div ref={containerRef} className="flex-1 relative overflow-hidden bg-zinc-50 dark:bg-zinc-900 p-2">
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onMouseDown={handlePointerDown}
          onMouseMove={handlePointerMove}
          onMouseUp={handlePointerUp}
          onTouchStart={handlePointerDown}
          onTouchMove={handlePointerMove}
          onTouchEnd={handlePointerUp}
          style={{ background: "white", borderRadius: "0.5rem", boxShadow: "0 1px 3px rgb(0 0 0 / 0.08)" }}
        >
          <Layer>
            {objects.map((obj) => {
              const common = {
                id: obj.id,
                draggable: tool === "select",
                onClick: () => handleSelect(obj.id),
                onTap: () => handleSelect(obj.id),
              };

              if (obj.type === "rect") return <Rect key={obj.id} {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} fill={obj.fill} />;
              if (obj.type === "circle") return <Circle key={obj.id} {...common} x={obj.x} y={obj.y} radius={obj.radius} fill={obj.fill} />;
              if (obj.type === "text") {
                return (
                  <Text
                    key={obj.id}
                    {...common}
                    x={obj.x}
                    y={obj.y}
                    text={obj.text}
                    fontSize={obj.fontSize}
                    fill={obj.fill}
                    fontStyle={obj.fontStyle}
                    fontWeight={obj.fontWeight}
                    onDblClick={() => startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)}
                    onDblTap={() => startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)}
                  />
                );
              }
              if (obj.type === "line") {
                return (
                  <Line
                    key={obj.id}
                    {...common}
                    points={obj.points}
                    stroke={obj.stroke}
                    strokeWidth={obj.strokeWidth}
                    tension={obj.tension}
                    lineCap="round"
                    lineJoin="round"
                  />
                );
              }
              return null;
            })}
            <Transformer
              ref={transformerRef}
              boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)}
            />
          </Layer>
        </Stage>

        {editingTextId && (
          <textarea
            ref={textEditRef}
            value={editingValue}
            onChange={(e) => setEditingValue(e.target.value)}
            onBlur={finishTextEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                finishTextEdit();
              }
              if (e.key === "Escape") finishTextEdit();
            }}
            className="absolute z-20 border-2 border-blue-500 rounded px-2 py-1 bg-white shadow-lg outline-none resize-none"
            style={{
              left: editPos.x + 8,
              top: editPos.y + 8,
              minWidth: 180,
              fontSize: editPos.fontSize,
              lineHeight: 1.3,
            }}
          />
        )}
      </div>
    </div>
  );
}
