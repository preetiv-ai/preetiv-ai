// Short ways to write the JSON schemas that agents answer with.
export const text = { type: 'string' };
export const oneOf = (...values) => ({ type: 'string', enum: values });
export const list = (items, maxItems) => ({ type: 'array', items, ...(maxItems && { maxItems }) });
export const object = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
