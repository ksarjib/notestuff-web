import { createClient } from "@supabase/supabase-js";

const supabaseUrl = "https://hdqhmagigfmsufjnqkye.supabase.co";
const supabaseKey = "sb_publishable_t88BBJBM8Ia4ACdIq54yEA_qlhbvqSL";

export const supabase = createClient(supabaseUrl, supabaseKey);
