module.exports = function logger(req, res, next) {
  const timestamp = new Date().toISOString();
  const started = process.hrtime.bigint();
  res.on('finish', () => {
    const duration = Number(process.hrtime.bigint() - started) / 1e6;
    console.log(`[${timestamp}] ${req.id.slice(0, 8)} ${req.method} ${req.originalUrl} ${res.statusCode} - ${Math.round(duration)}ms`);
  });
  next();
};
