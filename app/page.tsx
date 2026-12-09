"use client";

import Canvas from "@/components/Canvas";

export default function Home() {
  return (
    <div className="flex flex-col h-screen bg-zinc-100 dark:bg-zinc-900">
      <header className="flex items-center justify-between px-4 py-3 border-b bg-white dark:bg-zinc-950 shrink-0">
        <h1 className="text-xl font-semibold">NoteStuff</h1>
        <div className="text-sm text-zinc-500">MVP Canvas · Konva</div>
      </header>

      <main className="flex-1 overflow-hidden">
        <Canvas />
      </main>
    </div>
  );
}
