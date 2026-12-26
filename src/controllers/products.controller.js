const products = require('../models/products.model');

async function list(req, res) {
  const data = await products.findAll(req.query.category);
  res.status(200).json({ count: data.length, data });
}

async function get(req, res) {
  const data = await products.findById(req.params.id);
  res.status(200).json({ data });
}

async function create(req, res) {
  const data = await products.create(res.locals.validatedBody);
  res.status(201).set('Location', `/api/products/${data.id}`).json({ data });
}

async function replace(req, res) {
  const data = await products.update(req.params.id, res.locals.validatedBody);
  res.status(200).json({ data });
}

async function patch(req, res) {
  const data = await products.update(req.params.id, res.locals.validatedBody, true);
  res.status(200).json({ data });
}

async function remove(req, res) {
  await products.remove(req.params.id);
  res.status(204).end();
}

module.exports = { list, get, create, replace, patch, remove };
