const express = require('express');
const requestId = require('./middleware/requestId');
const logger = require('./middleware/logger');
const infoRoutes = require('./routes/info.routes');
const productRoutes = require('./routes/products.routes');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.disable('x-powered-by');

app.use(requestId);
app.use(logger);
app.use(express.json());
app.use('/', infoRoutes);
app.use('/api/products', productRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
