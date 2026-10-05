import { ZodError } from 'zod';

export class AppError extends Error {
  constructor(
    public code: string,
    public status: number,
    message: string,
    public retryable = false,
    public retryAfterSeconds?: number,
    public fieldErrors?: Record<string, string>,
  ) { super(message); }
}
export function safeError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) return new AppError('INVALID_PAYLOAD', 422, 'Check the submitted fields.');
  return new AppError('INTERNAL_ERROR', 500, 'The request could not be completed.');
}
