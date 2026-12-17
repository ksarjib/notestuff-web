import { test } from "node:test";
import assert from "node:assert/strict";
import { rebase, mergeMessages } from "../lib/merge.ts";

const a = { id: "a", text: "one" };
const b = { id: "b", text: "two" };
const edit = { ...a, text: "new" };
test("concurrent additions survive", () => assert.deepEqual(rebase([], [a], [b]), [b,a]));
test("equal-length edit survives another insertion", () => assert.deepEqual(rebase([a], [edit], [a,b]), [edit,b]));
test("remote clear beats a stale edit", () => assert.deepEqual(rebase([a], [edit], []), []));
test("local delete retains remote addition", () => assert.deepEqual(rebase([a], [], [a,b]), [b]));
test("reordering retains remote edits", () => assert.deepEqual(rebase([a,b], [b,a], [edit,b]), [b,edit]));
test("duplicate chat events and late history", () => assert.deepEqual(mergeMessages([a], [a,b]), [a,b]));
