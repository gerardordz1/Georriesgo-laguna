import Negocio from '../models/Negocio.js';


/*function validacion(body) {
    const { nombre, municipio} = body;
    if (!nombre || !municipio) {
        return 'nombre y municipio son obligatorios';
    }
    if (!MUNICIPIOS.includes(municipio)) {
        return `municipio invalido. Utiliza: ${MUNICIPIOS.join(', ')}`;
    }
    return null;
}*/


export async function listar(req, res, next) {
    try {
        const filtro = {};
        if(req.query.municipio){
            filtro.municipio = req.query.municipio;
        }

        if(req.query.giro){
            filtro.giro = new RegExp(req.query.giro,'i');
        }

        if(req.query.activo == 'true') filtro.activo = true;
        if(req.query.activo == 'false') filtro.activo = false;

        const data = await Negocio.find(filtro).sort({createdAt: -1});
        res.json({data});
    }catch (err) {
        next(err);
    }
        
}

export async function obtenerPorId(req, res, next) {

    try {
        const item = await Negocio.findById(req.params.id);
        if(! item){
            return res.status(404).json({ error: 'Negocio no encontrado' });
        }
        res.json({data: item});
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).json({error: 'Negocio no encontrado'});
        }
        next(err);
    }
}



export async function crear(req, res, next) 
{
    try{
        const item = await Negocio.create(req.body);
        res.status(201).json({data: item});
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({error: err.message});
        }
        next(err);
    }

}

export async function actualizar(req, res, next) {

    try{
        const item = await Negocio.findByIdAndUpdate(req.params.id, req.body, {new: true, 
            runValidators: true});
        if(!item){
            return res.status(404).json({ error: 'Negocio no encontrado' });
        }
        res.json({data: item});
    } catch (err) {
        if (err.name === 'ValidationError') {
            return res.status(400).json({error: err.message});
        }
        if (err.name === 'CastError') {
            return res.status(404).json({error: 'Negocio no encontrado'});
        }
        next(err);
    }
}



export async function eliminar(req, res, next) 
{
    try {
        const item = await Negocio.findByIdAndDelete(req.params.id);
        if(!item){
            return res.status(404).json({ error: 'Negocio no encontrado' });
        }
        res.json({ok: true, mensaje: 'Negocio eliminado'});
    } catch (err) {
        if (err.name === 'CastError') {
            return res.status(404).json({error: 'Negocio no encontrado'});
        }
        next(err);
    }
}
