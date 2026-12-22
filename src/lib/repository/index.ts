import { API_BASE_URL } from '../config';
import { createHttpRepository } from './http';
import { createLocalRepository } from './local';
import type { Repository } from './types';

/** Picks the backend from configuration: NEXT_PUBLIC_API_BASE_URL set -> your API, otherwise the built-in demo data. */
export function createRepository(baseUrl = API_BASE_URL): Repository {
  return baseUrl ? createHttpRepository({ baseUrl, useDemoSessions: baseUrl !== '/api/usable' }) : createLocalRepository();
}
export type { Repository, Change } from './types';
export { up, rm } from './types';
