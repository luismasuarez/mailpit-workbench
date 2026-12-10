import { describe, expect, it } from 'vitest';
import { isErrorEnvelope } from '../src/index';

describe('isErrorEnvelope', () => {
  it('accepts a complete envelope', () => {
    expect(
      isErrorEnvelope({
        error: {
          code: 'NOT_FOUND',
          message: 'Route not found',
          requestId: 'req_1',
        },
      }),
    ).toBe(true);
  });

  it('accepts optional details', () => {
    expect(
      isErrorEnvelope({
        error: {
          code: 'LIMIT_EXCEEDED',
          message: 'Too many messages',
          requestId: 'req_2',
          details: { limit: 100 },
        },
      }),
    ).toBe(true);
  });

  it('rejects an unknown code', () => {
    expect(
      isErrorEnvelope({
        error: {
          code: 'SOMETHING_ELSE',
          message: 'Nope',
          requestId: 'req_3',
        },
      }),
    ).toBe(false);
  });

  it('rejects a missing requestId', () => {
    expect(
      isErrorEnvelope({
        error: {
          code: 'INTERNAL_ERROR',
          message: 'Boom',
        },
      }),
    ).toBe(false);
  });

  it('rejects a non-object', () => {
    expect(isErrorEnvelope(null)).toBe(false);
    expect(isErrorEnvelope('error')).toBe(false);
  });
});
