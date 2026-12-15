import { useCallback, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { Circle, CircleMarker, MapContainer } from 'react-leaflet';
import { api, urlFoto } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import Cargando from '../components/Cargando.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import CapaBase from '../components/CapaBase.jsx';
import { ChipAprobacion, ChipSeveridad } from '../components/Chips.jsx';
import AccionesModeracion from '../components/AccionesModeracion.jsx';
import { RADIO_SEVERIDAD, etiquetaTipo, formatearFecha } from '../utils/etiquetas.js';
import { BORDE_SEV, COLOR_SEV } from '../theme/colores.js';

const ORIGEN = { automatica: 'Automática (Open-Meteo)', usuario: 'Reporte ciudadano', admin: 'Administrador' };

export default function Detalle() {
  const { id } = useParams();
  const { state } = useLocation();
  const navegar = useNavigate();
  const { esAdmin } = useAuth();
  const { data, error, cargando, recargar } = useApi(useCallback(() => api.alerta(id), [id]));
  const [accionando, setAccionando] = useState(false);
  const [errorAccion, setErrorAccion] = useState('');
  const [confirmar, setConfirmar] = useState(false);
  const [ampliada, setAmpliada] = useState(null);

  if (cargando) return <Cargando filas={4} />;
  if (error) {
    return error.status === 404
      ? <div className="tarjeta estado"><h1>Alerta no encontrada</h1><p>No existe o no está disponible.</p><Link className="btn primario" to="/mapa">Ir al mapa</Link></div>
      : <ErrorApi error={error} onReintentar={recargar} />;
  }

  const a = data.data;
  const [lng, lat] = a.ubicacion.coordinates;
  const color = COLOR_SEV[a.severidad];

  const ejecutar = async (fn) => {
    setAccionando(true);
    setErrorAccion('');
    try { await fn(); } catch (err) { setErrorAccion(err.message); setAccionando(false); }
  };
  const resolver = () => ejecutar(async () => { await api.resolverAlerta(a._id); setAccionando(false); recargar(); });
  const eliminar = () => ejecutar(async () => { await api.eliminarAlerta(a._id); navegar('/mapa', { replace: true }); });

  return (
    <article>
      <div className="fila" style={{ marginBottom: '0.75rem' }}>
        <button className="btn" onClick={() => navegar(-1)}>Atrás</button>
      </div>

      {state?.aviso && <div className="aviso ok" role="status">{state.aviso}</div>}

      <div className="tarjeta">
        <div className="fila" style={{ marginBottom: '0.5rem' }}>
          <ChipSeveridad valor={a.severidad} />
          <span className="chip">{etiquetaTipo(a.tipo)}</span>
          <span className={`chip ${a.estatus === 'activa' ? 'activa' : 'resuelta'}`}>{a.estatus === 'activa' ? 'Activa' : 'Resuelta'}</span>
          {a.aprobacion !== 'aprobada' && <ChipAprobacion valor={a.aprobacion} />}
          {a.simulada && <span className="chip pendiente">Simulación</span>}
        </div>
        <h1>{a.titulo}</h1>
        <p className="suave">{[a.colonia, a.municipio, a.estado].filter(Boolean).join(', ')}</p>
        {a.aprobacion === 'rechazada' && a.motivoRechazo && <div className="aviso error">Motivo del rechazo: {a.motivoRechazo}</div>}
        {a.aprobacion === 'pendiente' && <div className="aviso">Esta alerta está pendiente de revisión y solo la ves tú o un administrador.</div>}
        {a.descripcion && <p>{a.descripcion}</p>}
        <dl className="datos">
          <div><dt>Inicio</dt><dd>{formatearFecha(a.fechaInicio)}</dd></div>
          <div><dt>Fin</dt><dd>{a.fechaFin ? formatearFecha(a.fechaFin) : '—'}</dd></div>
          <div><dt>Origen</dt><dd>{ORIGEN[a.origen] ?? a.origen}</dd></div>
          <div><dt>Coordenadas</dt><dd>{lat.toFixed(4)}, {lng.toFixed(4)}</dd></div>
        </dl>
        {a.tipo === 'granizo' && a.origen === 'automatica' && <p className="suave" style={{ fontSize: '0.85rem' }}>El granizo es una estimación a partir de tormenta y energía convectiva (CAPE), no una detección.</p>}
        {a.simulada && <p className="suave" style={{ fontSize: '0.85rem' }}>Alerta simulada para demostración; no corresponde a una condición real.</p>}
      </div>

      {a.fotos?.length > 0 && (
        <div className="tarjeta">
          <h2>Fotos</h2>
          <div className="miniaturas grandes">
            {a.fotos.map((f) => (
              <figure key={f}><button type="button" className="sin-estilo" onClick={() => setAmpliada(f)}><img src={urlFoto(f)} alt="Foto de la alerta" loading="lazy" /></button></figure>
            ))}
          </div>
        </div>
      )}
      {ampliada && (
        <div className="visor" onClick={() => setAmpliada(null)} role="dialog" aria-label="Foto ampliada">
          <img src={urlFoto(ampliada)} alt="Foto de la alerta ampliada" />
        </div>
      )}

      <div className="tarjeta">
        <h2>Ubicación reportada</h2>
        <MapContainer center={[lat, lng]} zoom={13} className="mapa-form" scrollWheelZoom={false}>
          <CapaBase />
          <Circle center={[lat, lng]} radius={RADIO_SEVERIDAD[a.severidad]} pathOptions={{ color, weight: 1, fillColor: color, fillOpacity: 0.18 }} />
          <CircleMarker center={[lat, lng]} radius={9} pathOptions={{ color: BORDE_SEV[a.severidad], weight: 2, fillColor: color, fillOpacity: 1 }} />
        </MapContainer>
      </div>

      {esAdmin && a.aprobacion === 'pendiente' && (
        <div className="tarjeta">
          <h2>Acciones de moderación</h2>
          <AccionesModeracion alerta={a} onHecho={recargar} />
        </div>
      )}

      {esAdmin && (
        <div className="tarjeta">
          <h2>Acciones de administrador</h2>
          {errorAccion && <div className="aviso error" role="alert">{errorAccion}</div>}
          <div className="grid dos">
            <Link className="btn" to={`/alertas/${a._id}/editar`}>Editar</Link>
            {a.estatus === 'activa' && <button className="btn" disabled={accionando} onClick={resolver}>Marcar como resuelta</button>}
            <button className="btn peligro" disabled={accionando} onClick={() => setConfirmar(true)}>Eliminar</button>
          </div>
          {confirmar && (
            <div className="aviso error" role="alertdialog" style={{ marginTop: '0.75rem' }}>
              <p>¿Eliminar esta alerta de forma permanente? Esta acción no se puede deshacer.</p>
              <div className="fila">
                <button className="btn peligro" disabled={accionando} onClick={eliminar}>Sí, eliminar</button>
                <button className="btn" onClick={() => setConfirmar(false)}>Cancelar</button>
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
}
