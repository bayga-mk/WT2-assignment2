const HttpError = require('../utils/HttpError');

module.exports = function notFound(req, res, next) {
  next(new HttpError(404, 'Route not found'));
};
