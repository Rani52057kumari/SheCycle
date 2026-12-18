export function notFoundHandler(_req, res) {
  res.status(404).json({ success: false, message: 'Route not found' });
}

export function errorHandler(error, _req, res, _next) {
  if (error.code === 11000) return res.status(409).json({ success: false, message: 'This item already exists.' });
  if (error.name === 'CastError') return res.status(404).json({ success: false, message: 'Requested item was not found.' });
  if (error.name === 'ValidationError') return res.status(400).json({ success: false, message: 'Some submitted information is invalid.' });
  if (['MongoServerSelectionError', 'MongooseServerSelectionError', 'MongoNetworkError', 'MongoTimeoutError'].includes(error.name)) {
    console.warn(`Database connection unavailable (${error.cause?.code || error.name}).`);
    return res.status(503).json({ success: false, message: 'The database is temporarily unreachable. Check your connection and try again.' });
  }
  const status = error.status || 500;
  if (status >= 500 && !error.expose) console.error(error);
  res.status(status).json({ success: false, message: error.expose ? error.message : status >= 500 ? 'An unexpected error occurred.' : error.message });
}
