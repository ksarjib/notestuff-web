import {demoPath} from "./products";
import {demoClient} from "./demoClient";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://hdqhmagigfmsufjnqkye.supabase.co";
const supabaseKey = "sb_publishable_t88BBJBM8Ia4ACdIq54yEA_qlhbvqSL";

export const isDemo=typeof window!=="undefined" && demoPath(window.location.pathname);
const live=()=>createClient(supabaseUrl,supabaseKey);
// A full document load selects exactly one data provider. Never attach a live session to a demo.
export const supabase=isDemo ? demoClient() as unknown as ReturnType<typeof live> : live();
