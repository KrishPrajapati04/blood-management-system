export const notFound = (req, res) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
};

export const errorHandler = (err, req, res, next) => {
  console.error(err);

  const status = err.statusCode || err.status || 500;
  const safeMessage = err instanceof SyntaxError && status === 400
    ? "Invalid request body"
    : status < 500
      ? err.message
      : "Internal server error";

  res.status(status).json({
    success: false,
    message:
      process.env.NODE_ENV === "production"
        ? safeMessage
        : err.message,
  });
};
