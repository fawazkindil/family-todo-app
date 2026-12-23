import type { WorkerEnv } from '../domain/config.ts';
import { WorkerRequestUseCase } from '../application/useCases.ts';

export class WorkerEntrypoint {
  private readonly useCase: WorkerRequestUseCase;

  constructor() {
    this.useCase = new WorkerRequestUseCase();
  }

  fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    return this.useCase.handle(request, env, ctx);
  }
}
