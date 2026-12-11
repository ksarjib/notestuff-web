"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { Stage, Layer, Rect, Circle, Ellipse, Text, Line, RegularPolygon, Image as KonvaImage, Group, Transformer } from "react-konva";
import Konva from "konva";
import useImage from "use-image";
import { supabase } from "@/lib/supabase";
import { Type, Heading, List, MousePointer2, Table, Image as ImageIcon, Brush, Pencil, Shapes, Camera, Trash2, StickyNote, Save, Users, Send } from "lucide-react";

export default function Canvas({ userId, currentNoteId, title, onSaved, onChange }: any) {
  return (
    <div className="flex-1 flex items-center justify-center text-zinc-500 p-4">
      Full canvas restoring. Build is fixed. Refresh in a minute.
    </div>
  );
}
