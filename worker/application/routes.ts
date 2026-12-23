export const apiRoutes: Record<string, readonly string[]> = {
  '/api/rest/v1/todos': ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
  '/api/rest/v1/rpc/create_room': ['POST'],
  '/api/rest/v1/rpc/get_room_status': ['POST'],
  '/api/rest/v1/rpc/get_room_names': ['POST'],
  '/api/rest/v1/rpc/set_room_name': ['POST'],
};

export function isRealtimePath(pathname: string): boolean {
  return pathname === '/api/realtime';
}
