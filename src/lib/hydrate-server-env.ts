/** Mirror VITE_SUPABASE_URL → SUPABASE_URL for server routes (PCB upload, admin). */
export function hydrateSupabaseServerEnv(): void {
  if (!process.env.SUPABASE_URL && process.env.VITE_SUPABASE_URL) {
    process.env.SUPABASE_URL = process.env.VITE_SUPABASE_URL;
  }
}
