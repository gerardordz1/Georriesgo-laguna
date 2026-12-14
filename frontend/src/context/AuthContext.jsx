import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, borrarToken, guardarToken, obtenerToken, registrarAlNoAutorizado } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [cargando, setCargando] = useState(() => Boolean(obtenerToken()));

  const cerrarSesion = useCallback(() => {
    borrarToken();
    setUsuario(null);
  }, []);

  useEffect(() => {
    registrarAlNoAutorizado(() => setUsuario(null));
    if (!obtenerToken()) return;
    let activo = true;
    api.me()
      .then((r) => { if (activo) setUsuario(r.data.usuario); })
      .catch(() => { if (activo) cerrarSesion(); })
      .finally(() => { if (activo) setCargando(false); });
    return () => { activo = false; };
  }, [cerrarSesion]);

  const iniciarSesion = useCallback(async (email, password) => {
    const r = await api.login(email, password);
    guardarToken(r.token);
    setUsuario(r.data.usuario);
  }, []);

  const registrar = useCallback(async (nombre, email, password) => {
    const r = await api.registro(nombre, email, password);
    guardarToken(r.token);
    setUsuario(r.data.usuario);
  }, []);

  const valor = useMemo(() => ({
    usuario,
    cargando,
    esAdmin: usuario?.rol === 'admin',
    iniciarSesion,
    registrar,
    cerrarSesion
  }), [usuario, cargando, iniciarSesion, registrar, cerrarSesion]);

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
