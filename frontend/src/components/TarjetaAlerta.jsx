import { Link } from 'react-router-dom';
import { ChipAprobacion, ChipSeveridad } from './Chips.jsx';
import { etiquetaTipo, haceCuanto } from '../utils/etiquetas.js';

export default function TarjetaAlerta({ alerta, mostrarAprobacion = false }) {
  const a = alerta;
  return (
    <Link to={`/alertas/${a._id}`} className={`tarjeta-alerta sev-${a.severidad}`}>
      <div className="fila" style={{ justifyContent: 'space-between' }}>
        <strong>{a.titulo}</strong>
        {mostrarAprobacion && <ChipAprobacion valor={a.aprobacion} />}
      </div>
      <div className="suave">{[a.colonia, a.municipio, a.estado].filter(Boolean).join(', ')}</div>
      <div className="fila">
        <ChipSeveridad valor={a.severidad} />
        <span className="chip">{etiquetaTipo(a.tipo)}</span>
        {a.simulada && <span className="chip pendiente">Simulada</span>}
        <span className="suave">{haceCuanto(a.fechaInicio)}</span>
      </div>
      {a.aprobacion === 'rechazada' && a.motivoRechazo && <div className="aviso error" style={{ margin: 0 }}>Motivo: {a.motivoRechazo}</div>}
    </Link>
  );
}
