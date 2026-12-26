const app = require('./app');

const port = Number(process.env.PORT || 3000);
const server = app.listen(port, () => {
  console.log(`Products API listening on http://localhost:${server.address().port}`);
});

server.on('error', (error) => {
  console.error('Failed to start server:', error.message);
  process.exitCode = 1;
});
