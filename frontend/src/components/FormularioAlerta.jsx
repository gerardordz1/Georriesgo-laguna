import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, urlFoto } from '../services/api.js';
import PinMapa from './PinMapa.jsx';
import municipiosGeo from '../data/municipios.js';
import { municipioEnPunto, puntoEnMunicipio } from '../utils/geo.js';
import { SEVERIDADES, etiquetaTipo } from '../utils/etiquetas.js';

const MAX_FOTOS = 3;
const MAX_BYTES = 3 * 1024 * 1024;
const TIPOS_IMG = ['image/jpeg', 'image/png', 'image/webp'];

// Avisos del pin según lo que dicta el polígono; el backend valida lo mismo con puntoEnMunicipio
function estadoPin(pin, municipio) {
  if (!pin) return { ok: false, aviso: 'Toca el mapa o arrastra el pin para marcar dónde ocurre.' };
  if (!municipioEnPunto(municipiosGeo, pin[0], pin[1])) {
    return { ok: false, aviso: 'Ese punto queda fuera de los 11 municipios de la Comarca Lagunera. Elige otro lugar.' };
  }
  if (!municipio) return { ok: false, aviso: 'Elige el municipio.' };
  if (puntoEnMunicipio(municipiosGeo, municipio, pin[0], pin[1]) !== true) {
    return { ok: false, aviso: `El pin está fuera de ${municipio}. Muévelo dentro del municipio o cambia el municipio.` };
  }
  return { ok: true, aviso: '' };
}

export default function FormularioAlerta({ catalogos, alerta }) {
  const navegar = useNavigate();
  const edicion = Boolean(alerta);
  const [form, setForm] = useState(() => ({
    titulo: alerta?.titulo ?? '',
    descripcion: alerta?.descripcion ?? '',
    tipo: alerta?.tipo ?? '',
    severidad: alerta?.severidad ?? 'baja',
    municipio: alerta?.municipio ?? '',
    colonia: alerta?.colonia ?? '',
    estatus: alerta?.estatus ?? 'activa'
  }));
  const [pin, setPin] = useState(() => (alerta ? [alerta.ubicacion.coordinates[1], alerta.ubicacion.coordinates[0]] : null));
  const [centro, setCentro] = useState(null);
  const [fotosActuales, setFotosActuales] = useState(alerta?.fotos ?? []);
  const [nuevas, setNuevas] = useState([]);
  const [errores, setErrores] = useState({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const estado = useMemo(() => Object.keys(catalogos.municipios).find((e) => catalogos.municipios[e].includes(form.municipio)) ?? '', [catalogos, form.municipio]);
  const previas = useMemo(() => nuevas.map((f) => URL.createObjectURL(f)), [nuevas]);
  useEffect(() => () => previas.forEach((u) => URL.revokeObjectURL(u)), [previas]);
  const { ok: pinValido, aviso } = estadoPin(pin, form.municipio);

  const poner = (campo) => (ev) => setForm((f) => ({ ...f, [campo]: ev.target.value }));

  const elegirPunto = (lat, lng) => {
    setPin([lat, lng]);
    const m = municipioEnPunto(municipiosGeo, lat, lng);
    if (m) setForm((f) => ({ ...f, municipio: m.nombre }));
  };

  const cambiarMunicipio = (ev) => {
    const nombre = ev.target.value;
    setForm((f) => ({ ...f, municipio: nombre }));
    const c = catalogos.centros[nombre];
    if (c) setCentro([c.lat, c.lng]);
  };

  const miUbicacion = () => {
    if (!navigator.geolocation) return setError('Tu navegador no permite geolocalización.');
    navigator.geolocation.getCurrentPosition(
      (p) => { elegirPunto(p.coords.latitude, p.coords.longitude); setCentro([p.coords.latitude, p.coords.longitude]); },
      () => setError('No se pudo obtener tu ubicación. Requiere HTTPS (o localhost) y tu permiso.'),
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const elegirArchivos = (ev) => {
    const lista = [...ev.target.files];
    ev.target.value = '';
    const cupo = MAX_FOTOS - fotosActuales.length - nuevas.length;
    const validas = lista.filter((f) => TIPOS_IMG.includes(f.type) && f.size <= MAX_BYTES);
    if (validas.length < lista.length) setError('Solo se aceptan imágenes JPG, PNG o WebP de máximo 3 MB.');
    else if (lista.length > cupo) setError(`Máximo ${MAX_FOTOS} fotos por alerta.`);
    else setError('');
    setNuevas((n) => [...n, ...validas.slice(0, Math.max(0, cupo))]);
  };

  const quitarActual = async (archivo) => {
    try {
      const r = await api.quitarFoto(alerta._id, archivo);
      setFotosActuales(r.data.fotos);
    } catch (err) {
      setError(err.message);
    }
  };

  const enviar = async (ev) => {
    ev.preventDefault();
    const e = {};
    if (form.titulo.trim().length < 3 || form.titulo.trim().length > 120) e.titulo = 'El título debe tener de 3 a 120 caracteres';
    if (!form.tipo) e.tipo = 'Elige el tipo de desastre';
    if (form.descripcion.length > 1000) e.descripcion = 'Máximo 1000 caracteres';
    setErrores(e);
    setError('');
    if (Object.keys(e).length || !pinValido) return;

    const datos = {
      titulo: form.titulo.trim(),
      descripcion: form.descripcion.trim() || undefined,
      tipo: form.tipo,
      severidad: form.severidad,
      municipio: form.municipio,
      colonia: form.colonia.trim() || undefined,
      ubicacion: { type: 'Point', coordinates: [pin[1], pin[0]] }
    };
    if (edicion) {
      datos.estatus = form.estatus;
      datos.fechaInicio = alerta.fechaInicio;
      if (alerta.fechaFin) datos.fechaFin = alerta.fechaFin;
    }

    setEnviando(true);
    try {
      const r = edicion ? await api.actualizarAlerta(alerta._id, datos) : await api.crearAlerta(datos);
      const id = r.data._id;
      let aviso = edicion ? 'Alerta actualizada.' : (r.data.aprobacion === 'pendiente'
        ? 'Reporte enviado. Quedará visible cuando sea aprobado por moderación.'
        : 'Reporte publicado.');
      if (nuevas.length) {
        try {
          await api.subirFotos(id, nuevas);
        } catch (errFotos) {
          aviso += ` Las fotos no se pudieron subir: ${errFotos.message}`;
        }
      }
      navegar(`/alertas/${id}`, { replace: true, state: { aviso } });
    } catch (err) {
      if (err.detalles?.length) setErrores(Object.fromEntries(err.detalles.map((d) => [d.campo, d.mensaje])));
      setError(err.message);
      setEnviando(false);
    }
  };

  const hayFotos = fotosActuales.length > 0 || previas.length > 0;

  return (
    <form onSubmit={enviar} noValidate className="pagina-form form-alerta">
      <div className="pagina-form-cab">
        <h1>{edicion ? 'Editar alerta' : 'Nuevo reporte'}</h1>
        <div className="fila">
          <button type="button" className="btn" onClick={() => navegar(-1)}>Atrás</button>
          <button type="button" className="btn" onClick={() => navegar('/mapa')}>Cancelar</button>
        </div>
      </div>

      <div className="form-cols">
        <div className="form-col form-izq">
          <div className="grid dos">
            <label className="campo">Municipio
              <select value={form.municipio} onChange={cambiarMunicipio} aria-invalid={Boolean(errores.municipio)}>
                <option value="">Elige un municipio</option>
                {Object.entries(catalogos.municipios).map(([est, lista]) => (
                  <optgroup key={est} label={est}>{lista.map((m) => <option key={m}>{m}</option>)}</optgroup>
                ))}
              </select>
              {errores.municipio && <div className="error-campo">{errores.municipio}</div>}
            </label>
            <label className="campo">Estado
              <input value={estado} readOnly disabled placeholder="Se detecta con el municipio" />
            </label>
          </div>
          <label className="campo">Tipo de desastre
            <select value={form.tipo} onChange={poner('tipo')} aria-invalid={Boolean(errores.tipo)}>
              <option value="">Elige el tipo</option>
              {catalogos.tipos.map((t) => <option key={t} value={t}>{etiquetaTipo(t)}</option>)}
            </select>
            {errores.tipo && <div className="error-campo">{errores.tipo}</div>}
          </label>

          <label className="campo">Título
            <input value={form.titulo} onChange={poner('titulo')} maxLength={120} placeholder="Ej. Calles inundadas en la colonia Centro" aria-invalid={Boolean(errores.titulo)} />
            {errores.titulo && <div className="error-campo">{errores.titulo}</div>}
          </label>

          <label className="campo">Colonia o referencia (opcional)
            <input value={form.colonia} onChange={poner('colonia')} maxLength={100} />
          </label>

          <label className="campo">Descripción (opcional)
            <textarea rows={4} value={form.descripcion} onChange={poner('descripcion')} maxLength={1000}
              placeholder="Describe la situación: nivel del agua, cables caídos, riesgo para personas…" />
            {errores.descripcion && <div className="error-campo">{errores.descripcion}</div>}
          </label>

          <div className="campo">
            <div style={{ marginBottom: '0.3rem' }}>Nivel de gravedad</div>
            <div className="segmentos" role="radiogroup" aria-label="Nivel de gravedad">
              {Object.entries(SEVERIDADES).map(([k, v]) => (
                <button type="button" key={k} role="radio" aria-checked={form.severidad === k}
                  className={`sev-${k}${form.severidad === k ? ' activo' : ''}`} onClick={() => setForm((f) => ({ ...f, severidad: k }))}>
                  {k === 'critica' ? 'Grave' : v}
                </button>
              ))}
            </div>
          </div>

          {edicion && (
            <label className="campo">Estatus
              <select value={form.estatus} onChange={poner('estatus')}>
                <option value="activa">Activa</option>
                <option value="resuelta">Resuelta</option>
              </select>
            </label>
          )}

          <div className="campo">
            <div className="fila" style={{ justifyContent: 'space-between', marginBottom: '0.3rem' }}>
              <span>Evidencia (opcional, hasta {MAX_FOTOS} fotos de 3 MB)</span>
              {fotosActuales.length + nuevas.length < MAX_FOTOS && (
                <label className="btn" style={{ cursor: 'pointer' }}>
                  Subir imagen
                  <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={elegirArchivos} className="sr-only" />
                </label>
              )}
            </div>
          </div>

          {error && <div className="aviso error" role="alert">{error}</div>}

          <button className="btn primario bloque" disabled={enviando || !pinValido}>
            {enviando ? 'Enviando…' : edicion ? 'Guardar cambios' : 'Enviar reporte'}
          </button>
          {!edicion && <p className="suave" style={{ textAlign: 'center', fontSize: '0.85rem', marginTop: '0.5rem' }}>Los reportes pueden pasar por moderación antes de publicarse.</p>}
        </div>

        <div className="form-col form-der">
          <h2>Ubicación en el mapa</h2>
          <PinMapa pin={pin} onElegir={elegirPunto} centro={centro} municipio={form.municipio} />
          <div className="fila" style={{ margin: '0.75rem 0 0.5rem' }}>
            <button type="button" className="btn" onClick={miUbicacion}>Usar mi ubicación</button>
          </div>
          <p className={pinValido ? 'suave form-ayuda' : 'aviso form-ayuda'} role={pinValido ? undefined : 'alert'}>
            {pinValido ? `Municipio detectado: ${form.municipio}, ${estado} (cambia la ubicación tocando el mapa)` : aviso}
          </p>
          {errores.ubicacion && <div className="error-campo">{errores.ubicacion}</div>}

          <h2 style={{ marginTop: 20 }}>Fotos adjuntas</h2>
          {hayFotos ? (
            <div className="miniaturas">
              {fotosActuales.map((f) => (
                <figure key={f}><img src={urlFoto(f)} alt="Foto de la alerta" />
                  <button type="button" className="quitar" onClick={() => quitarActual(f)} aria-label="Quitar foto">✕</button></figure>
              ))}
              {previas.map((src, i) => (
                <figure key={src}><img src={src} alt="Vista previa" />
                  <button type="button" className="quitar" onClick={() => setNuevas((n) => n.filter((_, j) => j !== i))} aria-label="Quitar foto">✕</button></figure>
              ))}
            </div>
          ) : <p className="suave form-ayuda">Aún no has adjuntado fotos.</p>}
        </div>
      </div>
    </form>
  );
}
