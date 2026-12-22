export interface KitsuHostRequest {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  body?: unknown;
}

export interface KitsuHostResponse {
  status: number;
  body: unknown;
}