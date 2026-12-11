const { z } = require('zod');

class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Wrap async route handlers so thrown errors reach the error middleware.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Validate req.body / req.query with a zod schema.
const parse = (schema, data) => {
  const r = schema.safeParse(data);
  if (!r.success) throw new HttpError(400, 'Invalid request', r.error.flatten().fieldErrors);
  return r.data;
};

// Client sends its local calendar date so "today" matches the user's timezone.
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const localDate = (v) => (v && dateSchema.safeParse(v).success ? v : new Date().toISOString().slice(0, 10));

const num = (v) => (v == null ? null : Number(v));

module.exports = { HttpError, ah, parse, localDate, dateSchema, num };
