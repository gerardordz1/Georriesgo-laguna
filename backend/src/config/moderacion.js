// Interruptor de moderación de alertas. Se lee una sola vez al cargar el módulo (al arrancar).
// Solo 'false' (sin importar mayúsculas) apaga la moderación; cualquier otro valor, o su ausencia, la deja activa.
export const moderacionActiva = (process.env.MODERACION_ALERTAS ?? 'true').toLowerCase() !== 'false';
