export function validateId(_req, res, next, value) {
  if (!/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647) {
    return res.status(400).json({ message: 'ID tidak valid' });
  }
  next();
}
