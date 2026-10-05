export async function resolve(specifier, context, next) {
  try { return await next(specifier, context); } catch (err) {
    if (specifier.startsWith('.') || specifier.startsWith('/')) {
      for (const suffix of ['.ts', '/index.ts']) { try { return await next(specifier + suffix, context); } catch { /* try next */ } }
    }
    throw err;
  }
}
