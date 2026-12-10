import { randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { ErrorCode, ErrorEnvelope } from '@mpw/contracts';
import type { AppConfig } from './config.js';

export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: ErrorCode;
  readonly details?: unknown;

  constructor(statusCode: number, code: ErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
    if (details !== undefined) {
      this.details = details;
    }
  }
}

export function requestIdFor(request: FastifyRequest): string {
  const header = request.headers['x-request-id'];
  if (typeof header === 'string' && header.length > 0 && header.length <= 128) {
    return header;
  }
  return randomUUID();
}

export function sendError(
  reply: FastifyReply,
  requestId: string,
  statusCode: number,
  code: ErrorCode,
  message: string,
  details?: unknown,
): FastifyReply {
  const envelope: ErrorEnvelope = {
    error: {
      code,
      message,
      requestId,
      ...(details === undefined ? {} : { details }),
    },
  };

  return reply.code(statusCode).header('x-request-id', requestId).send(envelope);
}

export function isApiPath(url: string): boolean {
  const path = url.split('?')[0] ?? url;
  return path.startsWith('/api') || path === '/healthz' || path === '/readyz';
}

export function registerErrorHandler(app: FastifyInstance, config: AppConfig): void {
  app.setErrorHandler((error: unknown, request, reply) => {
    const requestId = requestIdFor(request);

    if (error instanceof HttpError) {
      app.log.warn({ requestId, code: error.code }, error.message);
      return sendError(
        reply,
        requestId,
        error.statusCode,
        error.code,
        error.message,
        error.details,
      );
    }

    const statusCode =
      typeof error === 'object' && error !== null && 'statusCode' in error
        ? Number(error.statusCode)
        : 500;
    const safeStatus = Number.isFinite(statusCode) ? statusCode : 500;
    const code: ErrorCode = safeStatus === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR';
    const rawMessage = error instanceof Error ? error.message : String(error);
    const message = safeStatus >= 500 ? 'Internal server error' : rawMessage;

    app.log.error(
      {
        requestId,
        err: config.nodeEnv === 'production' ? { message: rawMessage } : error,
      },
      'Request failed',
    );

    return sendError(reply, requestId, safeStatus, code, message);
  });
}

export function registerNotFoundHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((request, reply) => {
    const requestId = requestIdFor(request);
    return sendError(reply, requestId, 404, 'NOT_FOUND', 'Route not found');
  });
}
