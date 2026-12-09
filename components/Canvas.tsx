"use client";

import { useRef, useState } from "react";
import { Stage, Layer, Rect, Circle, Text, Line, Transformer } from "react-konva";
import Konva from "konva";

type Tool = "select" | "text" | "rect" | "circle" | "brush" | "pencil";

type CanvasObject =
  | { id: string; type: "rect"; x: number; y: number; width: number; height: number; fill: string }
  | { id: string; type: "circle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string }
  | { id: string; type: "line"; points: number[]; stroke: string; strokeWidth: number; tension: number };

export default function Canvas() {
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [objects, setObjects] = useState<CanvasObject[]>([
    { id: "demo-rect", type: "rect", x: 80, y: 60, width: 180, height: 100, fill: "#3b82f6" },
    { id: "demo-circle", type: "circle", x: 320, y: 140, radius: 50, fill: "#ef4444" },
    { id: "demo-text", type: "text", x: 100, y: 220, text: "Drag me · Double-click to edit", fontSize: 22, fill: "#171717" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState("#171717");
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(4);
  const [isDrawing, setIsDrawing] = useState(false);

  const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const clickedOnEmpty = e.target === e.target.getStage();
    if (clickedOnEmpty) {
      setSelectedId(null);
      transformerRef.current?.nodes([]);
    }
  };

  const handleSelect = (id: string) => {
    if (tool !== "select") return;
    setSelectedId(id);
    const node = stageRef.current?.findOne(`#${id}`);
    if (node && transformerRef.current) {
      transformerRef.current.nodes([node]);
    }
  };

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    if (tool === "select") {
      checkDeselect(e);
      return;
    }

    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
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
        { id, type: "circle", x: pos.x, y: pos.y, radius: 40, fill: fillColor },
      ]);
      setTool("select");
    } else if (tool === "text") {
      setObjects((prev) => [
        ...prev,
        { id, type: "text", x: pos.x, y: pos.y, text: "New text", fontSize: 20, fill: strokeColor },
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
          strokeWidth: tool === "pencil" ? Math.max(1, strokeWidth / 2) : strokeWidth,
          tension: tool === "pencil" ? 0 : 0.5,
        },
      ]);
    }
  };

  const handleStageMouseMove = () => {
    if (!isDrawing || (tool !== "brush" && tool !== "pencil")) return;
    const stage = stageRef.current;
    if (!stage) return;
    const pos = stage.getPointerPosition();
    if (!pos) return;

    setObjects((prev) => {
      const last = prev[prev.length - 1];
      if (last?.type !== "line") return prev;
      return [
        ...prev.slice(0, -1),
        { ...last, points: [...last.points, pos.x, pos.y] },
      ];
    });
  };

  const handleStageMouseUp = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    setObjects([]);
    setSelectedId(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Controls */}
      <div className="flex flex-wrap items-center gap-3 px-4 py-2 border-b bg-white dark:bg-zinc-950 text-sm">
        <div className="flex gap-1">
          {(["select", "text", "rect", "circle", "brush", "pencil"] as Tool[]).map((t) => (
            <button
              key={t}
              onClick={() => setTool(t)}
              className={`px-3 py-1.5 rounded-md capitalize ${
                tool === t
                  ? "bg-blue-600 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">
            Fill
            <input
              type="color"
              value={fillColor}
              onChange={(e) => setFillColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1">
            Stroke
            <input
              type="color"
              value={strokeColor}
              onChange={(e) => setStrokeColor(e.target.value)}
              className="w-8 h-8 rounded cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-1">
            Size
            <input
              type="range"
              min={1}
              max={30}
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="w-24"
            />
            <span className="w-6 text-xs">{strokeWidth}</span>
          </label>
        </div>

        <button
          onClick={clearCanvas}
          className="ml-auto px-3 py-1.5 rounded-md bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300"
        >
          Clear
        </button>
      </div>

      {/* Stage */}
      <div className="flex-1 bg-zinc-100 dark:bg-zinc-900">
        <Stage
          ref={stageRef}
          width={window.innerWidth > 1024 ? 1024 : window.innerWidth - 32}
          height={window.innerHeight - 180}
          onMouseDown={handleStageMouseDown}
          onMouseMove={handleStageMouseMove}
          onMouseUp={handleStageMouseUp}
          onTouchStart={handleStageMouseDown}
          onTouchMove={handleStageMouseMove}
          onTouchEnd={handleStageMouseUp}
          className="bg-white dark:bg-zinc-800 rounded-lg shadow mx-auto mt-2"
        >
          <Layer>
            {objects.map((obj) => {
              if (obj.type === "rect") {
                return (
                  <Rect
                    key={obj.id}
                    id={obj.id}
                    x={obj.x}
                    y={obj.y}
                    width={obj.width}
                    height={obj.height}
                    fill={obj.fill}
                    draggable={tool === "select"}
                    onClick={() => handleSelect(obj.id)}
                    onTap={() => handleSelect(obj.id)}
                  />
                );
              }
              if (obj.type === "circle") {
                return (
                  <Circle
                    key={obj.id}
                    id={obj.id}
                    x={obj.x}
                    y={obj.y}
                    radius={obj.radius}
                    fill={obj.fill}
                    draggable={tool === "select"}
                    onClick={() => handleSelect(obj.id)}
                    onTap={() => handleSelect(obj.id)}
                  />
                );
              }
              if (obj.type === "text") {
                return (
                  <Text
                    key={obj.id}
                    id={obj.id}
                    x={obj.x}
                    y={obj.y}
                    text={obj.text}
                    fontSize={obj.fontSize}
                    fill={obj.fill}
                    draggable={tool === "select"}
                    onClick={() => handleSelect(obj.id)}
                    onTap={() => handleSelect(obj.id)}
                  />
                );
              }
              if (obj.type === "line") {
                return (
                  <Line
                    key={obj.id}
                    id={obj.id}
                    points={obj.points}
                    stroke={obj.stroke}
                    strokeWidth={obj.strokeWidth}
                    tension={obj.tension}
                    lineCap="round"
                    lineJoin="round"
                    draggable={tool === "select"}
                    onClick={() => handleSelect(obj.id)}
                    onTap={() => handleSelect(obj.id)}
                  />
                );
              }
              return null;
            })}
            <Transformer ref={transformerRef} />
          </Layer>
        </Stage>
      </div>
    </div>
  );
}
