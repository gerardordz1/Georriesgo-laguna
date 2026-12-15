export const TIPOS = {
  tormenta_electrica: 'Tormenta eléctrica',
  granizo: 'Granizo (estimado)',
  tolvanera: 'Tolvanera',
  calor_extremo: 'Calor extremo',
  ola_de_calor: 'Ola de calor',
  frio_extremo: 'Frío extremo',
  helada: 'Helada',
  nieve: 'Nieve',
  sequia: 'Sequía',
  inundacion: 'Inundación',
  lluvia_intensa: 'Lluvia intensa',
  viento_fuerte: 'Viento fuerte',
  incendio: 'Incendio',
  calidad_aire: 'Calidad del aire',
  agua: 'Agua',
  sismo: 'Sismo',
  otro: 'Otro'
};

// "Grave" y "Urgente" de los diseños corresponden a la severidad crítica
export const SEVERIDADES = { baja: 'Baja', media: 'Media', alta: 'Alta', critica: 'Crítica' };

export const APROBACIONES = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada' };

export const ORDEN_SEVERIDAD = ['critica', 'alta', 'media', 'baja'];

export const COLOR_SEVERIDAD = { baja: '#16a34a', media: '#d99a1e', alta: '#ea580c', critica: '#dc2626' };
// Radio (m) del halo que se dibuja alrededor de cada alerta; es solo visual, no un área oficial de afectación
export const RADIO_SEVERIDAD = { baja: 1000, media: 2000, alta: 3000, critica: 4000 };

export const etiquetaTipo = (t) => TIPOS[t] || t;

export function formatearFecha(iso) {
  return new Date(iso).toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function haceCuanto(iso) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return 'Hace un momento';
  if (min < 60) return `Hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return `Hace ${Math.round(h / 24)} d`;
}
