const HttpError = require('../utils/HttpError');

module.exports = function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { status: 400, message: 'Invalid JSON in request body' } });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ error: { status: 413, message: 'Request body too large' } });
  }
  if (err instanceof HttpError && err.status >= 400 && err.status < 500) {
    const error = { status: err.status, message: err.message };
    if (err.details !== undefined) error.details = err.details;
    return res.status(err.status).json({ error });
  }

  console.error(`[${req.id}]`, err.stack || err);
  res.status(500).json({
    error: { status: 500, message: 'Internal server error', requestId: req.id },
  });
};
