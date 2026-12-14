import { useCallback, useState } from 'react';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import HistorialClima from '../components/HistorialClima.jsx';
import HistorialAlertas from '../components/HistorialAlertas.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import { aISODia, diasEntre, haceDias } from '../utils/fechas.js';

const PRESETS = [[30, 'Últimos 30 días'], [90, 'Últimos 90 días'], [365, 'Último año'], [0, 'Personalizado']];

export default function Historial() {
  const catalogos = useApi(useCallback(() => api.catalogos(), []));
  const [pestana, setPestana] = useState('clima');
  const [preset, setPreset] = useState(30);
  const [personal, setPersonal] = useState({ desde: aISODia(haceDias(29)), hasta: aISODia(new Date()) });
  const [municipioClima, setMunicipioClima] = useState('Torreón');
  const [municipioAlertas, setMunicipioAlertas] = useState('');

  const hoy = aISODia(new Date());
  const { desde, hasta } = preset ? { desde: aISODia(haceDias(preset - 1)), hasta: hoy } : personal;
  const dias = diasEntre(desde, hasta);
  const errorRango = !desde || !hasta ? 'Elige ambas fechas.' : dias < 1 ? 'La fecha inicial debe ser anterior o igual a la final.' : dias > 3660 ? 'El rango máximo es de 3660 días.' : '';

  const monitoreados = catalogos.data?.data.monitoreados ?? [];
  const todos = Object.values(catalogos.data?.data.municipios ?? {}).flat();
  const esClima = pestana === 'clima';

  return (
    <section>
      <h1>Historial</h1>
      <p className="suave">Consulta el clima de los municipios monitoreados y cómo han sido las alertas publicadas por semana.</p>

      <div className="pestanas" role="tablist">
        <button role="tab" aria-selected={esClima} className={esClima ? 'activa' : ''} onClick={() => setPestana('clima')}>Clima</button>
        <button role="tab" aria-selected={!esClima} className={!esClima ? 'activa' : ''} onClick={() => setPestana('alertas')}>Alertas por semana</button>
      </div>

      <div className="tarjeta">
        <div className="grid dos">
          <label className="campo" style={{ marginBottom: 0 }}>Periodo
            <select value={preset} onChange={(e) => setPreset(Number(e.target.value))}>
              {PRESETS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          {esClima ? (
            <label className="campo" style={{ marginBottom: 0 }}>Municipio (monitoreado)
              <select value={municipioClima} onChange={(e) => setMunicipioClima(e.target.value)}>
                {(monitoreados.length ? monitoreados : [municipioClima]).map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          ) : (
            <label className="campo" style={{ marginBottom: 0 }}>Municipio
              <select value={municipioAlertas} onChange={(e) => setMunicipioAlertas(e.target.value)}>
                <option value="">Todos los municipios</option>
                {todos.map((m) => <option key={m}>{m}</option>)}
              </select>
            </label>
          )}
        </div>
        {preset === 0 && (
          <div className="grid dos" style={{ marginTop: '0.75rem' }}>
            <label className="campo" style={{ marginBottom: 0 }}>Desde
              <input type="date" max={hoy} value={personal.desde} onChange={(e) => setPersonal((p) => ({ ...p, desde: e.target.value }))} />
            </label>
            <label className="campo" style={{ marginBottom: 0 }}>Hasta
              <input type="date" max={hoy} value={personal.hasta} onChange={(e) => setPersonal((p) => ({ ...p, hasta: e.target.value }))} />
            </label>
          </div>
        )}
      </div>

      {catalogos.error && <ErrorApi error={catalogos.error} onReintentar={catalogos.recargar} />}
      {errorRango
        ? <div className="aviso error" role="alert">{errorRango}</div>
        : esClima
          ? <HistorialClima municipio={municipioClima} desde={desde} hasta={hasta} />
          : <HistorialAlertas municipio={municipioAlertas} desde={desde} hasta={hasta} />}
    </section>
  );
}
