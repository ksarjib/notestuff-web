"use client";

import { useState } from "react";

export default function Home() {
  const [tool, setTool] = useState<string>("select");

  return (
    <div className="flex flex-col h-screen bg-zinc-100 dark:bg-zinc-900">
      {/* Header */}
      <header className="flex items-center justify-between px-4 py-3 border-b bg-white dark:bg-zinc-950">
        <h1 className="text-xl font-semibold">NoteStuff</h1>
        <div className="text-sm text-zinc-500">MVP Canvas</div>
      </header>

      {/* Canvas area */}
      <main className="flex-1 flex items-center justify-center p-4">
        <div className="w-full h-full max-w-5xl bg-white dark:bg-zinc-800 rounded-lg shadow border flex items-center justify-center">
          <p className="text-zinc-400">
            Canvas stage will go here (Konva / Fabric)
          </p>
        </div>
      </main>

      {/* Bottom toolbar */}
      <footer className="flex items-center justify-center gap-2 px-4 py-3 border-t bg-white dark:bg-zinc-950">
        {["select", "text", "image", "shape", "brush", "pencil", "table"].map(
          (t) => (
            <button
              key={t}
              onClick={() => setTool(t)}
              className={`px-4 py-2 rounded-md text-sm capitalize transition ${
                tool === t
                  ? "bg-blue-600 text-white"
                  : "bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700"
              }`}
            >
              {t}
            </button>
          )
        )}
        <div className="ml-4 text-xs text-zinc-500">Active: {tool}</div>
      </footer>
    </div>
  );
}
