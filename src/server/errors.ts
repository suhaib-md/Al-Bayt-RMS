export class AppError extends Error {
  constructor(public code: string, public status: number, message: string, public retryable = false) { super(message); }
}
export function safeError(error: unknown): AppError {
  return error instanceof AppError ? error : new AppError('INTERNAL_ERROR', 500, 'The request could not be completed.');
}
