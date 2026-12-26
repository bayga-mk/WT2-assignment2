const HttpError = require('../utils/HttpError');

module.exports = function methodNotAllowed(methods) {
  return function rejectMethod(req, res, next) {
    res.set('Allow', methods.join(', '));
    next(new HttpError(405, 'Method not allowed'));
  };
};
