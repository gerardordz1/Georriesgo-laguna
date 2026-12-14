const dosDigitos = (n) => String(n).padStart(2, '0');

// 'YYYY-MM-DD' en hora local (no UTC, para que "hoy" sea el día del usuario)
export function aISODia(fecha) {
  return `${fecha.getFullYear()}-${dosDigitos(fecha.getMonth() + 1)}-${dosDigitos(fecha.getDate())}`;
}

export function haceDias(dias, desde = new Date()) {
  const f = new Date(desde);
  f.setDate(f.getDate() - dias);
  return f;
}

// Lunes de la semana de la fecha (hora local), como 'YYYY-MM-DD'
export function inicioSemana(fecha) {
  const f = new Date(fecha);
  f.setHours(0, 0, 0, 0);
  f.setDate(f.getDate() - ((f.getDay() + 6) % 7));
  return aISODia(f);
}

export function siguienteSemana(clave) {
  const f = new Date(`${clave}T00:00:00`);
  f.setDate(f.getDate() + 7);
  return aISODia(f);
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

export function etiquetaDia(clave) {
  const [, m, d] = clave.split('-');
  return `${Number(d)} ${MESES[Number(m) - 1]}`;
}

export function diasEntre(desde, hasta) {
  return Math.round((new Date(`${hasta}T00:00:00`) - new Date(`${desde}T00:00:00`)) / 86400000) + 1;
}
