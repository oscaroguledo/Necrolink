/**
 * Integration tests for POST /api/zombie endpoint (spec 03, phase 5).
 */

import { describe, test, expect, vi, beforeEach } from 'vitest';
import { POST } from '@/app/api/zombie/route';
import { NextRequest } from 'next/server';
import type { ArchivedSnapshot } from '@/types/link';

// Mock the detector module
vi.mock('@/lib/zombie/detector', async () => {
  const actual = await vi.importActual('@/lib/zombie/detector');
  return {
    ...actual,
    detectZombie: vi.fn(),
  };
});

// Mock logger
vi.mock('@/lib/logger', () => ({
  log: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

import { detectZombie } from '@/lib/zombie/detector';
import { log } from '@/lib/logger';

describe('POST /api/zombie', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // The route's limiter lives for the whole file, so each request gets its own IP
  let nextIp = 0;
  const createRequest = (body: unknown): NextRequest => {
    return new NextRequest('http://localhost:3000/api/zombie', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `10.1.0.${++nextIp}` },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
  };

  test('valid request returns zombie report', async () => {
    const mockReport = {
      isZombie: true,
      confidence: 0.9,
      method: 'heuristic' as const,
      reason: 'The page now shows parking page content',
      changes: {
        titleChanged: true,
        contentDrift: 'complete' as const,
        possibleTakeover: true,
      },
    };

    vi.mocked(detectZombie).mockResolvedValue(mockReport);

    const body = {
      linkId: 'link_1',
      url: 'https://example.com',
      finalUrl: 'https://example.com',
      suspicionReason: 'Suspicious content detected',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data).toEqual(mockReport);
    expect(detectZombie).toHaveBeenCalledWith(
      {
        url: body.url,
        finalUrl: body.finalUrl,
        suspicionReason: body.suspicionReason,
      },
      expect.objectContaining({
        aiBudget: { remaining: 1 },
      })
    );
  });

  test('valid request with archived snapshot', async () => {
    const archived: ArchivedSnapshot = {
      url: 'https://web.archive.org/web/20230101120000/https://example.com',
      timestamp: '2023-01-01T12:00:00Z',
      originalTimestamp: '20230101120000',
      statusCode: '200',
      mimeType: 'text/html',
    };

    const mockReport = {
      isZombie: false,
      confidence: 0.85,
      method: 'heuristic' as const,
      reason: 'Most of the original text is still on the page',
      changes: {
        titleChanged: false,
        contentDrift: 'minor' as const,
        possibleTakeover: false,
      },
    };

    vi.mocked(detectZombie).mockResolvedValue(mockReport);

    const body = {
      linkId: 'link_2',
      url: 'https://example.com',
      finalUrl: 'https://example.com',
      archived,
      suspicionReason: 'Page has been updated',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(detectZombie).toHaveBeenCalledWith(
      expect.objectContaining({
        archived,
      }),
      expect.anything()
    );
  });

  test('missing linkId returns 400', async () => {
    const body = {
      url: 'https://example.com',
      finalUrl: 'https://example.com',
      suspicionReason: 'Suspicious',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error.code).toBe('INVALID_REQUEST');
    expect(data.error.message).toContain('linkId');
  });

  test('invalid url returns 400', async () => {
    const body = {
      linkId: 'link_1',
      url: 'not-a-url',
      finalUrl: 'https://example.com',
      suspicionReason: 'Suspicious',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error.message).toContain('url');
  });

  test('invalid finalUrl returns 400', async () => {
    const body = {
      linkId: 'link_1',
      url: 'https://example.com',
      finalUrl: 'invalid',
      suspicionReason: 'Suspicious',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error.message).toContain('finalUrl');
  });

  test('missing suspicionReason returns 400', async () => {
    const body = {
      linkId: 'link_1',
      url: 'https://example.com',
      finalUrl: 'https://example.com',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
    expect(data.error.message).toContain('suspicionReason');
  });

  test('invalid JSON returns 400', async () => {
    const request = createRequest('{invalid json}');

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data.success).toBe(false);
  });

  test('detectZombie error returns 500', async () => {
    vi.mocked(detectZombie).mockRejectedValue(new Error('Network failure'));

    const body = {
      linkId: 'link_1',
      url: 'https://example.com',
      finalUrl: 'https://example.com',
      suspicionReason: 'Suspicious',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(500);
    expect(data.success).toBe(false);
    expect(data.error.code).toBe('INTERNAL_ERROR');
  });

  test('parked page returns zombie with high confidence', async () => {
    const mockReport = {
      isZombie: true,
      confidence: 0.95,
      method: 'heuristic' as const,
      reason: 'The page now shows parking page content',
      changes: {
        titleChanged: true,
        contentDrift: 'complete' as const,
        possibleTakeover: true,
      },
    };

    vi.mocked(detectZombie).mockResolvedValue(mockReport);

    const body = {
      linkId: 'link_parked',
      url: 'https://parked-domain.com',
      finalUrl: 'https://parked-domain.com',
      suspicionReason: 'Domain appears to be parked',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data.isZombie).toBe(true);
    expect(data.data.confidence).toBeGreaterThan(0.9);
    expect(data.data.changes.possibleTakeover).toBe(true);
  });

  test('living link returns not zombie', async () => {
    const mockReport = {
      isZombie: false,
      confidence: 0.9,
      method: 'heuristic' as const,
      reason: 'Most of the original text is still on the page',
      changes: {
        titleChanged: false,
        contentDrift: 'none' as const,
        possibleTakeover: false,
      },
    };

    vi.mocked(detectZombie).mockResolvedValue(mockReport);

    const body = {
      linkId: 'link_living',
      url: 'https://example.com',
      finalUrl: 'https://example.com',
      suspicionReason: 'Page has been redesigned',
    };

    const request = createRequest(body);
    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.data.isZombie).toBe(false);
    expect(data.data.changes.contentDrift).toBe('none');
  });

  const living = {
    isZombie: false,
    confidence: 0.9,
    method: 'heuristic' as const,
    reason: 'Same page',
    changes: { titleChanged: false, contentDrift: 'none' as const, possibleTakeover: false },
  };
  const fromIp = (ip: string, url = 'https://example.com/paper') =>
    new NextRequest('http://localhost:3000/api/zombie', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': `${ip}, 10.0.0.1` },
      body: JSON.stringify({ linkId: 'link_1', url, finalUrl: url, suspicionReason: 'Redirected' }),
    });

  test('each IP gets 20 checks a minute, then 429 with Retry-After', async () => {
    vi.mocked(detectZombie).mockResolvedValue(living);
    for (let i = 0; i < 20; i++) expect((await POST(fromIp('203.0.113.9'))).status).toBe(200);

    const limited = await POST(fromIp('203.0.113.9'));
    expect(limited.status).toBe(429);
    expect((await limited.json()).error.code).toBe('RATE_LIMITED');
    expect(Number(limited.headers.get('retry-after'))).toBeGreaterThan(0);
    expect(detectZombie).toHaveBeenCalledTimes(20);

    // Another client is not affected
    expect((await POST(fromIp('198.51.100.7'))).status).toBe(200);
  });

  test('never logs the cited URL', async () => {
    vi.mocked(detectZombie).mockResolvedValue(living);
    await POST(fromIp('192.0.2.44', 'https://secret-citation.example.org/private'));
    vi.mocked(detectZombie).mockRejectedValue(new TypeError('fetch failed: https://secret-citation.example.org/private'));
    expect((await POST(fromIp('192.0.2.44', 'https://secret-citation.example.org/private'))).status).toBe(500);

    const calls = [log.info, log.warn, log.error].flatMap((fn) => vi.mocked(fn).mock.calls);
    expect(calls.map(([event]) => event)).toEqual(expect.arrayContaining(['zombie.finished', 'zombie.failed']));
    expect(JSON.stringify(calls)).not.toContain('secret-citation');
  });
});
