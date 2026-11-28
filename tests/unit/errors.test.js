import { AppError, UpstreamError, ValidationError } from '../../src/utils/errors.js';

describe('Application error classes', () => {
  test('AppError uses safe defaults when only a message is given', () => {
    const err = new AppError('Something failed');
    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('AppError');
    expect(err.message).toBe('Something failed');
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe('INTERNAL_ERROR');
    expect(err.details).toBeUndefined();
  });

  test('AppError keeps custom status, code and details', () => {
    const err = new AppError('Not found', 404, 'NOT_FOUND', ['city']);
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    expect(err.details).toEqual(['city']);
  });

  test('ValidationError is a 400 AppError with empty details by default', () => {
    const err = new ValidationError('Invalid input');
    expect(err).toBeInstanceOf(AppError);
    expect(err.name).toBe('ValidationError');
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.details).toEqual([]);
  });

  test('ValidationError carries field-level details', () => {
    const err = new ValidationError('Invalid input', ['city is required']);
    expect(err.details).toEqual(['city is required']);
  });

  test('UpstreamError is a 502 AppError', () => {
    const err = new UpstreamError('Open-Meteo unavailable');
    expect(err).toBeInstanceOf(AppError);
    expect(err.name).toBe('UpstreamError');
    expect(err.statusCode).toBe(502);
    expect(err.code).toBe('UPSTREAM_ERROR');
  });
});
