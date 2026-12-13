export function logger(req, _res, next) {
    const stamp = new Date().toISOString();
    console.log(`${stamp} ${req.method} ${req.url}`);
    next();
}