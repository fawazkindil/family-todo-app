import type { SupabaseConfig, WorkerEnv } from '../../domain/config.ts';

export function validateSupabaseConfig(
  env: WorkerEnv,
): { config: SupabaseConfig } | { error: string } {
  if (typeof env.SUPABASE_URL !== 'string' || !env.SUPABASE_URL.trim()) {
    return { error: 'SUPABASE_URL is missing from Worker runtime settings.' };
  }
  if (typeof env.SUPABASE_ANON_KEY !== 'string' || !env.SUPABASE_ANON_KEY) {
    return { error: 'SUPABASE_ANON_KEY is missing from Worker runtime settings.' };
  }
  if (
    !env.SUPABASE_ANON_KEY.startsWith('sb_publishable_') ||
    env.SUPABASE_ANON_KEY.length === 'sb_publishable_'.length ||
    env.SUPABASE_ANON_KEY.trim() !== env.SUPABASE_ANON_KEY
  ) {
    return { error: 'SUPABASE_ANON_KEY must be a publishable key without surrounding whitespace.' };
  }

  try {
    const url = new URL(env.SUPABASE_URL);
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (
      (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:')) ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash
    ) {
      return { error: 'SUPABASE_URL must be an HTTPS project origin without a path or query.' };
    }
    return { config: { url, publishableKey: env.SUPABASE_ANON_KEY } };
  } catch {
    return { error: 'SUPABASE_URL is not a valid URL.' };
  }
}
