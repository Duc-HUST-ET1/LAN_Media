import type { ErrorRequestHandler, RequestHandler } from 'express';
import { isDatabaseUnavailable } from '../database/DatabaseErrors.js';

export const notFoundHandler: RequestHandler = (_request, response) => {
  response.status(404).json({ error: { message: 'Route not found.' } });
};

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  const isApiError = typeof error === 'object' && error !== null && 'statusCode' in error;
  const databaseUnavailable = isDatabaseUnavailable(error);
  const status = typeof error === 'object' && error !== null && 'status' in error
    ? Number(error.status)
    : 500;
  const apiStatus = isApiError && typeof error.statusCode === 'number' ? error.statusCode : status;
  const safeStatus = databaseUnavailable ? 503 : apiStatus >= 400 && apiStatus < 600 ? apiStatus : 500;

  if (process.env.NODE_ENV !== 'production') {
    console.error(error instanceof Error ? error.message : 'Unexpected request error.');
  }

  response.status(safeStatus).json({
    error: { message: safeStatus === 500 ? 'Internal server error.' : safeStatus === 503 ? 'Database is unavailable.' : error instanceof Error ? error.message : 'Request failed.' },
  });
};
