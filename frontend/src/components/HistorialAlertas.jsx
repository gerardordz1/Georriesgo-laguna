import { useCallback, useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Link } from 'react-router-dom';
import { api, urlFoto } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from './Cargando.jsx';
import ErrorApi from './ErrorApi.jsx';
import { ChipSeveridad } from './Chips.jsx';
import { etiquetaTipo, formatearFecha } from '../utils/etiquetas.js';
import { etiquetaDia, inicioSemana, siguienteSemana } from '../utils/fechas.js';

const COLORES = ['#1E5647', '#F97316', '#0EA5E9', '#FACC15', '#8A9991'];
const FILAS_TABLA = 100;
const MAX_PAGINAS = 10;

// Pide todas las páginas (límite 200 del backend) hasta cubrir el total
async function traerTodas(params) {
  let todas = [];
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const r = await api.alertas({ ...params, limit: 200, page });
    todas = todas.concat(r.data);
    if (todas.length >= r.total) return { items: todas, total: r.total, truncado: false };
  }
  return { items: todas, total: todas.length, truncado: true };
}

function agrupar(items, desde, hasta) {
  const porTipo = {};
  for (const a of items) porTipo[a.tipo] = (porTipo[a.tipo] ?? 0) + 1;
  const principales = Object.entries(porTipo).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([t]) => t);

  const semanas = new Map();
  for (let s = inicioSemana(new Date(`${desde}T00:00:00`)); s <= hasta; s = siguienteSemana(s)) semanas.set(s, { semana: s });
  for (const a of items) {
    const fila = semanas.get(inicioSemana(a.fechaInicio));
    if (!fila) continue;
    const clave = principales.includes(a.tipo) ? a.tipo : 'otros';
    fila[clave] = (fila[clave] ?? 0) + 1;
  }
  const claves = [...principales, ...(items.some((a) => !principales.includes(a.tipo)) ? ['otros'] : [])];
  return { filas: [...semanas.values()], claves, porTipo };
}

export default function HistorialAlertas({ municipio, desde, hasta }) {
  // Las simuladas se excluyen: son de demostración y distorsionan el historial
  const { data, error, cargando, recargar } = useApi(useCallback(() => traerTodas({
    municipio, simulada: 'false',
    desde: new Date(`${desde}T00:00:00`).toISOString(),
    hasta: new Date(`${hasta}T23:59:59`).toISOString()
  }), [municipio, desde, hasta]));

  const resumen = useMemo(() => (data ? agrupar(data.items, desde, hasta) : null), [data, desde, hasta]);
  if (cargando) return <Cargando filas={3} />;
  if (error) return <ErrorApi error={error} onReintentar={recargar} />;
  if (data.items.length === 0) return <div className="tarjeta estado">No hubo alertas publicadas en este periodo{municipio ? ` en ${municipio}` : ''}.</div>;

  const { filas, claves, porTipo } = resumen;
  const [tipoTop, nTop] = Object.entries(porTipo).sort((a, b) => b[1] - a[1])[0];
  const criticas = data.items.filter((a) => a.severidad === 'critica').length;
  const nombre = (k) => (k === 'otros' ? 'Otros' : etiquetaTipo(k));

  return (
    <div>
      <div className="grid cuatro" style={{ marginBottom: '1rem' }}>
        <div className="dato-resumen"><div className="suave">Alertas en el periodo</div><strong>{data.total}</strong></div>
        <div className="dato-resumen"><div className="suave">Tipo más frecuente</div><strong>{etiquetaTipo(tipoTop)} ({nTop})</strong></div>
        <div className="dato-resumen"><div className="suave">Críticas</div><strong>{criticas}</strong></div>
      </div>

      <div className="tarjeta">
        <h2>Alertas por semana y tipo</h2>
        <div className="grafica">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={filas} margin={{ top: 5, right: 10, left: -15, bottom: 0 }}>
              <CartesianGrid strokeDasharray="2 3" stroke="#C5D1CA" />
              <XAxis dataKey="semana" tickFormatter={etiquetaDia} minTickGap={28} fontSize={12} />
              <YAxis allowDecimals={false} fontSize={12} />
              <Tooltip labelFormatter={(s) => `Semana del ${etiquetaDia(s)}`} />
              <Legend />
              {claves.map((k, i) => <Bar key={k} dataKey={k} name={nombre(k)} stackId="a" fill={COLORES[i % COLORES.length]} />)}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      {data.truncado && <div className="aviso">Se muestran solo las {data.items.length} alertas más recientes del periodo. Acorta el rango para verlas todas.</div>}

      <div className="tabla-scroll">
        <table className="tabla">
          <thead>
            <tr><th>Foto</th><th>Alerta</th><th>Municipio</th><th>Tipo</th><th>Severidad</th><th>Estatus</th><th>Inicio</th></tr>
          </thead>
          <tbody>
            {data.items.slice(0, FILAS_TABLA).map((a) => (
              <tr key={a._id}>
                <td className="miniatura-celda">
                  {a.fotos?.[0]
                    ? <img className="thumb" src={urlFoto(a.fotos[0])} alt="Evidencia" loading="lazy" />
                    : <span className="thumb vacia" aria-label="Sin foto">—</span>}
                </td>
                <td><Link to={`/alertas/${a._id}`}><strong>{a.titulo}</strong></Link></td>
                <td>{a.municipio}</td>
                <td>{etiquetaTipo(a.tipo)}</td>
                <td><ChipSeveridad valor={a.severidad} /></td>
                <td><span className={`chip ${a.estatus === 'activa' ? 'activa' : 'resuelta'}`}>{a.estatus === 'activa' ? 'Activa' : 'Resuelta'}</span></td>
                <td style={{ whiteSpace: 'nowrap' }}>{formatearFecha(a.fechaInicio)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.items.length > FILAS_TABLA && <p className="suave" style={{ fontSize: '0.8rem', marginTop: 8 }}>Tabla: primeras {FILAS_TABLA} de {data.items.length} alertas del periodo.</p>}
      <p className="suave" style={{ fontSize: '0.8rem' }}>Cuenta alertas publicadas (aprobadas, reales y de reportes ciudadanos) por semana de inicio, de lunes a domingo. Se excluyen las simulaciones.</p>
    </div>
  );
}
