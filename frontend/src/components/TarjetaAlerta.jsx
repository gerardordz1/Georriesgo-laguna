import { Link } from 'react-router-dom';
import { ChipAprobacion, ChipSeveridad } from './Chips.jsx';
import { etiquetaTipo, haceCuanto } from '../utils/etiquetas.js';

// Fila de listado (se coloca dentro de un contenedor .panel-lista)
export default function TarjetaAlerta({ alerta, mostrarAprobacion = false }) {
  const a = alerta;
  return (
    <Link to={`/alertas/${a._id}`} className="fila-alerta">
      <div className="principal">
        <strong>{a.titulo}</strong>
        <div className="secundario">
          {[a.colonia, a.municipio, a.estado].filter(Boolean).join(', ')} · {etiquetaTipo(a.tipo)} · {haceCuanto(a.fechaInicio)}
        </div>
        {a.aprobacion === 'rechazada' && a.motivoRechazo && <div className="motivo">Motivo: {a.motivoRechazo}</div>}
      </div>
      <div className="estados">
        {a.simulada && <span className="chip pendiente">Simulada</span>}
        {mostrarAprobacion && <ChipAprobacion valor={a.aprobacion} />}
        <ChipSeveridad valor={a.severidad} />
      </div>
    </Link>
  );
}
