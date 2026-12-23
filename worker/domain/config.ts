export interface WorkerEnv {
  ASSETS: Fetcher;
  SUPABASE_URL: string;
  SUPABASE_ANON_KEY: string;
}

export interface SupabaseConfig {
  url: URL;
  publishableKey: string;
}
