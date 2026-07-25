const { createClient } = require("@supabase/supabase-js");
const dotenv = require("dotenv");
dotenv.config();

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_KEY) {
  throw new Error(
    "Missing SUPABASE_URL or SUPABASE_SERVICE_KEY environment variables",
  );
}

// IMPORTANT: this uses the SERVICE ROLE key, never the anon key.
// The service key bypasses RLS and must never be exposed to the frontend.
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  },
);

module.exports = { supabase };
