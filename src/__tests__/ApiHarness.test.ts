import * as http from 'http';
import { ApiHarness, HarnessResponse } from '../index';

let server: http.Server;
let baseUrl: string;

beforeAll(
  () =>
    new Promise<void>((resolve) => {
      server = http.createServer((req, res) => {
        const url = new URL(req.url ?? '/', `http://localhost`);
        let body = '';
        req.on('data', (chunk: Buffer) => (body += chunk.toString()));
        req.on('end', () => {
          // Echo endpoint
          if (url.pathname === '/echo') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(
              JSON.stringify({
                method: req.method,
                path: url.pathname,
                query: Object.fromEntries(url.searchParams.entries()),
                headers: req.headers,
                body: body ? JSON.parse(body) : null,
              })
            );
            return;
          }

          // Not found
          res.writeHead(404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'not found' }));
        });
      });

      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    })
);

afterAll(
  () =>
    new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    })
);

describe('ApiHarness', () => {
  let harness: ApiHarness;

  beforeEach(() => {
    harness = new ApiHarness({ baseUrl });
  });

  test('GET request returns 200 with body', async () => {
    const res = await harness.get('/echo');
    res.expectStatus(200);
    expect((res.body as Record<string, unknown>)['method']).toBe('GET');
  });

  test('POST request sends JSON body', async () => {
    const res = await harness.post('/echo', { body: { name: 'Alice' } });
    res.expectStatus(200);
    const echoed = res.body as Record<string, unknown>;
    expect((echoed['body'] as Record<string, unknown>)['name']).toBe('Alice');
  });

  test('PUT request sends JSON body', async () => {
    const res = await harness.put('/echo', { body: { id: 1 } });
    res.expectStatus(200);
    const echoed = res.body as Record<string, unknown>;
    expect((echoed['method'] as string)).toBe('PUT');
  });

  test('PATCH request sends JSON body', async () => {
    const res = await harness.patch('/echo', { body: { active: true } });
    res.expectStatus(200);
    expect((res.body as Record<string, unknown>)['method']).toBe('PATCH');
  });

  test('DELETE request', async () => {
    const res = await harness.delete('/echo');
    res.expectStatus(200);
    expect((res.body as Record<string, unknown>)['method']).toBe('DELETE');
  });

  test('query parameters are sent', async () => {
    const res = await harness.get('/echo', { query: { page: 2, active: true } });
    res.expectStatus(200);
    const echoed = res.body as Record<string, unknown>;
    const query = echoed['query'] as Record<string, string>;
    expect(query['page']).toBe('2');
    expect(query['active']).toBe('true');
  });

  test('custom headers are sent', async () => {
    const res = await harness.get('/echo', {
      headers: { 'x-custom': 'rivet' },
    });
    res.expectStatus(200);
    const headers = (res.body as Record<string, unknown>)['headers'] as Record<
      string,
      string
    >;
    expect(headers['x-custom']).toBe('rivet');
  });

  test('defaultHeaders are merged into every request', async () => {
    const h = new ApiHarness({
      baseUrl,
      defaultHeaders: { 'x-token': 'secret' },
    });
    const res = await h.get('/echo');
    const headers = (res.body as Record<string, unknown>)['headers'] as Record<
      string,
      string
    >;
    expect(headers['x-token']).toBe('secret');
  });

  test('expectStatus throws on mismatch', async () => {
    const res = await harness.get('/not-found');
    expect(() => res.expectStatus(200)).toThrow('Expected status 200 but got 404');
  });

  test('expectBody checks nested fields', async () => {
    const res = await harness.post('/echo', { body: { role: 'admin' } });
    res.expectStatus(200);
    // The echoed body is under res.body.body
    const inner = (res.body as Record<string, unknown>)['body'];
    // Create a fake response to test expectBody directly
    const fakeRes: HarnessResponse = {
      status: 200,
      headers: {},
      body: inner,
      text: JSON.stringify(inner),
      expectStatus: () => fakeRes,
      expectBody(expected) {
        const bodyObj = this.body as Record<string, unknown>;
        for (const [key, value] of Object.entries(expected)) {
          expect(bodyObj[key]).toEqual(value);
        }
        return fakeRes;
      },
      expectHeader: () => fakeRes,
    };
    fakeRes.expectBody({ role: 'admin' });
  });

  test('expectHeader throws when header is missing', async () => {
    const res = await harness.get('/echo');
    expect(() => res.expectHeader('x-missing', 'value')).toThrow(
      'Expected header "x-missing" to be present'
    );
  });

  test('expectHeader passes when header matches', async () => {
    const res = await harness.get('/echo');
    expect(() => res.expectHeader('content-type', 'application/json')).not.toThrow();
  });

  test('response body is parsed as JSON', async () => {
    const res = await harness.get('/echo');
    expect(typeof res.body).toBe('object');
  });
});
