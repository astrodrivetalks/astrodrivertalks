/** Shared by the server client (public pages) and the browser client (signed-in areas). */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: Record<string, string[]>) {
    super(message);
  }
}

export interface Paged<T> { items: T[]; total: number; page: number; limit: number }

export type ApiSuccess<T> = { success: true; data: T };
export type ApiFailure = { success: false; error: { code: string; message: string; details?: Record<string, string[]> } };
