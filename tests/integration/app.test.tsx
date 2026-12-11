import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";

const notes = [
  { id: "n1", title: "Saved Note", updated_at: "2026-12-10T12:00:00Z", canvas_data: [], tags: ["work"] },
];
const myDayPosts = [
  { id: "d1", date: "2026-12-10", note: "Yesterday was good", mood: "creative", template: "love", user_id: "u1" },
];

vi.mock("@/lib/supabase", () => {
  const auth = {
    getSession: vi.fn(async () => ({
      data: { session: { user: { id: "u1", email: "sarjib@example.com" } } },
    })),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
    signInWithPassword: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => ({ error: null })),
  };
  const from = vi.fn((table: string) => {
    const chain: any = {
      select: vi.fn(() => chain),
      eq: vi.fn(() => chain),
      order: vi.fn(() => chain),
      limit: vi.fn(() => chain),
      gte: vi.fn(() => chain),
      maybeSingle: vi.fn(async () => ({ data: table === "my_day_posts" ? null : null, error: null })),
      single: vi.fn(async () => ({ data: null, error: null })),
      insert: vi.fn(() => chain),
      update: vi.fn(() => chain),
      then: (resolve: any) => {
        if (table === "notes") return resolve({ data: notes, error: null });
        if (table === "my_day_posts") return resolve({ data: myDayPosts, error: null });
        if (table === "social_posts") return resolve({ data: [], error: null });
        return resolve({ data: [], error: null });
      },
    };
    return chain;
  });
  return {
    supabase: {
      auth,
      from,
      functions: { invoke: vi.fn(async () => ({ data: { ok: true }, error: null })) },
      storage: { from: vi.fn(() => ({ upload: vi.fn(), getPublicUrl: vi.fn(() => ({ data: { publicUrl: "" } })) })) },
      channel: vi.fn(() => ({ on: vi.fn().mockReturnThis(), subscribe: vi.fn(), track: vi.fn() })),
      removeChannel: vi.fn(),
    },
  };
});

vi.mock("@/components/Canvas", () => ({
  default: ({ title }: { title?: string }) => <div data-testid="canvas">Canvas: {title}</div>,
}));

import Home from "@/app/page";

describe("NoteStuff integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows the three spaces after login", async () => {
    render(<Home />);
    await waitFor(() => expect(screen.getByText("Notes")).toBeInTheDocument());
    expect(screen.getByText("My Day")).toBeInTheDocument();
    expect(screen.getByText("Social")).toBeInTheDocument();
  });

  it("keeps the note name editable on the canvas", async () => {
    render(<Home />);
    const input = await screen.findByLabelText("Note name");
    expect(input).toHaveValue("Untitled Note");
    fireEvent.change(input, { target: { value: "Renamed Note" } });
    expect(input).toHaveValue("Renamed Note");
  });

  it("My Day shows only the postcard, not phone chrome", async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText("My Day"));
    expect(await screen.findByText("Daily Postcard")).toBeInTheDocument();
    expect(screen.queryByText("9:41")).not.toBeInTheDocument();
    expect(screen.queryByText("🔋")).not.toBeInTheDocument();
    expect(screen.queryByText("📶")).not.toBeInTheDocument();
  });

  it("only offers Cool, Love, and Dark themes", async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText("My Day"));
    expect(await screen.findByText("Cool")).toBeInTheDocument();
    expect(screen.getByText("Love")).toBeInTheDocument();
    expect(screen.getByText("Dark")).toBeInTheDocument();
    expect(screen.queryByText("Stamp")).not.toBeInTheDocument();
    expect(screen.queryByText("Rock")).not.toBeInTheDocument();
    expect(screen.queryByText("Vintage")).not.toBeInTheDocument();
  });

  it("asks before sharing a My Day post", async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText("My Day"));
    const share = await screen.findByText(/Share to Social Feed/);
    fireEvent.click(share.parentElement!.querySelector("button")!);
    expect(await screen.findByText("Share to Social?")).toBeInTheDocument();
  });

  it("lists previously saved notes", async () => {
    render(<Home />);
    const notesBtn = await screen.findAllByTitle("My Notes");
    fireEvent.click(notesBtn[0]);
    expect(await screen.findByText("Saved Note")).toBeInTheDocument();
  });

  it("lists previously saved My Day posts", async () => {
    render(<Home />);
    fireEvent.click(await screen.findByText("My Day"));
    expect(await screen.findByText("Yesterday was good")).toBeInTheDocument();
  });
});
