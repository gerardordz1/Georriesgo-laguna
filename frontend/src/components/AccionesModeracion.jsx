import { useState } from 'react';
import { api } from '../services/api.js';

// Aprobar o rechazar (con motivo de 3 a 300 caracteres) una alerta pendiente. Solo admin.
export default function AccionesModeracion({ alerta, onHecho }) {
  const [rechazando, setRechazando] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const ejecutar = async (fn) => {
    setEnviando(true);
    setError('');
    try {
      await fn();
      onHecho();
    } catch (err) {
      setError(err.message);
      // 409: otro admin ya la revisó; se refresca para reflejar su estado real
      if (err.status === 409) onHecho();
    } finally {
      setEnviando(false);
    }
  };

  const rechazar = () => {
    const m = motivo.trim();
    if (m.length < 3 || m.length > 300) return setError('El motivo debe tener de 3 a 300 caracteres');
    ejecutar(() => api.rechazarAlerta(alerta._id, m));
  };

  return (
    <div>
      {error && <div className="aviso error" role="alert">{error}</div>}
      {rechazando ? (
        <div>
          <label className="campo">Motivo del rechazo (lo verá quien reportó)
            <textarea rows={3} value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej. No corresponde a un desastre natural" />
          </label>
          <div className="fila">
            <button className="btn compacto peligro" disabled={enviando} onClick={rechazar}>Confirmar rechazo</button>
            <button className="btn compacto" disabled={enviando} onClick={() => { setRechazando(false); setError(''); }}>Cancelar</button>
          </div>
        </div>
      ) : (
        <div className="fila">
          <button className="btn compacto peligro" disabled={enviando} onClick={() => setRechazando(true)}>Rechazar</button>
          <button className="btn compacto primario" disabled={enviando} onClick={() => ejecutar(() => api.aprobarAlerta(alerta._id))}>Aprobar y publicar</button>
        </div>
      )}
    </div>
  );
}
