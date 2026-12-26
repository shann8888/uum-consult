export class HttpError extends Error {
  constructor(public status: number, message: string, public details: Record<string, unknown> = {}) { super(message); }
}
export function missing() { return new HttpError(404, 'The requested record was not found.'); }
export function conflict(message: string) { return new HttpError(409, message); }
export function badInput(message: string) { return new HttpError(400, message); }
