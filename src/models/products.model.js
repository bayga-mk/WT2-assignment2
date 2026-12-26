const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const HttpError = require('../utils/HttpError');

const dataFile = path.resolve(process.env.DATA_FILE || path.join(__dirname, '../../data/products.json'));
let pendingWrite = Promise.resolve();

const rules = {
  name: {
    required: true,
    valid: (value) => typeof value === 'string' && value.trim().length > 0,
    message: 'name must be a non-empty string',
  },
  category: {
    required: true,
    valid: (value) => typeof value === 'string' && value.trim().length > 0,
    message: 'category must be a non-empty string',
  },
  price: {
    required: true,
    valid: (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0,
    message: 'price must be a number greater than or equal to 0',
  },
  inStock: {
    required: false,
    valid: (value) => typeof value === 'boolean',
    message: 'inStock must be a boolean',
  },
};

function validate(body, partial = false) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw new HttpError(400, 'Validation failed', ['Request body must be a JSON object']);
  }
  const errors = [];
  const fields = {};
  for (const [field, rule] of Object.entries(rules)) {
    if (!Object.hasOwn(body, field)) {
      if (!partial && rule.required) errors.push(`${field} is required`);
    } else if (!rule.valid(body[field])) {
      errors.push(rule.message);
    } else {
      fields[field] = body[field];
    }
  }
  if (errors.length) throw new HttpError(400, 'Validation failed', errors);
  return fields;
}

async function readAll() {
  let content;
  try {
    content = await fs.readFile(dataFile, 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(path.dirname(dataFile), { recursive: true });
    try {
      await fs.writeFile(dataFile, '[]\n', { encoding: 'utf8', flag: 'wx' });
      return [];
    } catch (createError) {
      if (createError.code !== 'EEXIST') throw createError;
      content = await fs.readFile(dataFile, 'utf8');
    }
  }
  const records = JSON.parse(content);
  if (!Array.isArray(records)) throw new Error('Products data must be an array');
  return records;
}

async function writeAll(records) {
  await fs.mkdir(path.dirname(dataFile), { recursive: true });
  const temporaryFile = `${dataFile}.${randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporaryFile, JSON.stringify(records, null, 2) + '\n', 'utf8');
    await fs.rename(temporaryFile, dataFile);
  } finally {
    await fs.rm(temporaryFile, { force: true });
  }
}

function withWriteLock(operation) {
  const result = pendingWrite.then(operation);
  // Keep the queue usable after failure; return the original rejection to Express.
  pendingWrite = result.catch(() => {});
  return result;
}

function findIndex(records, id) {
  const index = records.findIndex((product) => product.id === id);
  if (index === -1) throw new HttpError(404, 'Product not found');
  return index;
}

async function findAll(category) {
  const records = await readAll();
  if (category === undefined) return records;
  if (typeof category !== 'string') throw new HttpError(400, 'category must be a single string');
  return records.filter((product) => product.category.toLowerCase() === category.toLowerCase());
}

async function findById(id) {
  const records = await readAll();
  return records[findIndex(records, id)];
}

async function create(fields) {
  return withWriteLock(async () => {
    const records = await readAll();
    const timestamp = new Date().toISOString();
    const product = { id: randomUUID(), ...fields, createdAt: timestamp, updatedAt: timestamp };
    records.push(product);
    await writeAll(records);
    return product;
  });
}

async function update(id, fields, partial = false) {
  return withWriteLock(async () => {
    const records = await readAll();
    const index = findIndex(records, id);
    const existing = records[index];
    const product = {
      ...(partial ? existing : {}),
      ...fields,
      id: existing.id,
      createdAt: existing.createdAt,
      updatedAt: new Date().toISOString(),
    };
    records[index] = product;
    await writeAll(records);
    return product;
  });
}

async function remove(id) {
  return withWriteLock(async () => {
    const records = await readAll();
    records.splice(findIndex(records, id), 1);
    await writeAll(records);
  });
}

module.exports = { validate, findAll, findById, create, update, remove };
