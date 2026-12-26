async function info(req, res) {
  res.status(200).json({
    data: {
      fullName: 'Baygali Zhumabay',
      group: 'SE-2531',
      variant: 4,
      resource: 'products',
      endpoints: [
        'GET /',
        'GET /api/products',
        'GET /api/products?category=<value>',
        'GET /api/products/:id',
        'POST /api/products',
        'PUT /api/products/:id',
        'PATCH /api/products/:id',
        'DELETE /api/products/:id',
      ],
    },
  });
}

module.exports = { info };
