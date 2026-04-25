const { z } = require('zod');

const validate = (schema) => (req, res, next) => {
  try {
    const parsed = schema.parse({
      body: req.body,
      query: req.query,
      params: req.params,
    });
    req.body = parsed.body ?? req.body;
    req.query = parsed.query ?? req.query;
    req.params = parsed.params ?? req.params;
    next();
  } catch (err) {
    if (err instanceof z.ZodError) {
      return res.status(422).json({
        message: 'Validation failed',
        errors: err.errors.map((e) => ({
          field: e.path.slice(1).join('.'),
          message: e.message,
        })),
      });
    }
    next(err);
  }
};

module.exports = validate;
