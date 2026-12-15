import { SEVERIDADES, APROBACIONES } from '../utils/etiquetas.js';

export function ChipSeveridad({ valor }) {
  return <span className={`chip ${valor}`}>{SEVERIDADES[valor] || valor}</span>;
}

export function ChipAprobacion({ valor }) {
  return <span className={`chip ${valor}`}>{APROBACIONES[valor] || valor}</span>;
}
