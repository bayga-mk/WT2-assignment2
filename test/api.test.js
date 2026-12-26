const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { once } = require('node:events');
const { spawn } = require('node:child_process');

let server;
let baseUrl;
let temporaryDirectory;
let dataFile;
let seed;
const logs = [];
const errors = [];
const originalLog = console.log;
const originalError = console.error;

before(async () => {
  temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'assignment2-'));
  dataFile = path.join(temporaryDirectory, 'products.json');
  seed = await fs.readFile(path.join(__dirname, '../data/products.json'), 'utf8');
  await fs.writeFile(dataFile, seed);
  process.env.DATA_FILE = dataFile;
  console.log = (...args) => logs.push(args.join(' '));
  console.error = (...args) => errors.push(args.join(' '));
  server = require('../src/app').listen(0, '127.0.0.1');
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  console.log = originalLog;
  console.error = originalError;
  if (server) await new Promise((resolve) => server.close(resolve));
  if (temporaryDirectory) await fs.rm(temporaryDirectory, { recursive: true, force: true });
  delete process.env.DATA_FILE;
});

async function request(route, method = 'GET', body) {
  const options = { method };
  if (body !== undefined) {
    options.headers = { 'Content-Type': 'application/json' };
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const response = await fetch(baseUrl + route, options);
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: text ? JSON.parse(text) : null };
}

const product = { name: 'Test Keyboard', category: 'electronics', price: 25, inStock: true };

test('info preserves student identity and each request has a unique UUID', async () => {
  const a = await request('/');
  const b = await request('/');
  assert.equal(a.status, 200);
  assert.equal(a.body.data.fullName, 'Baygali Zhumabay');
  assert.equal(a.body.data.variant, 4);
  assert.match(a.headers.get('x-request-id'), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.notEqual(a.headers.get('x-request-id'), b.headers.get('x-request-id'));
});

test('list and case-insensitive exact category filter preserve response shape', async () => {
  const all = await request('/api/products');
  assert.equal(all.status, 200);
  assert.ok(all.body.count >= 5);
  assert.equal(all.body.count, all.body.data.length);
  const filtered = await request('/api/products?category=ELECTRONICS');
  assert.equal(filtered.status, 200);
  assert.ok(filtered.body.count > 0);
  assert.ok(filtered.body.data.every((item) => item.category.toLowerCase() === 'electronics'));
  assert.deepEqual((await request('/api/products?category=electro')).body, { count: 0, data: [] });
  assert.equal((await request('/api/products?category=a&category=b')).status, 400);
});

test('CRUD persists records, protects server fields and distinguishes PUT from PATCH', async () => {
  const created = await request('/api/products', 'POST', { ...product, id: 'forged', createdAt: 'forged', extra: true });
  assert.equal(created.status, 201);
  const item = created.body.data;
  const location = created.headers.get('location');
  assert.equal(location, `/api/products/${item.id}`);
  assert.notEqual(item.id, 'forged');
  assert.equal(item.extra, undefined);
  assert.ok(!Number.isNaN(Date.parse(item.createdAt)));
  assert.deepEqual((await request(location)).body.data, item);
  const replaced = await request(location, 'PUT', { name: 'Replacement', category: 'home', price: 0 });
  assert.equal(replaced.status, 200);
  assert.equal(replaced.body.data.inStock, undefined);
  assert.equal(replaced.body.data.createdAt, item.createdAt);
  const patched = await request(location, 'PATCH', { price: 15, inStock: false, id: 'forged' });
  assert.equal(patched.status, 200);
  assert.equal(patched.body.data.name, 'Replacement');
  assert.equal(patched.body.data.id, item.id);
  assert.equal(patched.body.data.inStock, false);
  const stored = JSON.parse(await fs.readFile(dataFile, 'utf8')).find((record) => record.id === item.id);
  assert.deepEqual(stored, patched.body.data);
  const deleted = await request(location, 'DELETE');
  assert.equal(deleted.status, 204);
  assert.equal(deleted.body, null);
  assert.equal((await request(location)).status, 404);
});

test('validation collects all problems and runs before missing-ID lookup', async () => {
  const invalid = await request('/api/products', 'POST', { name: ' ', category: 7, price: -1, inStock: 'yes' });
  assert.equal(invalid.status, 400);
  assert.equal(invalid.body.error.message, 'Validation failed');
  assert.equal(invalid.body.error.details.length, 4);
  assert.equal((await request('/api/products/missing', 'PUT', {})).body.error.details.length, 3);
  assert.equal((await request('/api/products/missing', 'PATCH', { price: -1 })).status, 400);
  assert.equal((await request('/api/products/missing', 'PUT', product)).status, 404);
  assert.equal((await request('/api/products/missing', 'PATCH', { price: 0 })).status, 404);
});

test('missing, array, null and primitive bodies are handled consistently', async () => {
  for (const body of [undefined, [], 'null', '42', '"text"']) {
    const result = await request('/api/products', 'POST', body);
    assert.equal(result.status, 400);
    assert.equal(result.body.error.status, 400);
  }
});

test('invalid JSON uses the required error and still receives request tracing', async () => {
  const result = await request('/api/products', 'POST', '{"name":');
  assert.equal(result.status, 400);
  assert.deepEqual(result.body, { error: { status: 400, message: 'Invalid JSON in request body' } });
  assert.ok(result.headers.get('x-request-id'));
});

test('unknown paths and missing records return JSON 404', async () => {
  for (const [route, method] of [['/unknown', 'GET'], ['/unknown', 'POST'], ['/api/products/a/b', 'GET'], ['/api/products/missing', 'GET'], ['/api/products/missing', 'DELETE']]) {
    const result = await request(route, method);
    assert.equal(result.status, 404);
    assert.equal(result.body.error.status, 404);
  }
});

test('unsupported methods return 405 and correct Allow headers for every known path', async () => {
  for (const [route, method, allow] of [['/', 'POST', 'GET'], ['/api/products', 'PUT', 'GET, POST'], ['/api/products/missing', 'POST', 'GET, PUT, PATCH, DELETE'], ['/api/products', 'OPTIONS', 'GET, POST'], ['/api/products/missing', 'OPTIONS', 'GET, PUT, PATCH, DELETE'], ['/', 'HEAD', 'GET']]) {
    const result = await request(route, method);
    assert.equal(result.status, 405);
    assert.equal(result.headers.get('allow'), allow);
    if (method !== 'HEAD') assert.equal(result.body.error.message, 'Method not allowed');
  }
});

test('simultaneous writes do not lose products', async () => {
  const initial = (await request('/api/products')).body.count;
  const results = await Promise.all(Array.from({ length: 8 }, (_, index) => request('/api/products', 'POST', { ...product, name: `Concurrent ${index}` })));
  assert.ok(results.every((result) => result.status === 201));
  assert.equal((await request('/api/products')).body.count, initial + 8);
  await Promise.all(results.map((result) => request(result.headers.get('location'), 'DELETE')));
  assert.equal((await request('/api/products')).body.count, initial);
});

test('async storage errors reach the 500 handler without leaking internals, then recover', async () => {
  const validData = await fs.readFile(dataFile, 'utf8');
  try {
    await fs.writeFile(dataFile, '{corrupt');
    for (const [method, body] of [['GET', undefined], ['POST', product]]) {
      const result = await request('/api/products', method, body);
      assert.equal(result.status, 500);
      assert.deepEqual(result.body, { error: { status: 500, message: 'Internal server error', requestId: result.headers.get('x-request-id') } });
    }
    assert.ok(errors.some((line) => line.includes('SyntaxError')));
  } finally {
    await fs.writeFile(dataFile, validData);
  }
  assert.equal((await request('/api/products')).status, 200);
  const created = await request('/api/products', 'POST', product);
  assert.equal(created.status, 201);
  await request(created.headers.get('location'), 'DELETE');
});

test('logger includes timestamp, short ID, method, URL, final status and duration', async () => {
  const result = await request('/api/products?category=home');
  const shortId = result.headers.get('x-request-id').slice(0, 8);
  assert.ok(logs.some((line) => new RegExp(`^\\[\\d{4}-\\d{2}-\\d{2}T[^\\]]+Z\\] ${shortId} GET /api/products\\?category=home 200 - \\d+ms$`).test(line)));
});

test('data survives a new server process using PORT and DATA_FILE', async () => {
  const child = spawn(process.execPath, ['src/server.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: '0', DATA_FILE: dataFile },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  try {
    const address = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
      let output = '';
      child.on('error', (error) => { clearTimeout(timeout); reject(error); });
      child.on('exit', (code) => { clearTimeout(timeout); reject(new Error(`Server exited: ${code}`)); });
      child.stdout.on('data', (chunk) => {
        output += chunk;
        const match = output.match(/http:\/\/localhost:(\d+)/);
        if (match) { clearTimeout(timeout); resolve(`http://127.0.0.1:${match[1]}`); }
      });
    });
    const response = await fetch(address + '/api/products');
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, JSON.parse(await fs.readFile(dataFile, 'utf8')));
  } finally {
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  }
});
