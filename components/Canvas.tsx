"use client";

import { useEffect, useRef, useState } from "react";
import { Stage, Layer, Rect, Circle, Text, Line, Transformer } from "react-konva";
import Konva from "konva";

type Tool = "select" | "text" | "rect" | "circle" | "brush" | "pencil";

type CanvasObject =
  | { id: string; type: "rect"; x: number; y: number; width: number; height: number; fill: string }
  | { id: string; type: "circle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string }
  | { id: string; type: "line"; points: number[]; stroke: string; strokeWidth: number; tension: number };

export default function Canvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);

  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 500 });

  const [tool, setTool] = useState<Tool>("select");
  const [objects, setObjects] = useState<CanvasObject[]>([
    { id: "demo-rect", type: "rect", x: 60, y: 40, width: 160, height: 90, fill: "#3b82f6" },
    { id: "demo-circle", type: "circle", x: 280, y: 120, radius: 48, fill: "#ef4444" },
    { id: "demo-text", type: "text", x: 80, y: 180, text: "Click me · Drag me", fontSize: 20, fill: "#171717" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState("#171717");
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);

  useEffect(() => {
    setMounted(true);

    const updateSize = () => {
      if (containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        setSize({
          width: Math.max(300, rect.width - 16),
          height: Math.max(300, rect.height - 16),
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

  const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const clickedOnEmpty = e.target === e.target.getStage();
    if (clickedOnEmpty) {
      setSelectedId(null);
      if (transformerRef.current) {
        transformerRef.current.nodes([]);
      }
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

  const getPointer = () => {
    const stage = stageRef.current;
    if (!stage) return null;
    return stage.getPointerPosition();
  };

  const handlePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (tool === "select") {
      checkDeselect(e);
      return;
    }

    const pos = getPointer();
    if (!pos) return;

    const id = crypto.randomUUID();

    if (tool === "rect") {
      setObjects((prev) => [
        ...prev,
        { id, type: "rect", x: pos.x - 40, y: pos.y - 30, width: 80, height: 60, fill: fillColor },
      ]);
      setTool("select");
    } else if (tool === "circle") {
      setObjects((prev) => [
        ...prev,
        { id, type: "circle", x: pos.x, y: pos.y, radius: 36, fill: fillColor },
      ]);
      setTool("select");
    } else if (tool === "text") {
      setObjects((prev) => [
        ...prev,
        { id, type: "text", x: pos.x, y: pos.y - 10, text: "New text", fontSize: 20, fill: strokeColor },
      ]);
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

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    setObjects([]);
    setSelectedId(null);
    if (transformerRef.current) transformerRef.current.nodes([]);
  };

  if (!mounted) {
    return (
      <div className="flex-1 flex items-center justify-center text-zinc-400">
        Loading canvas…
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b bg-white dark:bg-zinc-950 text-sm shrink-0">
        <div className="flex flex-wrap gap-1">
          {(["select", "text", "rect", "circle", "brush", "pencil"] as Tool[]).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTool(t);
                setSelectedId(null);
                if (transformerRef.current) transformerRef.current.nodes([]);
              }}
              className={`px-3 py-1.5 rounded-md capitalize transition ${
                tool === t
                  ? "bg-blue-600 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 ml-2">
          <label className="flex items-center gap-1 text-xs">
            Fill
            <input type="color" value={fillColor} onChange={(e) => setFillColor(e.target.value)} className="w-7 h-7 rounded cursor-pointer border" />
          </label>
          <label className="flex items-center gap-1 text-xs">
            Stroke
            <input type="color" value={strokeColor} onChange={(e) => setStrokeColor(e.target.value)} className="w-7 h-7 rounded cursor-pointer border" />
          </label>
          <label className="flex items-center gap-1 text-xs">
            Size
            <input
              type="range"
              min={1}
              max={24}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-20"
            />
            <span className="w-5">{strokeWidth}</span>
          </label>
        </div>

        <button
          onClick={clearCanvas}
          className="ml-auto px-3 py-1.5 rounded-md bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300"
        >
          Clear
        </button>
      </div>

      <div ref={containerRef} className="flex-1 relative overflow-hidden bg-zinc-100 dark:bg-zinc-900 p-2">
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
          style={{ background: "white", borderRadius: "0.5rem", boxShadow: "0 1px 3px rgb(0 0 0 / 0.1)" }}
        >
          <Layer>
            {objects.map((obj) => {
              const common = {
                id: obj.id,
                draggable: tool === "select",
                onClick: () => handleSelect(obj.id),
                onTap: () => handleSelect(obj.id),
              };

              if (obj.type === "rect") {
                return <Rect key={obj.id} {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} fill={obj.fill} />;
              }
              if (obj.type === "circle") {
                return <Circle key={obj.id} {...common} x={obj.x} y={obj.y} radius={obj.radius} fill={obj.fill} />;
              }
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
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 10 || newBox.height < 10) return oldBox;
                return newBox;
              }}
            />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
