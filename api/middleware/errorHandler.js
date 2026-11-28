const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  const statusCode = err.status || 500

  if (statusCode >= 500) {
    console.error({
      event: 'request_failed',
      method: req.method,
      path: req.originalUrl,
      status: statusCode,
      message: err.message,
      stack: err.stack,
    })
  }
  const message = statusCode === 500 ? 'Palvelimen virhe' : err.type === 'entity.parse.failed' ? 'Virheellinen pyynnön sisältö' : err.message

  res.status(statusCode).json({
    error: {
      message,
      status: statusCode,
    },
  })
}

export default errorHandler