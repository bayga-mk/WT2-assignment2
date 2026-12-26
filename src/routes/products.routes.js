const router = require('express').Router();
const controller = require('../controllers/products.controller');
const products = require('../models/products.model');
const validate = require('../middleware/validate');
const methodNotAllowed = require('../middleware/methodNotAllowed');

router.route('/')
  .head(methodNotAllowed(['GET', 'POST']))
  .get(controller.list)
  .post(validate(products.validate), controller.create)
  .all(methodNotAllowed(['GET', 'POST']));

router.route('/:id')
  .head(methodNotAllowed(['GET', 'PUT', 'PATCH', 'DELETE']))
  .get(controller.get)
  .put(validate(products.validate), controller.replace)
  .patch(validate(products.validate, true), controller.patch)
  .delete(controller.remove)
  .all(methodNotAllowed(['GET', 'PUT', 'PATCH', 'DELETE']));

module.exports = router;
