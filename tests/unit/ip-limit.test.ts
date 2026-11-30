// @vitest-environment node
/**
 * Tests for the per-IP request limiter.
 */

import { describe, test, expect } from 'vitest';
import { clientIp, createIpLimiter } from '@/lib/ip-limit';

describe('createIpLimiter', () => {
  test('allows max requests per window, per IP, then resets', () => {
    let time = 0;
    const limiter = createIpLimiter(3, 60_000, () => time);
    expect([1, 2, 3, 4].map(() => limiter.allow('a'))).toEqual([true, true, true, false]);
    expect(limiter.allow('b')).toBe(true);
    expect(limiter.retryAfter('a')).toBe(60);

    time = 30_000;
    expect(limiter.allow('a')).toBe(false);
    expect(limiter.retryAfter('a')).toBe(30);

    time = 60_000;
    expect(limiter.allow('a')).toBe(true);
  });

  test('stays bounded: past 10,000 IPs the oldest is forgotten', () => {
    const limiter = createIpLimiter(1, 60_000, () => 0);
    limiter.allow('first');
    expect(limiter.allow('first')).toBe(false);
    for (let i = 0; i < 10_000; i++) limiter.allow(`ip${i}`);
    // "first" was evicted, so it starts a fresh window
    expect(limiter.allow('first')).toBe(true);
  });
});

describe('clientIp', () => {
  const request = (headers: Record<string, string>) => new Request('http://localhost/', { headers });

  test('uses the first X-Forwarded-For hop, then X-Real-IP', () => {
    expect(clientIp(request({ 'x-forwarded-for': '203.0.113.9, 10.0.0.1' }))).toBe('203.0.113.9');
    expect(clientIp(request({ 'x-real-ip': '198.51.100.7' }))).toBe('198.51.100.7');
    expect(clientIp(request({}))).toBe('unknown');
  });
});
