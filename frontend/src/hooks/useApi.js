import { useCallback, useEffect, useState } from 'react';

// `fn` debe ser estable (useCallback). Devuelve { data, error, cargando, recargar }.
export default function useApi(fn) {
  const [version, setVersion] = useState(0);
  const [resultado, setResultado] = useState({ version: -1, data: null, error: null });

  useEffect(() => {
    let activo = true;
    fn()
      .then((r) => { if (activo) setResultado({ version, data: r, error: null }); })
      .catch((e) => { if (activo) setResultado({ version, data: null, error: e }); });
    return () => { activo = false; };
  }, [fn, version]);

  const recargar = useCallback(() => setVersion((v) => v + 1), []);
  return { data: resultado.data, error: resultado.error, cargando: resultado.version !== version, recargar };
}
