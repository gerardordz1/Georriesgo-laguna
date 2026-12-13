const MUNICIPIOS = ['Torreon', 'Gomez Palacio', 'Lerdo', 'Matamoros',
    'San Pedro', 'Francisco I. Madero', 'Viesca', 'San Juan de Sabinas',
    'Piedras Negras', 'Mapimi', 'Tlahualilo'];

export function validarNegocio(req, res, next) {
    const { nombre, municipio } = req.body;
    if (!nombre || !municipio) {
        return res.status(400).json({ error: 'nombre y municipio son obligatorios' });
    }
    if (!MUNICIPIOS.includes(municipio)) {
        return res.status(400).json({ 
            error: `municipio invalido. Utiliza: ${MUNICIPIOS.join(', ')}`
        });
    }
    next();
}