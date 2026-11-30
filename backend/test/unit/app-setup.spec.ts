import { describe, expect, it, vi } from 'vitest';
import { rejectNullBytes } from '../../src/app.setup.js';

function run(url: string) {
  const json = vi.fn();
  const res = { status: vi.fn(() => ({ json })) };
  const next = vi.fn();
  rejectNullBytes({ url }, res, next);
  return { res, json, next };
}

describe('rejectNullBytes', () => {
  it.each(['/orders/%00', '/orders/%00/pay', '/admin/coupons/%00', '/x?a=%00', '/orders/\0'])(
    'recusa %s com 400',
    (url) => {
      const { res, next, json } = run(url);
      expect(res.status).toHaveBeenCalledWith(400);
      expect(json).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
      expect(next).not.toHaveBeenCalled();
    },
  );

  it.each(['/orders', '/orders/5bbe2b4b-0938-4cd6-bee3-9df25db7cb85', '/menu?q=a%20b'])(
    'deixa passar %s',
    (url) => {
      const { next } = run(url);
      expect(next).toHaveBeenCalledOnce();
    },
  );
});
