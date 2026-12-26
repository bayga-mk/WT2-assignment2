// The middleware is reusable; resource-specific rules belong to the model.
module.exports = function validate(validator, partial = false) {
  return function validateBody(req, res, next) {
    res.locals.validatedBody = validator(req.body, partial);
    next();
  };
};
