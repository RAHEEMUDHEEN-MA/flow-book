// Calls to /api. Anything that isn't a JSON reply counts as "server not reachable": a static host answers /api with
// the app's own page and status 200, which must not look like success.

export class Unreachable extends Error {}

export class ApiError extends Error {
  constructor(public status: number) {
    super(`API said ${status}`);
  }
}

export type Send = <T>(method: 'POST' | 'DELETE', path: string, body: unknown) => Promise<T>;

export const send: Send = async <T>(method: 'POST' | 'DELETE', path: string, body: unknown): Promise<T> => {
  let response: Response;
  try {
    response = await fetch(`/api${path}`, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Unreachable('No connection');
  }
  if (!response.headers.get('content-type')?.includes('application/json')) throw new Unreachable('No API here');
  if (!response.ok) throw new ApiError(response.status);
  return (await response.json()) as T;
};
