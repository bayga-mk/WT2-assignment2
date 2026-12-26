# Defense preparation

## Demonstrate the API

Run npm install, npm start, and the Postman collection. Show info, list, category filter and complete CRUD. Show invalid JSON, validation, missing product, unknown path and a 405 with Allow. Match X-Request-Id to the first eight characters in the terminal log.

## Trace POST /api/products

1. server.js imports the app and listens; app.js alone opens no port.
2. requestId generates req.id and sets X-Request-Id.
3. logger records start time and attaches a finish listener.
4. express.json() parses the body. Invalid JSON goes to errorHandler.
5. The mounted products router matches its / route and POST method.
6. validate(products.validate) calls model rules. It throws a 400 listing all problems or saves accepted fields in res.locals.validatedBody and calls next().
7. The controller awaits products.create(), without using fs.
8. The model queues the read-modify-write, creates the UUID/timestamps, writes a temporary file and renames it. It has no req/res arguments.
9. The controller sends 201, Location and `{ data: product }`; the finish listener logs the final status and time.

## Questions to practice

- **MVC in a JSON API?** Model: data/rules. Controller: HTTP input/output. View: JSON. Routes connect methods/paths to handlers.
- **Why separate app and server?** Tests import the app and select an available port; server.js handles startup and PORT.
- **What is next()?** Continue through matching middleware; next(error) skips normal handlers for error handling. Neither responding nor calling next leaves a request hanging.
- **Why middleware order?** ID before logging/errors, parsing before validation, 404 after routes, four-argument error handler last.
- **params/query/body?** For PATCH /api/products/abc?category=home, params.id is abc, query.category is home, body is parsed JSON. The list controller uses the category filter.
- **Why four arguments for errors?** Express recognizes (err, req, res, next) as error middleware.
- **Async failure handling?** Await model operations and return the promise; Express 5 forwards rejection. Detached async work needs explicit error forwarding.
- **Status codes?** 201 creation, 204 deletion without a body, 400 invalid input, 404 absent product/path, 405 known path with wrong method plus Allow, 500 unexpected failure.
- **PUT versus PATCH?** PUT requires name/category/price and removes omitted optional fields; PATCH changes only supplied fields. Both preserve ID and createdAt.
- **Invalid update to missing ID?** Validation middleware runs first, so 400 wins. A valid update to a missing ID gives 404.
- **Why finish-event logging?** It captures the final response status, including errors, and elapsed time.
- **What protects simultaneous writes?** An in-process queue serializes read-modify-write; temporary-file rename avoids partial JSON. Multiple server processes require different coordination.
- **How are error details protected?** Unexpected errors log stacks on the server and return a generic message plus requestId. The corrupt-data test exercises this without a debug endpoint.

## Practice a live change

As an exercise, add an optional boolean featured field by adding a model validation rule. Test create, replace and patch in Postman; routes, middleware and controllers should need no change. Revert the practice field to retain the original variant. For another list filter, place filtering rules in the model and pass the query value from the controller, keeping route files free of logic.

Practice explaining this without notes. The oral demonstration and live modification are performed by the student.
