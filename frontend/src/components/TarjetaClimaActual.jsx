import IconoClima from './IconoClima.jsx';
import { ETIQUETA_CONDICION, condicionActual } from '../theme/clima.js';

// Bloque plano de clima actual de un municipio (datos de GET /clima/actual). children se dibuja arriba (p. ej. la navegación por municipio).
export default function TarjetaClimaActual({ l, children }) {
  const viejo = l.edadMinutos > 180;
  const cond = condicionActual(l);
  const redondo = (v) => (v != null ? Math.round(v) : '—');
  return (
    <article className="clima-plano">
      {children && <div className="clima-top">{children}</div>}
      <div className="clima-cuerpo">
        <div className="clima-izq">
          <div className="cond">{ETIQUETA_CONDICION[cond]}</div>
          <div className="temp-fila">
            <IconoClima condicion={cond} tam={56} />
            <span className="temp">{redondo(l.temperatura)}°</span>
          </div>
          <div className="sens">Sensación de {redondo(l.sensacion)}°</div>
        </div>
        <dl className="clima-der">
          <div><dt>Municipio</dt><dd>{l.municipio}</dd></div>
          <div><dt>Humedad</dt><dd>{l.humedad != null ? `${Math.round(l.humedad)}%` : '—'}</dd></div>
          <div><dt>Rachas de viento</dt><dd>{l.rachasKmh != null ? `${Math.round(l.rachasKmh)} km/h` : '—'}</dd></div>
          <div><dt>Lluvia</dt><dd>{l.lluviaMm != null ? `${l.lluviaMm} mm` : '—'}</dd></div>
          <div><dt>Aire (US AQI)</dt><dd>{l.usAqi != null ? Math.round(l.usAqi) : '—'}</dd></div>
          {l.alertasActivas > 0 && <div><dt>Alertas activas</dt><dd>{l.alertasActivas}</dd></div>}
        </dl>
      </div>
      <p className={`clima-pie${viejo ? ' viejo' : ''}`}>
        {viejo ? 'Dato desactualizado · ' : ''}Actualizado hace {l.edadMinutos < 60 ? `${l.edadMinutos} min` : `${Math.round(l.edadMinutos / 60)} h`}
      </p>
    </article>
  );
}
