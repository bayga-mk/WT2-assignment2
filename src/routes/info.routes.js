const router = require('express').Router();
const { info } = require('../controllers/info.controller');
const methodNotAllowed = require('../middleware/methodNotAllowed');

router.route('/')
  .head(methodNotAllowed(['GET']))
  .get(info)
  .all(methodNotAllowed(['GET']));

module.exports = router;
