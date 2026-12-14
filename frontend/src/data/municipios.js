import crudo from '../../../data/geo/municipios.geojson?raw';

// Fuente única: data/geo/municipios.geojson en la raíz del repo (el backend lee el mismo archivo)
const municipiosGeo = JSON.parse(crudo);
export default municipiosGeo;
