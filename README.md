# Assignment 2 - Products API with Express

**Full name:** Baygali Zhumabay<br>
**Group:** SE-2531<br>
**Last digit of student ID:** 4<br>
**Variant:** 4 - Products

An Express 5 rebuild of Assignment 1 with MVC layers, asynchronous JSON-file persistence and custom middleware. JSON responses serve as the view. Express is the only direct runtime dependency.

## Install and run

Install Node.js 22 or newer and npm, then run from this directory:

```bash
npm install
npm start
```

The API runs at `http://localhost:3000`. For automatic restart:

```bash
npm run dev
```

To change the port in PowerShell:

```powershell
$env:PORT = '4000'
npm start
```

In Bash: `PORT=4000 npm start`. `src/app.js` exports the configured app without listening; `src/server.js` starts it.

## Endpoints

| Method | Path | Success | Behavior |
| --- | --- | --- | --- |
| GET | `/` | 200 | Student information and endpoints |
| GET | `/api/products` | 200 | All products |
| GET | `/api/products?category=electronics` | 200 | Exact, case-insensitive category filter |
| GET | `/api/products/:id` | 200 | One product; 404 if missing |
| POST | `/api/products` | 201 | Create; includes Location header |
| PUT | `/api/products/:id` | 200 | Full replacement; 400 or 404 on error |
| PATCH | `/api/products/:id` | 200 | Partial update; 400 or 404 on error |
| DELETE | `/api/products/:id` | 204 | Delete; empty body; 404 if missing |

Unsupported methods on known paths return 405 with Allow; unknown paths return JSON 404. HEAD is explicitly rejected to preserve Assignment 1's method map; its response has no body as required by HTTP. OPTIONS also returns 405. Repeated category parameters return 400 because the filter accepts one string.

## Product fields and responses

| Field | Type | Rule |
| --- | --- | --- |
| name | string | Required, non-empty |
| category | string | Required, non-empty |
| price | number | Required, finite, greater than or equal to zero |
| inStock | boolean | Optional |
| id | string | Server-generated UUID |
| createdAt, updatedAt | strings | Server-generated ISO timestamps |

Example POST body:

```json
{ "name": "Keyboard", "category": "electronics", "price": 25, "inStock": true }
```

Unknown fields and client-provided server fields are ignored. PUT requires every required field and removes an omitted inStock. PATCH validates only supplied editable fields and preserves the others; an empty object is accepted, matching Assignment 1. Both updates preserve ID and createdAt. Validation runs before the controller, so an invalid PUT/PATCH returns 400 even if the ID is missing.

One-record responses use `{ "data": { ... } }`. Lists use `{ "count": 2, "data": [ ... ] }`. All errors use an error object:

```json
{
  "error": {
    "status": 400,
    "message": "Validation failed",
    "details": ["name is required", "category is required", "price is required"]
  }
}
```

Malformed JSON returns 400 with `Invalid JSON in request body`. Unexpected errors return 500 with `Internal server error` and requestId; stacks are logged only on the server. Every response includes X-Request-Id. Express's default JSON body size limit is 100 KB; oversized bodies return JSON 413.

## Architecture

Each request receives a UUID, the logger attaches a response-finish listener, and express.json() parses the JSON body. The router maps the method and path to reusable validation middleware and a controller; validation delegates resource rules to the model and saves accepted fields in res.locals.validatedBody. The async controller reads request parameters, calls the model, chooses status and headers, and sends JSON. The model uses fs/promises to read, filter and change products without Express request or response objects. Unknown routes reach the 404 middleware, while thrown errors and rejected async operations reach the final four-argument error handler.

```text
src/
  app.js
  server.js
  routes/          # Method/path mapping
  controllers/     # HTTP input and JSON output
  models/          # Product rules and file persistence
  middleware/      # Request IDs, logging, validation, 405, 404, errors
  utils/HttpError.js
data/products.json # Five sample products from Assignment 1
postman/assignment2.postman_collection.json
test/api.test.js
docs/DEFENSE.md
```

Middleware order is request ID, logger, JSON parser, routes, not-found, then error handler. The logger prints `[ISO timestamp] first8id METHOD URL STATUS - Nms`. Express 5 forwards rejected promises from async handlers automatically ([official documentation](https://expressjs.com/en/guide/error-handling/)).

Writes are queued within one Node process to prevent lost updates, written to a temporary file, then renamed over the data file. Failures reach the caller and leave the queue usable. Missing data files initialize to an empty array. Corrupt data is preserved and causes a generic 500. This design supports one server process, not multiple workers sharing a file. DATA_FILE overrides the default path for isolated tests.

## What Express replaced from Assignment 1

1. http.createServer() and the handwritten dispatcher became express() and app.listen().
2. Manual method/path comparisons and regex matching became express.Router() and router.route().
3. Manual URL parsing became req.params and req.query.
4. Request stream collection and JSON.parse() became express.json() and req.body.
5. writeHead(), serialization and response termination became res.status(), res.set(), res.json() and res.end().
6. The server's request try/catch became Express 5 async propagation and centralized error middleware.

Logging, request IDs, validation, file access, 404 behavior and error formatting remain application code.

## Testing

```bash
npm test
```

The 12 integration tests use Node's built-in test runner, an ephemeral port and a temporary data file. They cover CRUD, filtering, validation, malformed JSON, 404/405, request IDs, logging, concurrent writes, async failures and persistence across a new server process. Tests leave the five sample records unchanged.

For Postman, start the server and import `postman/assignment2.postman_collection.json` (Collection v2.1). Run the collection in order; baseUrl defaults to http://localhost:3000. Create saves productId for GET one, PUT, PATCH and DELETE. The temporary product is deleted during a successful run. Requests check status, response content, request ID, and applicable Location/Allow headers. Error cases cover malformed JSON, validation, missing record, unsupported method and unknown path, plus validation-before-404 and 405 on other known paths.

## Submission and defense

Repository: https://github.com/bayga-mk/WT2-assignment2

Separate local commits cover setup, model/persistence, middleware, routing/controllers, tests, and documentation/Postman. They use real timestamps from this implementation session; no earlier work period is claimed. Push the commits before submitting the repository link and ensure the instructor has access.

Submit `A2_SE-2531_Zhumabay.zip` and the repository link in Moodle. The ZIP is generated with git archive from the final commit and excludes node_modules and .git. After further edits, commit and regenerate the ZIP. Prepare for the in-person defense with [the defense guide](docs/DEFENSE.md).

## AI usage statement

OpenAI Codex was used to read the assignment, adapt Assignment 1 into Express 5 MVC layers, implement middleware, generate Postman requests and integration tests, run checks, and draft documentation and the defense guide. Assignment 1 sample data and student details were reused. The student should review and understand this implementation before the individual oral defense.
