const BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');
const CLAVE_TOKEN = 'georriesgo_token';

let alNoAutorizado = () => {};

export const obtenerToken = () => localStorage.getItem(CLAVE_TOKEN);
export const guardarToken = (t) => localStorage.setItem(CLAVE_TOKEN, t);
export const borrarToken = () => localStorage.removeItem(CLAVE_TOKEN);
export const registrarAlNoAutorizado = (fn) => { alNoAutorizado = fn; };

export class ErrorApi extends Error {
  constructor(mensaje, status, detalles = []) {
    super(mensaje);
    this.status = status;
    this.detalles = detalles;
  }
}

function aQuery(params = {}) {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') q.append(k, v);
  }
  const s = q.toString();
  return s ? `?${s}` : '';
}

async function pedir(metodo, ruta, { cuerpo, params, conToken = true, formData } = {}) {
  const headers = {};
  const token = obtenerToken();
  if (token && conToken) headers.Authorization = `Bearer ${token}`;
  if (cuerpo !== undefined) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(`${BASE}${ruta}${aQuery(params)}`, {
      method: metodo,
      headers,
      // Con FormData el navegador fija el Content-Type (multipart y boundary)
      body: formData ?? (cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined)
    });
  } catch {
    throw new ErrorApi('No se pudo conectar con el servidor', 0);
  }

  let json = null;
  try { json = await res.json(); } catch { /* respuesta sin cuerpo */ }

  if (!res.ok) {
    // Un 401 con sesión activa significa token vencido; en login es credencial inválida
    if (res.status === 401 && token && conToken) {
      borrarToken();
      alNoAutorizado();
    }
    throw new ErrorApi(json?.error || `Error ${res.status}`, res.status, json?.detalles || []);
  }
  return json;
}

export const urlFoto = (archivo) => `${BASE}/uploads/${archivo}`;

export const api = {
  login: (email, password) => pedir('POST', '/auth/login', { cuerpo: { email, password }, conToken: false }),
  registro: (nombre, email, password) => pedir('POST', '/auth/registro', { cuerpo: { nombre, email, password }, conToken: false }),
  me: () => pedir('GET', '/auth/me'),

  catalogos: () => pedir('GET', '/alertas/catalogos'),
  resumen: () => pedir('GET', '/alertas/resumen'),
  alertas: (params) => pedir('GET', '/alertas', { params }),
  misAlertas: (params) => pedir('GET', '/alertas/mias', { params }),
  pendientes: (params) => pedir('GET', '/alertas/pendientes', { params }),
  alerta: (id) => pedir('GET', `/alertas/${id}`),
  crearAlerta: (datos) => pedir('POST', '/alertas', { cuerpo: datos }),
  actualizarAlerta: (id, datos) => pedir('PUT', `/alertas/${id}`, { cuerpo: datos }),
  eliminarAlerta: (id) => pedir('DELETE', `/alertas/${id}`),
  aprobarAlerta: (id) => pedir('PATCH', `/alertas/${id}/aprobar`),
  rechazarAlerta: (id, motivo) => pedir('PATCH', `/alertas/${id}/rechazar`, { cuerpo: { motivo } }),
  resolverAlerta: (id) => pedir('PATCH', `/alertas/${id}/resolver`),
  subirFotos: (id, archivos) => {
    const formData = new FormData();
    archivos.forEach((f) => formData.append('fotos', f));
    return pedir('POST', `/alertas/${id}/fotos`, { formData });
  },
  quitarFoto: (id, archivo) => pedir('DELETE', `/alertas/${id}/fotos/${archivo}`),

  climaActual: () => pedir('GET', '/clima/actual'),
  historial: (params) => pedir('GET', '/clima/historial', { params })
};
