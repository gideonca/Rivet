export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface RequestOptions {
  headers?: Record<string, string>;
  query?: Record<string, string | number | boolean>;
  body?: unknown;
  timeoutMs?: number;
}

export interface HarnessResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
  /** Raw response body as a string */
  text: string;
  /** Asserts the status code equals the expected value */
  expectStatus(expected: number): HarnessResponse;
  /** Asserts the response body contains all entries of the expected object */
  expectBody(expected: Record<string, unknown>): HarnessResponse;
  /** Asserts a specific header value */
  expectHeader(name: string, expected: string): HarnessResponse;
}

export interface HarnessConfig {
  baseUrl: string;
  defaultHeaders?: Record<string, string>;
  timeoutMs?: number;
}

function buildUrl(
  baseUrl: string,
  path: string,
  query?: Record<string, string | number | boolean>
): string {
  const url = new URL(path, baseUrl.endsWith('/') ? baseUrl : baseUrl + '/');
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, String(value));
    }
  }
  return url.toString();
}

function mergeHeaders(
  ...sources: Array<Record<string, string> | undefined>
): Record<string, string> {
  return Object.assign({}, ...sources.filter(Boolean));
}

function wrapResponse(
  status: number,
  rawHeaders: Record<string, string>,
  text: string
): HarnessResponse {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }

  const response: HarnessResponse = {
    status,
    headers: rawHeaders,
    body,
    text,
    expectStatus(expected: number): HarnessResponse {
      if (status !== expected) {
        throw new Error(
          `Expected status ${expected} but got ${status}.\nBody: ${text}`
        );
      }
      return response;
    },
    expectBody(expected: Record<string, unknown>): HarnessResponse {
      if (typeof body !== 'object' || body === null || Array.isArray(body)) {
        throw new Error(
          `Expected response body to be an object but got: ${text}`
        );
      }
      const bodyObj = body as Record<string, unknown>;
      for (const [key, value] of Object.entries(expected)) {
        const actual = bodyObj[key];
        const actualJson = JSON.stringify(actual);
        const expectedJson = JSON.stringify(value);
        if (actualJson !== expectedJson) {
          throw new Error(
            `Expected body["${key}"] to be ${expectedJson} but got ${actualJson}`
          );
        }
      }
      return response;
    },
    expectHeader(name: string, expected: string): HarnessResponse {
      const actual = rawHeaders[name.toLowerCase()];
      if (actual === undefined) {
        throw new Error(`Expected header "${name}" to be present`);
      }
      if (actual !== expected) {
        throw new Error(
          `Expected header "${name}" to be "${expected}" but got "${actual}"`
        );
      }
      return response;
    },
  };

  return response;
}

async function sendRequest(
  method: HttpMethod,
  url: string,
  headers: Record<string, string>,
  options: RequestOptions
): Promise<HarnessResponse> {
  const timeoutMs = options.timeoutMs ?? 30_000;

  const fetchOptions: RequestInit = {
    method,
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  };

  if (options.body !== undefined && method !== 'GET' && method !== 'DELETE') {
    fetchOptions.body = JSON.stringify(options.body);
    if (!headers['content-type']) {
      (fetchOptions.headers as Record<string, string>)['content-type'] =
        'application/json';
    }
  }

  const res = await fetch(url, fetchOptions);
  const text = await res.text();

  const rawHeaders: Record<string, string> = {};
  res.headers.forEach((value, key) => {
    rawHeaders[key.toLowerCase()] = value;
  });

  return wrapResponse(res.status, rawHeaders, text);
}

/**
 * ApiHarness — a simple HTTP API testing harness.
 *
 * @example
 * const harness = new ApiHarness({ baseUrl: 'https://api.example.com' });
 * const res = await harness.get('/users/1');
 * res.expectStatus(200).expectBody({ id: 1 });
 */
export class ApiHarness {
  private readonly config: HarnessConfig;

  constructor(config: HarnessConfig) {
    this.config = config;
  }

  /** Perform a GET request */
  get(path: string, options: RequestOptions = {}): Promise<HarnessResponse> {
    return this.request('GET', path, options);
  }

  /** Perform a POST request */
  post(path: string, options: RequestOptions = {}): Promise<HarnessResponse> {
    return this.request('POST', path, options);
  }

  /** Perform a PUT request */
  put(path: string, options: RequestOptions = {}): Promise<HarnessResponse> {
    return this.request('PUT', path, options);
  }

  /** Perform a PATCH request */
  patch(path: string, options: RequestOptions = {}): Promise<HarnessResponse> {
    return this.request('PATCH', path, options);
  }

  /** Perform a DELETE request */
  delete(path: string, options: RequestOptions = {}): Promise<HarnessResponse> {
    return this.request('DELETE', path, options);
  }

  /** Low-level request method */
  request(
    method: HttpMethod,
    path: string,
    options: RequestOptions = {}
  ): Promise<HarnessResponse> {
    const url = buildUrl(this.config.baseUrl, path, options.query);
    const headers = mergeHeaders(
      { 'accept': 'application/json' },
      this.config.defaultHeaders,
      options.headers
    );
    const timeoutMs = options.timeoutMs ?? this.config.timeoutMs;
    return sendRequest(method, url, headers, { ...options, timeoutMs });
  }
}
