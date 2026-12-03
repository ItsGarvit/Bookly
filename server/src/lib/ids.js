// A real MongoDB ObjectId is exactly 24 hex characters.
export const OBJECT_ID_RE = /^[a-f\d]{24}$/i;
export const isObjectId = (s) => typeof s === 'string' && OBJECT_ID_RE.test(s);
