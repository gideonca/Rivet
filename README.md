# Rivet

A simple API harness library for testing HTTP APIs in TypeScript/Node.js.

## Installation

```bash
npm install rivet
```

## Usage

```typescript
import { ApiHarness } from 'rivet';

const harness = new ApiHarness({
  baseUrl: 'https://api.example.com',
  defaultHeaders: { Authorization: '******' },
});

// GET
const res = await harness.get('/users/1');
res.expectStatus(200).expectBody({ id: 1, name: 'Alice' });

// POST with body
const created = await harness.post('/users', {
  body: { name: 'Bob' },
});
created.expectStatus(201);

// Query parameters
const list = await harness.get('/users', {
  query: { page: 1, limit: 20 },
});
list.expectStatus(200);
```

## API

### `new ApiHarness(config)`

| Option | Type | Description |
|--------|------|-------------|
| `baseUrl` | `string` | Base URL for all requests |
| `defaultHeaders` | `Record<string, string>` | Headers sent on every request |
| `timeoutMs` | `number` | Default request timeout in ms (default: 30 000) |

### Methods

- `harness.get(path, options?)`
- `harness.post(path, options?)`
- `harness.put(path, options?)`
- `harness.patch(path, options?)`
- `harness.delete(path, options?)`
- `harness.request(method, path, options?)`

### `RequestOptions`

| Option | Type | Description |
|--------|------|-------------|
| `headers` | `Record<string, string>` | Per-request headers |
| `query` | `Record<string, string \| number \| boolean>` | Query string parameters |
| `body` | `unknown` | Request body (serialised as JSON) |
| `timeoutMs` | `number` | Per-request timeout override |

### `HarnessResponse`

| Property | Type | Description |
|----------|------|-------------|
| `status` | `number` | HTTP status code |
| `headers` | `Record<string, string>` | Response headers (lower-cased) |
| `body` | `unknown` | Parsed JSON body, or raw string |
| `text` | `string` | Raw response body string |

Assertion helpers (chainable):
- `.expectStatus(code)` — throws if status doesn't match
- `.expectBody(partial)` — throws if any key/value in `partial` doesn't match
- `.expectHeader(name, value)` — throws if header is missing or doesn't match

## Development

```bash
npm test        # run tests
```
