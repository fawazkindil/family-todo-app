import type { WorkerEnv } from '../domain/config.ts';
import { validateSupabaseConfig } from '../infrastructure/supabase/config.ts';
import { proxySupabaseRest } from '../infrastructure/supabase/restProxy.ts';
import { openSupabaseRealtime } from '../infrastructure/supabase/realtime.ts';
import { apiRoutes, isRealtimePath } from './routes.ts';
import { errorResponse } from '../domain/http.ts';

export class WorkerRequestUseCase {
  async handle(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request);

    const methods = apiRoutes[pathname];
    if (pathname !== '/api/realtime' && !methods) return errorResponse('Not found.', 404);
    if (isRealtimePath(pathname) ? request.method !== 'GET' : !methods?.includes(request.method)) {
      return errorResponse('Method not allowed.', 405);
    }

    const validation = validateSupabaseConfig(env);
    if ('error' in validation) {
      console.error(`Task service is not configured: ${validation.error}`);
      return errorResponse(`Task service is not configured: ${validation.error}`, 503);
    }

    if (isRealtimePath(pathname)) {
      return openSupabaseRealtime(request, validation.config, ctx);
    }
    return proxySupabaseRest(request, validation.config);
  }
}
