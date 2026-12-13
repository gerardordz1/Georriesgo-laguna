export function errorHandler(err, _req, res, _next) {
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ error: 'JSON malformado' });
    }
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ error: 'El cuerpo de la petición es demasiado grande' });
    }
    if (err.name === 'ValidationError') {
        const detalles = Object.values(err.errors || {}).map((e) => ({ campo: e.path, mensaje: e.message }));
        return res.status(400).json({ error: 'Datos inválidos', detalles });
    }
    if (err.name === 'CastError') {
        return res.status(404).json({ error: 'Recurso no encontrado' });
    }
    if (err.code === 11000) {
        return res.status(409).json({ error: 'Ya existe un registro con esos datos' });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor' });
}
