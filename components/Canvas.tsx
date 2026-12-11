"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Rect, Circle, Ellipse, Text, Line, RegularPolygon, Image as KonvaImage, Group, Transformer } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import { supabase } from "@/lib/supabase";
import { Type, Heading, List, MousePointer2, Table, Image as ImageIcon, Brush, Pencil, Shapes, Camera, Trash2, StickyNote, Save, Users, Send } from "lucide-react";

type Tool = "select" | "text" | "heading" | "bullet" | "brush" | "pencil" | "image" | "table" | "sticky" | "rect" | "circle" | "oval" | "line" | "triangle";

type TableCell = { text: string };

type CanvasObject =
  | { id: string; type: "rect"; x: number; y: number; width: number; height: number; fill: string }
  | { id: string; type: "circle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "oval"; x: number; y: number; radiusX: number; radiusY: number; fill: string }
  | { id: string; type: "triangle"; x: number; y: number; radius: number; fill: string }
  | { id: string; type: "line"; points: number[]; stroke: string; strokeWidth: number }
  | { id: string; type: "text"; x: number; y: number; text: string; fontSize: number; fill: string; fontStyle?: string; fontWeight?: string }
  | { id: string; type: "freehand"; points: number[]; stroke: string; strokeWidth: number; tension: number }
  | { id: string; type: "image"; x: number; y: number; width: number; height: number; src: string }
  | { id: string; type: "table"; x: number; y: number; cols: number; rows: number; colWidths: number[]; rowHeights: number[]; cells: TableCell[][] }
  | { id: string; type: "sticky"; x: number; y: number; width: number; height: number; title: string; body: string; fill: string };

function CanvasImage({ obj, common }: { obj: Extract<CanvasObject, { type: "image" }>; common: any }) {
  const [image] = useImage(obj.src);
  return <KonvaImage {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} image={image} />;
}

export default function Canvas({ userId, currentNoteId, title, onSaved, onChange }: { userId?: string | null; currentNoteId?: string | null; title?: string; onSaved?: () => void; onChange?: () => void }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const transformerRef = useRef<Konva.Transformer>(null);
  const textEditRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shapesMenuRef = useRef<HTMLDivElement>(null);
  const objectsRef = useRef<CanvasObject[]>([]);

  const [mounted, setMounted] = useState(false);
  const [size, setSize] = useState({ width: 800, height: 500 });
  const [showShapes, setShowShapes] = useState(false);

  const [tool, setTool] = useState<Tool>("text");
  const [objects, setObjects] = useState<CanvasObject[]>([
    { id: "demo-heading", type: "text", x: 40, y: 30, text: "My Note Title", fontSize: 36, fill: "#111827", fontWeight: "bold" },
    { id: "demo-body", type: "text", x: 40, y: 90, text: "Click empty space to type\u2026", fontSize: 18, fill: "#374151" },
  ]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [strokeColor, setStrokeColor] = useState("#111827");
  const [fillColor, setFillColor] = useState("#3b82f6");
  const [strokeWidth, setStrokeWidth] = useState(3);
  const [isDrawing, setIsDrawing] = useState(false);

  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [editingValue, setEditingValue] = useState("");
  const [editPos, setEditPos] = useState({ x: 0, y: 0, fontSize: 18 });
  const [editingCell, setEditingCell] = useState<{ tableId: string; row: number; col: number } | null>(null);
  const [resizing, setResizing] = useState<{ tableId: string; type: "col" | "row"; index: number; start: number; startSize: number } | null>(null);

  const [showSaveModal, setShowSaveModal] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [collaborators, setCollaborators] = useState<string[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<{ id: string; from: string; text: string; time: string }[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [shareCopied, setShareCopied] = useState(false);
  const [inviteStatus, setInviteStatus] = useState("");

  const [showTableDropdown, setShowTableDropdown] = useState(false);
  const [tableRows, setTableRows] = useState(3);
  const [tableCols, setTableCols] = useState(3);
  const [highlightedRow, setHighlightedRow] = useState<number | null>(null);
  const [highlightedCol, setHighlightedCol] = useState<number | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; type: "row" | "col"; index: number } | null>(null);

  useEffect(() => { objectsRef.current = objects; }, [objects]);

  useEffect(() => { setMounted(true); const updateSize = () => { if (containerRef.current) { const rect = containerRef.current.getBoundingClientRect(); setSize({ width: Math.max(320, rect.width - 16), height: Math.max(320, rect.height - 16) }); } }; updateSize(); const ro = new ResizeObserver(updateSize); if (containerRef.current) ro.observe(containerRef.current); window.addEventListener("resize", updateSize); return () => { ro.disconnect(); window.removeEventListener("resize", updateSize); }; }, []);

  useEffect(() => { const onClick = (e: MouseEvent) => { if (shapesMenuRef.current && !shapesMenuRef.current.contains(e.target as Node)) setShowShapes(false); }; document.addEventListener("mousedown", onClick); return () => document.removeEventListener("mousedown", onClick); }, []);

  useEffect(() => { const onKey = (e: KeyboardEvent) => { if (editingTextId || editingCell) return; if ((e.key === "Delete" || e.key === "Backspace") && selectedId) { e.preventDefault(); setObjects((prev) => prev.filter((o) => o.id !== selectedId)); setSelectedId(null); transformerRef.current?.nodes([]); } }; window.addEventListener("keydown", onKey); return () => window.removeEventListener("keydown", onKey); }, [selectedId, editingTextId, editingCell]);

  useEffect(() => { onChange?.(); }, [objects]);

  useEffect(() => {
    const close = () => setContextMenu(null);
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  const openSaveModal = () => {
    if (!userId) { alert("Please log in to save your note."); return; }
    setShowSaveModal(true);
  };

  const performSave = async (asNew: boolean) => {
    if (!userId) return;
    setShowSaveModal(false);
    const payload = { title: title || "Untitled Note", canvas_data: objectsRef.current, user_id: userId, updated_at: new Date().toISOString() };
    let error;
    let savedId = currentNoteId;
    if (!asNew && currentNoteId) {
      const res = await supabase.from("notes").update(payload).eq("id", currentNoteId).select("id").single();
      error = res.error;
      if (res.data) savedId = res.data.id;
    } else {
      const res = await supabase.from("notes").insert(payload).select("id").single();
      error = res.error;
      if (res.data) savedId = res.data.id;
    }
    if (error) {
      alert("Could not save: " + error.message);
    } else {
      if (savedId) window.dispatchEvent(new CustomEvent("note-saved", { detail: { id: savedId, title: payload.title } }));
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 2500);
      onSaved?.();
    }
  };

  const getShareLink = () => {
    if (!currentNoteId) return "";
    return `${typeof window !== "undefined" ? window.location.origin : ""}/?note=${currentNoteId}`;
  };

  const copyShareLink = async () => {
    const link = getShareLink();
    if (!link) { setInviteStatus("Save the note first to generate a share link."); return; }
    try {
      await navigator.clipboard.writeText(link);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      setInviteStatus("Could not copy. Select and copy the link manually.");
    }
  };

  const handleInvite = async () => {
    const email = inviteEmail.trim();
    if (!email) return;
    if (!currentNoteId) { setInviteStatus("Save the note first, then invite."); return; }
    const link = getShareLink();
    if (userId) {
      await supabase.from("note_invites").insert({ note_id: currentNoteId, invited_email: email, invited_by: userId, share_link: link }).catch(() => {});
    }
    if (!collaborators.includes(email)) setCollaborators((prev) => [...prev, email]);
    setInviteEmail("");
    setChatOpen(true);
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), from: "System", text: `Invite prepared for ${email}. Share: ${link}`, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]);
    setInviteStatus(`Invite ready for ${email}. Copy the link and send it.`);
  };

  const sendChat = () => {
    const text = chatInput.trim();
    if (!text) return;
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), from: "You", text, time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) }]);
    setChatInput("");
  };

  const startTextEdit = (id: string, text: string, x: number, y: number, fontSize = 18) => { setEditingTextId(id); setEditingValue(text); setEditPos({ x, y, fontSize }); setTimeout(() => textEditRef.current?.focus(), 10); };

  const finishTextEdit = (createNext = false) => {
    if (!editingTextId) return;
    setObjects((prev) => prev.map((o) => {
      if (o.id !== editingTextId) return o;
      if (o.type === "text") return { ...o, text: editingValue.trim() || " " };
      if (o.type === "sticky") {
        if (editingValue.length < 40 && !editingValue.includes("\n")) return { ...o, title: editingValue.trim() || "Sticky Note" };
        return { ...o, body: editingValue.trim() || " " };
      }
      return o;
    }));
    const current = objects.find((o) => o.id === editingTextId && o.type === "text");
    setEditingTextId(null);
    if (createNext && current && current.type === "text") { const nextY = current.y + current.fontSize + 8; createTextAt({ x: current.x, y: nextY }, "text"); }
  };

  const createTextAt = (pos: { x: number; y: number }, style: "text" | "heading" | "bullet" = "text") => {
    const id = crypto.randomUUID();
    let text = "";
    let fontSize = 18;
    let fontWeight: string | undefined;
    if (style === "heading") { text = "Heading"; fontSize = 32; fontWeight = "bold"; }
    else if (style === "bullet") { text = "\u2022 "; fontSize = 18; }
    else { text = ""; fontSize = 18; }
    const newObj: CanvasObject = { id, type: "text", x: pos.x, y: pos.y - fontSize / 2, text, fontSize, fill: strokeColor, fontWeight };
    setObjects((prev) => [...prev, newObj]);
    setTool("text");
    setTimeout(() => startTextEdit(id, text, newObj.x, newObj.y, fontSize), 30);
  };

  const createStickyAt = (pos: { x: number; y: number }) => {
    const id = crypto.randomUUID();
    setObjects((prev) => [...prev, { id, type: "sticky", x: pos.x - 100, y: pos.y - 60, width: 200, height: 160, title: "Sticky Note", body: "Double-click to edit\u2026", fill: "#fef08a" }]);
    setTool("select");
    setSelectedId(id);
  };

  const createTableAt = (pos: { x: number; y: number }, rows = 3, cols = 3) => {
    const id = crypto.randomUUID();
    const safeRows = Math.max(1, Math.min(10, rows));
    const safeCols = Math.max(1, Math.min(10, cols));
    const cells: TableCell[][] = Array.from({ length: safeRows }, () => Array.from({ length: safeCols }, () => ({ text: "" })));
    setObjects((prev) => [...prev, { id, type: "table", x: pos.x, y: pos.y, cols: safeCols, rows: safeRows, colWidths: Array(safeCols).fill(110), rowHeights: Array(safeRows).fill(36), cells }]);
    setTool("select");
    setSelectedId(id);
    setShowTableDropdown(false);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = reader.result as string;
      const id = crypto.randomUUID();
      setObjects((prev) => [...prev, { id, type: "image", x: 80, y: 140, width: 220, height: 160, src }]);
      setTool("select");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const checkDeselect = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => { if (e.target === e.target.getStage()) { setSelectedId(null); transformerRef.current?.nodes([]); setHighlightedRow(null); setHighlightedCol(null); } };

  const handleSelect = (id: string) => {
    if (tool !== "select") return;
    setSelectedId(id);
    const node = stageRef.current?.findOne("#" + id);
    if (node && transformerRef.current) { transformerRef.current.nodes([node]); transformerRef.current.getLayer()?.batchDraw(); }
  };

  const getPointer = () => stageRef.current?.getPointerPosition() ?? null;

  const handlePointerDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const pos = getPointer();
    if (!pos) return;
    if (tool === "text" || tool === "heading" || tool === "bullet") { if (e.target === e.target.getStage()) createTextAt(pos, tool === "text" ? "text" : tool); return; }
    if (tool === "table") { if (e.target === e.target.getStage()) createTableAt(pos, tableRows, tableCols); return; }
    if (tool === "sticky") { if (e.target === e.target.getStage()) createStickyAt(pos); return; }
    if (tool === "select") { checkDeselect(e); return; }
    const id = crypto.randomUUID();
    if (tool === "rect") { setObjects((prev) => [...prev, { id, type: "rect", x: pos.x - 45, y: pos.y - 30, width: 90, height: 60, fill: fillColor }]); setTool("select"); }
    else if (tool === "circle") { setObjects((prev) => [...prev, { id, type: "circle", x: pos.x, y: pos.y, radius: 36, fill: fillColor }]); setTool("select"); }
    else if (tool === "oval") { setObjects((prev) => [...prev, { id, type: "oval", x: pos.x, y: pos.y, radiusX: 50, radiusY: 30, fill: fillColor }]); setTool("select"); }
    else if (tool === "triangle") { setObjects((prev) => [...prev, { id, type: "triangle", x: pos.x, y: pos.y, radius: 40, fill: fillColor }]); setTool("select"); }
    else if (tool === "line") { setObjects((prev) => [...prev, { id, type: "line", points: [pos.x - 40, pos.y, pos.x + 40, pos.y], stroke: strokeColor, strokeWidth }]); setTool("select"); }
    else if (tool === "brush" || tool === "pencil") {
      setIsDrawing(true);
      setObjects((prev) => [...prev, { id, type: "freehand", points: [pos.x, pos.y], stroke: strokeColor, strokeWidth: tool === "pencil" ? Math.max(1, Math.round(strokeWidth / 2)) : strokeWidth, tension: tool === "pencil" ? 0 : 0.4 }]);
    }
  };

  const handlePointerMove = () => {
    if (resizing) {
      const pos = getPointer();
      if (!pos) return;
      setObjects((prev) => prev.map((o) => {
        if (o.id !== resizing.tableId || o.type !== "table") return o;
        const delta = (resizing.type === "col" ? pos.x : pos.y) - resizing.start;
        const newSize = Math.max(40, resizing.startSize + delta);
        if (resizing.type === "col") { const colWidths = [...o.colWidths]; colWidths[resizing.index] = newSize; return { ...o, colWidths }; }
        else { const rowHeights = [...o.rowHeights]; rowHeights[resizing.index] = newSize; return { ...o, rowHeights }; }
      }));
      return;
    }
    if (!isDrawing || (tool !== "brush" && tool !== "pencil")) return;
    const pos = getPointer();
    if (!pos) return;
    setObjects((prev) => {
      const last = prev[prev.length - 1];
      if (!last || last.type !== "freehand") return prev;
      return [...prev.slice(0, -1), { ...last, points: [...last.points, pos.x, pos.y] }];
    });
  };

  const handlePointerUp = () => { setIsDrawing(false); setResizing(null); };

  const clearCanvas = () => { setObjects([]); setSelectedId(null); transformerRef.current?.nodes([]); setHighlightedRow(null); setHighlightedCol(null); };

  useEffect(() => {
    const hasMeaningfulContent = (objs: CanvasObject[]) => {
      if (objs.length === 0) return false;
      if (objs.length === 2 && objs[0].id === "demo-heading" && objs[1].id === "demo-body") return false;
      return true;
    };
    const onLoad = async (e: Event) => {
      const id = (e as CustomEvent).detail;
      const { data, error } = await supabase.from("notes").select("canvas_data").eq("id", id).single();
      if (!error && data?.canvas_data) setObjects(data.canvas_data);
    };
    const onNew = () => {
      setObjects([
        { id: "demo-heading", type: "text", x: 40, y: 30, text: "My Note Title", fontSize: 36, fill: "#111827", fontWeight: "bold" },
        { id: "demo-body", type: "text", x: 40, y: 90, text: "Click empty space to type\u2026", fontSize: 18, fill: "#374151" },
      ]);
      setSelectedId(null);
      transformerRef.current?.nodes([]);
    };
    const onSaveDraft = async (e: Event) => {
      const draftTitle = (e as CustomEvent).detail?.title || "Draft";
      if (!userId) return;
      const current = objectsRef.current;
      if (!hasMeaningfulContent(current)) return;
      const payload = { title: draftTitle.startsWith("Draft") ? draftTitle : `Draft - ${draftTitle}`, canvas_data: current, user_id: userId, updated_at: new Date().toISOString() };
      if (currentNoteId) await supabase.from("notes").update(payload).eq("id", currentNoteId);
      else await supabase.from("notes").insert(payload);
      onSaved?.();
    };
    const onCheckAndDraft = async (e: Event) => {
      const t = (e as CustomEvent).detail?.title || "Draft";
      if (!userId) return;
      const current = objectsRef.current;
      if (!hasMeaningfulContent(current)) return;
      const payload = { title: t.startsWith("Draft") ? t : `Draft - ${t}`, canvas_data: current, user_id: userId, updated_at: new Date().toISOString() };
      if (currentNoteId) await supabase.from("notes").update(payload).eq("id", currentNoteId);
      else await supabase.from("notes").insert(payload);
      onSaved?.();
    };
    window.addEventListener("load-note", onLoad);
    window.addEventListener("new-note", onNew);
    window.addEventListener("save-draft", onSaveDraft);
    window.addEventListener("check-and-draft", onCheckAndDraft);
    return () => {
      window.removeEventListener("load-note", onLoad);
      window.removeEventListener("new-note", onNew);
      window.removeEventListener("save-draft", onSaveDraft);
      window.removeEventListener("check-and-draft", onCheckAndDraft);
    };
  }, [userId, currentNoteId, onSaved]);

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

  const selectShape = (shape: Tool) => { setTool(shape); setShowShapes(false); setSelectedId(null); transformerRef.current?.nodes([]); setShowTableDropdown(false); };

  const startCellEdit = (tableId: string, row: number, col: number, currentText: string, x: number, y: number) => {
    setEditingCell({ tableId, row, col });
    setEditingValue(currentText);
    setEditPos({ x, y, fontSize: 14 });
    setTimeout(() => textEditRef.current?.focus(), 10);
  };

  const finishCellEdit = () => {
    if (!editingCell) return;
    setObjects((prev) => prev.map((o) => {
      if (o.id === editingCell.tableId && o.type === "table") {
        const newCells = o.cells.map((r, ri) => r.map((c, ci) => (ri === editingCell.row && ci === editingCell.col ? { text: editingValue } : c)));
        return { ...o, cells: newCells };
      }
      return o;
    }));
    setEditingCell(null);
  };

  const updateTable = (tableId: string, updater: (t: Extract<CanvasObject, { type: "table" }>) => Extract<CanvasObject, { type: "table" }>) => {
    setObjects((prev) => prev.map((o) => (o.id === tableId && o.type === "table" ? updater(o) : o)));
  };

  const deleteHighlightedRow = (tableId: string, index: number) => {
    updateTable(tableId, (t) => {
      if (t.rows <= 1) return t;
      return { ...t, rows: t.rows - 1, rowHeights: t.rowHeights.filter((_, i) => i !== index), cells: t.cells.filter((_, i) => i !== index) };
    });
    setHighlightedRow(null);
    setContextMenu(null);
  };

  const deleteHighlightedCol = (tableId: string, index: number) => {
    updateTable(tableId, (t) => {
      if (t.cols <= 1) return t;
      return { ...t, cols: t.cols - 1, colWidths: t.colWidths.filter((_, i) => i !== index), cells: t.cells.map((row) => row.filter((_, i) => i !== index)) };
    });
    setHighlightedCol(null);
    setContextMenu(null);
  };

  const insertRowAt = (tableId: string, index: number, before: boolean) => {
    const at = before ? index : index + 1;
    updateTable(tableId, (t) => {
      const newCells = [...t.cells];
      newCells.splice(at, 0, Array.from({ length: t.cols }, () => ({ text: "" })));
      const newHeights = [...t.rowHeights];
      newHeights.splice(at, 0, 36);
      return { ...t, rows: t.rows + 1, cells: newCells, rowHeights: newHeights };
    });
    setContextMenu(null);
  };

  const insertColAt = (tableId: string, index: number, before: boolean) => {
    const at = before ? index : index + 1;
    updateTable(tableId, (t) => {
      const newCells = t.cells.map((row) => { const nr = [...row]; nr.splice(at, 0, { text: "" }); return nr; });
      const newWidths = [...t.colWidths];
      newWidths.splice(at, 0, 110);
      return { ...t, cols: t.cols + 1, cells: newCells, colWidths: newWidths };
    });
    setContextMenu(null);
  };

  const addRow = (tableId: string) => updateTable(tableId, (t) => ({ ...t, rows: t.rows + 1, rowHeights: [...t.rowHeights, 36], cells: [...t.cells, Array.from({ length: t.cols }, () => ({ text: "" }))] }));
  const removeRow = (tableId: string) => updateTable(tableId, (t) => t.rows <= 1 ? t : { ...t, rows: t.rows - 1, rowHeights: t.rowHeights.slice(0, -1), cells: t.cells.slice(0, -1) });
  const addCol = (tableId: string) => updateTable(tableId, (t) => ({ ...t, cols: t.cols + 1, colWidths: [...t.colWidths, 110], cells: t.cells.map((row) => [...row, { text: "" }]) }));
  const removeCol = (tableId: string) => updateTable(tableId, (t) => t.cols <= 1 ? t : { ...t, cols: t.cols - 1, colWidths: t.colWidths.slice(0, -1), cells: t.cells.map((row) => row.slice(0, -1)) });

  if (!mounted) return <div className="flex-1 flex items-center justify-center text-zinc-400">Loading note\u2026</div>;

  const shapeTools: { id: Tool; label: string }[] = [
    { id: "rect", label: "Rectangle" },
    { id: "circle", label: "Circle" },
    { id: "oval", label: "Oval" },
    { id: "triangle", label: "Triangle" },
    { id: "line", label: "Line" },
  ];

  const selectedTable = objects.find((o) => o.id === selectedId && o.type === "table") as Extract<CanvasObject, { type: "table" }> | undefined;

  return (
    <div className="flex flex-col h-full">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b bg-white dark:bg-zinc-900 text-sm shrink-0 relative">
        <div className="flex flex-wrap gap-1">
          {[
            { id: "text" as Tool, icon: Type, label: "Text" },
            { id: "heading" as Tool, icon: Heading, label: "Heading" },
            { id: "bullet" as Tool, icon: List, label: "Bullet" },
            { id: "select" as Tool, icon: MousePointer2, label: "Select" },
            { id: "table" as Tool, icon: Table, label: "Table" },
            { id: "sticky" as Tool, icon: StickyNote, label: "Sticky Note" },
          ].map(({ id, icon: Icon, label }) => (
            <button key={id} title={label} onClick={() => { if (id === "table") { setShowTableDropdown((s) => !s); setTool("table"); } else { setTool(id); setShowTableDropdown(false); } setSelectedId(null); transformerRef.current?.nodes([]); setShowShapes(false); }} className={`p-2 rounded-lg transition ${tool === id ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}>
              <Icon size={18} />
            </button>
          ))}
          {showTableDropdown && (
            <div className="absolute left-40 top-12 z-40 bg-white dark:bg-zinc-900 border rounded-lg shadow-lg p-3 w-48">
              <div className="text-xs font-medium mb-2">Table size</div>
              <div className="flex gap-2 mb-2">
                <div className="flex-1"><label className="block text-[10px] text-zinc-500">Rows</label><input type="number" min={1} max={10} value={tableRows} onChange={(e) => setTableRows(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="w-full px-2 py-1 border rounded text-sm" /></div>
                <div className="flex-1"><label className="block text-[10px] text-zinc-500">Columns</label><input type="number" min={1} max={10} value={tableCols} onChange={(e) => setTableCols(Math.max(1, Math.min(10, Number(e.target.value) || 1)))} className="w-full px-2 py-1 border rounded text-sm" /></div>
              </div>
              <div className="text-[10px] text-zinc-400">Click canvas to place</div>
            </div>
          )}
          <div className="relative" ref={shapesMenuRef}>
            <button title="Shapes" onClick={() => setShowShapes((s) => !s)} className={`p-2 rounded-lg transition ${["rect","circle","oval","triangle","line"].includes(tool) ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}><Shapes size={18} /></button>
            {showShapes && (
              <div className="absolute left-0 top-full mt-1 z-30 bg-white dark:bg-zinc-900 border rounded-lg shadow-lg py-1 min-w-[140px]">
                {shapeTools.map((s) => (<button key={s.id} onClick={() => selectShape(s.id)} className="block w-full text-left px-3 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-sm">{s.label}</button>))}
              </div>
            )}
          </div>
          <button title="Image" onClick={() => fileInputRef.current?.click()} className="p-2 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"><ImageIcon size={18} /></button>
          <button title="Brush" onClick={() => { setTool("brush"); setSelectedId(null); transformerRef.current?.nodes([]); }} className={`p-2 rounded-lg transition ${tool === "brush" ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}><Brush size={18} /></button>
          <button title="Pencil" onClick={() => { setTool("pencil"); setSelectedId(null); transformerRef.current?.nodes([]); }} className={`p-2 rounded-lg transition ${tool === "pencil" ? "bg-blue-600 text-white" : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"}`}><Pencil size={18} /></button>
        </div>
        {selectedTable && (
          <div className="flex items-center gap-1 ml-2 pl-2 border-l border-zinc-200 dark:border-zinc-700">
            <button onClick={() => addRow(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">+ Row</button>
            <button onClick={() => removeRow(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">\u2212 Row</button>
            <button onClick={() => addCol(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">+ Col</button>
            <button onClick={() => removeCol(selectedTable.id)} className="px-2 py-1 text-xs rounded-md bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800">\u2212 Col</button>
          </div>
        )}
        <div className="flex items-center gap-3 ml-2">
          <label className="flex items-center gap-1 text-xs">Color<input type="color" value={strokeColor} onChange={(e) => { const newColor = e.target.value; setStrokeColor(newColor); if (selectedId) setObjects((prev) => prev.map((o) => { if (o.id !== selectedId) return o; if (o.type === "text") return { ...o, fill: newColor }; if (o.type === "line" || o.type === "freehand") return { ...o, stroke: newColor }; return o; })); }} className="w-7 h-7 rounded cursor-pointer border" /></label>
          <label className="flex items-center gap-1 text-xs">Fill<input type="color" value={fillColor} onChange={(e) => { const newColor = e.target.value; setFillColor(newColor); if (selectedId) setObjects((prev) => prev.map((o) => (o.id === selectedId && "fill" in o ? { ...o, fill: newColor } : o))); }} className="w-7 h-7 rounded cursor-pointer border" /></label>
          <label className="flex items-center gap-1 text-xs">Size<input type="range" min={1} max={24} value={strokeWidth} onChange={(e) => setStrokeWidth(Number(e.target.value))} className="w-20" /><span className="w-5">{strokeWidth}</span></label>
        </div>
        <div className="ml-auto flex gap-1">
          <button title="Invite" onClick={() => setShowInvite(true)} className="p-2 rounded-lg bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-900/30 dark:text-purple-300"><Users size={18} /></button>
          <button title="Save" onClick={openSaveModal} className="p-2 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:text-blue-300"><Save size={18} /></button>
          <button title="Snapshot" onClick={exportSnapshot} className="p-2 rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-900/30 dark:text-emerald-300"><Camera size={18} /></button>
          <button title="Clear" onClick={clearCanvas} className="p-2 rounded-lg bg-red-50 text-red-700 hover:bg-red-100 dark:bg-red-900/30 dark:text-red-300"><Trash2 size={18} /></button>
        </div>
      </div>
      <div ref={containerRef} className="flex-1 relative overflow-hidden bg-zinc-50 dark:bg-zinc-950 p-2">
        <Stage ref={stageRef} width={size.width} height={size.height} onMouseDown={handlePointerDown} onMouseMove={handlePointerMove} onMouseUp={handlePointerUp} onTouchStart={handlePointerDown} onTouchMove={handlePointerMove} onTouchEnd={handlePointerUp} style={{ background: "white", borderRadius: "0.5rem", boxShadow: "0 1px 3px rgb(0 0 0 / 0.08)" }}>
          <Layer>
            {objects.map((obj) => {
              const common = { id: obj.id, draggable: tool === "select" && !resizing, onClick: () => handleSelect(obj.id), onTap: () => handleSelect(obj.id) };
              if (obj.type === "rect") return <Rect key={obj.id} {...common} x={obj.x} y={obj.y} width={obj.width} height={obj.height} fill={obj.fill} />;
              if (obj.type === "circle") return <Circle key={obj.id} {...common} x={obj.x} y={obj.y} radius={obj.radius} fill={obj.fill} />;
              if (obj.type === "oval") return <Ellipse key={obj.id} {...common} x={obj.x} y={obj.y} radiusX={obj.radiusX} radiusY={obj.radiusY} fill={obj.fill} />;
              if (obj.type === "triangle") return <RegularPolygon key={obj.id} {...common} x={obj.x} y={obj.y} sides={3} radius={obj.radius} fill={obj.fill} />;
              if (obj.type === "line") return <Line key={obj.id} {...common} points={obj.points} stroke={obj.stroke} strokeWidth={obj.strokeWidth} lineCap="round" />;
              if (obj.type === "freehand") return <Line key={obj.id} {...common} points={obj.points} stroke={obj.stroke} strokeWidth={obj.strokeWidth} tension={obj.tension} lineCap="round" lineJoin="round" />;
              if (obj.type === "text") return <Text key={obj.id} {...common} x={obj.x} y={obj.y} text={obj.text} fontSize={obj.fontSize} fill={obj.fill} fontStyle={obj.fontStyle} fontWeight={obj.fontWeight} onDblClick={() => startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)} onDblTap={() => startTextEdit(obj.id, obj.text, obj.x, obj.y, obj.fontSize)} />;
              if (obj.type === "image") return <CanvasImage key={obj.id} obj={obj} common={common} />;
              if (obj.type === "sticky") {
                return (
                  <Group key={obj.id} id={obj.id} x={obj.x} y={obj.y} draggable={tool === "select"} onClick={() => handleSelect(obj.id)} onTap={() => handleSelect(obj.id)}>
                    <Rect width={obj.width} height={obj.height} fill={obj.fill} cornerRadius={8} shadowBlur={4} shadowOpacity={0.15} />
                    <Text text={obj.title} fontSize={16} fontStyle="bold" fill="#111827" x={10} y={10} width={obj.width - 20} onDblClick={() => startTextEdit(obj.id, obj.title, obj.x + 10, obj.y + 10, 16)} onDblTap={() => startTextEdit(obj.id, obj.title, obj.x + 10, obj.y + 10, 16)} />
                    <Text text={obj.body} fontSize={14} fill="#374151" x={10} y={36} width={obj.width - 20} onDblClick={() => startTextEdit(obj.id, obj.body, obj.x + 10, obj.y + 36, 14)} onDblTap={() => startTextEdit(obj.id, obj.body, obj.x + 10, obj.y + 36, 14)} />
                  </Group>
                );
              }
              if (obj.type === "table") {
                let xAcc = 0;
                const colXs = obj.colWidths.map((w) => { const x = xAcc; xAcc += w; return x; });
                let yAcc = 0;
                const rowYs = obj.rowHeights.map((h) => { const y = yAcc; yAcc += h; return y; });
                return (
                  <Group key={obj.id} id={obj.id} x={obj.x} y={obj.y} draggable={tool === "select" && !resizing} onClick={() => handleSelect(obj.id)} onTap={() => handleSelect(obj.id)}>
                    {obj.cells.map((row, ri) =>
                      row.map((cell, ci) => {
                        const isHeader = ri === 0;
                        const rowHighlighted = highlightedRow === ri && selectedId === obj.id;
                        const colHighlighted = highlightedCol === ci && selectedId === obj.id;
                        return (
                          <Group key={`${ri}-${ci}`}>
                            <Rect x={colXs[ci]} y={rowYs[ri]} width={obj.colWidths[ci]} height={obj.rowHeights[ri]} stroke={isHeader ? "#374151" : "#d1d5db"} strokeWidth={isHeader ? 1.5 : 1} fill={rowHighlighted || colHighlighted ? "#dbeafe" : isHeader ? "#f3f4f6" : "white"} onDblClick={() => startCellEdit(obj.id, ri, ci, cell.text, obj.x + colXs[ci], obj.y + rowYs[ri])} onDblTap={() => startCellEdit(obj.id, ri, ci, cell.text, obj.x + colXs[ci], obj.y + rowYs[ri])} />
                            <Text x={colXs[ci] + 6} y={rowYs[ri] + (isHeader ? 8 : 10)} text={cell.text} fontSize={14} fontStyle={isHeader ? "bold" : "normal"} fill="#111827" width={obj.colWidths[ci] - 12} />
                          </Group>
                        );
                      })
                    )}
                    {selectedId === obj.id && tool === "select" && (
                      <>
                        {obj.rowHeights.map((h, ri) => (<Rect key={`row-sel-${ri}`} x={-12} y={rowYs[ri]} width={12} height={h} fill={highlightedRow === ri ? "#3b82f6" : "#e5e7eb"} onClick={(e) => { e.cancelBubble = true; setHighlightedRow(ri); setHighlightedCol(null); }} onContextMenu={(e) => { e.evt.preventDefault(); e.cancelBubble = true; setHighlightedRow(ri); setContextMenu({ x: e.evt.clientX, y: e.evt.clientY, type: "row", index: ri }); }} />))}
                        {obj.colWidths.map((w, ci) => (<Rect key={`col-sel-${ci}`} x={colXs[ci]} y={-12} width={w} height={12} fill={highlightedCol === ci ? "#3b82f6" : "#e5e7eb"} onClick={(e) => { e.cancelBubble = true; setHighlightedCol(ci); setHighlightedRow(null); }} onContextMenu={(e) => { e.evt.preventDefault(); e.cancelBubble = true; setHighlightedCol(ci); setContextMenu({ x: e.evt.clientX, y: e.evt.clientY, type: "col", index: ci }); }} />))}
                      </>
                    )}
                    {selectedId === obj.id && tool === "select" && (
                      <>
                        {obj.colWidths.map((w, ci) => { const hx = colXs[ci] + w - 3; return <Rect key={`col-handle-${ci}`} x={hx} y={0} width={6} height={obj.rowHeights.reduce((a, b) => a + b, 0)} fill="transparent" onMouseDown={(e) => { e.cancelBubble = true; const pos = getPointer(); if (pos) setResizing({ tableId: obj.id, type: "col", index: ci, start: pos.x, startSize: w }); }} />; })}
                        {obj.rowHeights.map((h, ri) => { const hy = rowYs[ri] + h - 3; return <Rect key={`row-handle-${ri}`} x={0} y={hy} width={obj.colWidths.reduce((a, b) => a + b, 0)} height={6} fill="transparent" onMouseDown={(e) => { e.cancelBubble = true; const pos = getPointer(); if (pos) setResizing({ tableId: obj.id, type: "row", index: ri, start: pos.y, startSize: h }); }} />; })}
                      </>
                    )}
                  </Group>
                );
              }
              return null;
            })}
            <Transformer ref={transformerRef} boundBoxFunc={(oldBox, newBox) => (newBox.width < 8 || newBox.height < 8 ? oldBox : newBox)} />
          </Layer>
        </Stage>
        {(editingTextId || editingCell) && (
          <textarea ref={textEditRef} value={editingValue} onChange={(e) => setEditingValue(e.target.value)} onBlur={() => (editingCell ? finishCellEdit() : finishTextEdit(false))} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (editingCell) finishCellEdit(); else finishTextEdit(true); } if (e.key === "Escape") { if (editingCell) setEditingCell(null); else finishTextEdit(false); } }} className="absolute z-20 border-2 border-blue-500 rounded px-2 py-1 bg-white shadow-lg outline-none resize-none" style={{ left: editPos.x + 8, top: editPos.y + 8, minWidth: editingCell ? 90 : 180, fontSize: editPos.fontSize, lineHeight: 1.3 }} />
        )}
      </div>

      {collaborators.length > 0 && (
        <div className="border-t bg-white dark:bg-zinc-900 shrink-0">
          <button onClick={() => setChatOpen((o) => !o)} className="w-full px-4 py-2 text-left text-sm font-medium flex items-center justify-between hover:bg-zinc-50 dark:hover:bg-zinc-800">
            <span>Chat with collaborators ({collaborators.length})</span>
            <span className="text-xs text-zinc-400">{chatOpen ? "Hide" : "Show"}</span>
          </button>
          {chatOpen && (
            <div className="px-4 pb-3">
              <div className="h-32 overflow-y-auto border rounded-lg p-2 mb-2 text-sm space-y-1 bg-zinc-50 dark:bg-zinc-950">
                {messages.length === 0 && <div className="text-zinc-400 text-center py-4">No messages yet. Say hi!</div>}
                {messages.map((m) => (
                  <div key={m.id} className="flex gap-2">
                    <span className="font-medium text-xs w-16 shrink-0">{m.from}</span>
                    <span className="flex-1">{m.text}</span>
                    <span className="text-xs text-zinc-400">{m.time}</span>
                  </div>
                ))}
              </div>
              <div className="flex gap-2">
                <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendChat()} placeholder="Type a message\u2026" className="flex-1 px-3 py-1.5 text-sm border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500" />
                <button onClick={sendChat} className="p-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"><Send size={16} /></button>
              </div>
            </div>
          )}
        </div>
      )}

      {contextMenu && selectedId && (
        <div className="fixed z-50 bg-white dark:bg-zinc-900 border rounded-lg shadow-lg py-1 min-w-[160px]" style={{ left: contextMenu.x, top: contextMenu.y }} onClick={(e) => e.stopPropagation()}>
          {contextMenu.type === "row" ? (
            <>
              <button onClick={() => insertRowAt(selectedId, contextMenu.index, true)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert row above</button>
              <button onClick={() => insertRowAt(selectedId, contextMenu.index, false)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert row below</button>
              <button onClick={() => deleteHighlightedRow(selectedId, contextMenu.index)} className="block w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">Delete row</button>
            </>
          ) : (
            <>
              <button onClick={() => insertColAt(selectedId, contextMenu.index, true)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert column left</button>
              <button onClick={() => insertColAt(selectedId, contextMenu.index, false)} className="block w-full text-left px-3 py-1.5 text-sm hover:bg-zinc-100 dark:hover:bg-zinc-800">Insert column right</button>
              <button onClick={() => deleteHighlightedCol(selectedId, contextMenu.index)} className="block w-full text-left px-3 py-1.5 text-sm text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30">Delete column</button>
            </>
          )}
        </div>
      )}

      {showSaveModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowSaveModal(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 w-full max-w-sm" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-2">Save this note</h2>
            <p className="text-sm text-zinc-500 mb-5">Would you like to create a new note or update the current one?</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => performSave(true)} className="w-full py-2.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700">Save as a new note</button>
              {currentNoteId && <button onClick={() => performSave(false)} className="w-full py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800">Update the existing note</button>}
              <button onClick={() => setShowSaveModal(false)} className="w-full py-2 text-sm text-zinc-500 hover:underline">Cancel</button>
            </div>
          </div>
        </div>
      )}

      {showSuccess && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-600 text-white px-5 py-3 rounded-xl shadow-lg flex items-center gap-2">
          <span className="text-lg">\u2713</span>
          <span>Note saved successfully</span>
        </div>
      )}

      {showInvite && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40" onClick={() => setShowInvite(false)}>
          <div className="bg-white dark:bg-zinc-900 rounded-2xl shadow-xl p-6 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 className="text-lg font-semibold mb-1">Share & collaborate</h2>
            <p className="text-sm text-zinc-500 mb-4">Anyone with the link can open this note. Save the note first if you haven\u2019t.</p>
            <div className="mb-4">
              <label className="block text-xs font-medium mb-1">Shareable link</label>
              <div className="flex gap-2">
                <input readOnly value={getShareLink() || "Save the note to generate a link"} className="flex-1 px-3 py-2 border rounded-lg text-sm bg-zinc-50 dark:bg-zinc-950" />
                <button onClick={copyShareLink} className="px-3 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-sm font-medium hover:bg-zinc-200">{shareCopied ? "Copied" : "Copy"}</button>
              </div>
            </div>
            <div className="border-t pt-4">
              <label className="block text-xs font-medium mb-1">Invite by email</label>
              <div className="flex gap-2">
                <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="friend@example.com" className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-500" />
                <button onClick={handleInvite} className="px-3 py-2 rounded-lg bg-purple-600 text-white text-sm font-medium hover:bg-purple-700">Invite</button>
              </div>
              {inviteStatus && <p className="text-xs text-emerald-600 mt-2">{inviteStatus}</p>}
              <p className="text-xs text-zinc-400 mt-2">We\u2019ll record the invite. Copy the link above and send it to them so they can join.</p>
            </div>
            <button onClick={() => { setShowInvite(false); setInviteStatus(""); }} className="w-full mt-4 py-2 text-sm text-zinc-500 hover:underline">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
