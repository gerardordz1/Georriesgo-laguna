import { useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api.js';
import useApi from '../hooks/useApi.js';
import Cargando from '../components/Cargando.jsx';
import ErrorApi from '../components/ErrorApi.jsx';
import FormularioAlerta from '../components/FormularioAlerta.jsx';

// /alertas/nueva (usuario o admin) y /alertas/:id/editar (solo admin)
export default function PaginaFormulario() {
  const { id } = useParams();
  const catalogos = useApi(useCallback(() => api.catalogos(), []));
  const alerta = useApi(useCallback(() => (id ? api.alerta(id) : Promise.resolve(null)), [id]));

  if (catalogos.cargando || alerta.cargando) return <Cargando filas={4} />;
  if (catalogos.error) return <ErrorApi error={catalogos.error} onReintentar={catalogos.recargar} />;
  if (alerta.error) {
    return alerta.error.status === 404
      ? <div className="tarjeta estado">La alerta no existe.</div>
      : <ErrorApi error={alerta.error} onReintentar={alerta.recargar} />;
  }
  return <FormularioAlerta key={id ?? 'nueva'} catalogos={catalogos.data.data} alerta={alerta.data?.data ?? null} />;
}
