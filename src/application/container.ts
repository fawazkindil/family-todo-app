import { BrowserRealtimeGateway } from '../infrastructure/browser/BrowserRealtimeGateway';
import { BrowserRoomStorage } from '../infrastructure/browser/BrowserRoomStorage';
import { SupabaseFamilyTodoRepository } from '../infrastructure/supabase/SupabaseFamilyTodoRepository';
import { RoomUseCases, TodoUseCases } from './familyTodo';

export class ApplicationContainer {
  readonly storage = new BrowserRoomStorage();
  readonly repository = new SupabaseFamilyTodoRepository((roomId) => this.storage.getPin(roomId));
  readonly roomUseCases = new RoomUseCases(this.repository, this.storage);
  readonly todoUseCases = new TodoUseCases(this.repository);
  readonly realtime = new BrowserRealtimeGateway();
}

export const appContainer = new ApplicationContainer();
