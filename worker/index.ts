import type { WorkerEnv } from './domain/config.ts';
import { WorkerEntrypoint } from './presentation/WorkerEntrypoint.ts';

const worker = new WorkerEntrypoint();

export default {
  fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    return worker.fetch(request, env, ctx);
  },
};
