# NoteStuff

Canvas-based advanced note web app (MVP).

## Stack
- Next.js 16 (App Router) + React 19 + TypeScript + Tailwind CSS
- Deploy: Vercel
- Backend: Supabase
- CI/CD: GitHub

## Canvas Library Recommendation
For interactive elements (selectable text, shapes, images, freehand drawing, tables, snapshot export) we recommend **Konva + react-konva**.

Reasons:
- Official React bindings
- Excellent scene graph, drag/resize/rotate (Transformer)
- Easy freehand drawing
- Good performance with layers
- JSON serialization for save/load

Alternative: Fabric.js (stronger built-in inline text editing and SVG export).

### Add the canvas dependency
```bash
npm install konva react-konva
npm install -D @types/konva
```

## Getting Started

```bash
cd notestuff
npm install
npm run dev
```

Open http://localhost:3000

## Next Steps
1. Implement the Konva canvas stage in `app/page.tsx` or a dedicated component.
2. Wire toolbar tools (text, shapes, brush, pencil, table).
3. Add snapshot export (`stage.toDataURL()`).
4. Set up Supabase client and notes table (canvas JSON).
5. Basic save/load.

## Project Structure
- `app/` – App Router pages
- `components/` – Reusable UI & canvas components (create as needed)
- `lib/` – Supabase client, utilities
