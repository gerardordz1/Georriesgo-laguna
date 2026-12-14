import { CENTROS_MUNICIPIOS } from '../config/catalogos.js';

const URL_FORECAST = 'https://api.open-meteo.com/v1/forecast';
const URL_AIRE = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const ESPERAS_MS = [1000, 3000];
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

const timeoutMs = () => Number(process.env.CLIMA_TIMEOUT_MS) || 10000;

// Devuelve siempre un arreglo, una entrada por municipio y en el mismo orden
async function pedir(base, municipios, params) {
    const centros = municipios.map((m) => CENTROS_MUNICIPIOS[m]);
    const qs = new URLSearchParams({
        latitude: centros.map((c) => c.lat).join(','),
        longitude: centros.map((c) => c.lng).join(','),
        ...params
    });
    let ultimoError;
    for (let intento = 0; intento <= ESPERAS_MS.length; intento++) {
        try {
            const r = await fetch(`${base}?${qs}`, {
                signal: AbortSignal.timeout(timeoutMs()),
                headers: { 'User-Agent': 'georriesgo-laguna (proyecto escolar)' }
            });
            if (r.ok) {
                const json = await r.json();
                return Array.isArray(json) ? json : [json];
            }
            if (r.status === 400) {
                const cuerpo = await r.json().catch(() => ({}));
                const err = new Error(`Open-Meteo rechazó la petición (400): ${cuerpo.reason ?? 'sin detalle'}`);
                err.noReintentar = true;
                throw err;
            }
            ultimoError = new Error(`Open-Meteo respondió ${r.status}`);
            if (r.status !== 429 && r.status < 500) {
                ultimoError.noReintentar = true;
                throw ultimoError;
            }
        } catch (err) {
            if (err.noReintentar) throw err;
            ultimoError = err;
        }
        if (intento < ESPERAS_MS.length) await dormir(ESPERAS_MS[intento]);
    }
    throw ultimoError;
}

const HORARIO = 'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,snowfall,weather_code,cape,wind_gusts_10m,visibility';
const AIRE = 'pm10,pm2_5,dust,ozone,us_aqi';

export function obtenerHorario(municipios) {
    return pedir(URL_FORECAST, municipios, {
        hourly: HORARIO, past_hours: 24, forecast_hours: 1, timeformat: 'unixtime'
    });
}

export function obtenerAire(municipios) {
    return pedir(URL_AIRE, municipios, {
        hourly: AIRE, past_hours: 24, forecast_hours: 1, timeformat: 'unixtime'
    });
}

export function obtenerDiario(municipios) {
    return pedir(URL_FORECAST, municipios, {
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
        past_days: 2, forecast_days: 3, timezone: 'America/Monterrey', timeformat: 'iso8601'
    });
}

const URL_ARCHIVE = 'https://archive-api.open-meteo.com/v1/archive';

// Serie diaria ERA5 de un municipio entre dos fechas YYYY-MM-DD; devuelve [{ fecha, tmax, tmin, lluviaMm }]
export async function obtenerHistoricoDiario(municipio, desde, hasta) {
    const [resp] = await pedir(URL_ARCHIVE, [municipio], {
        start_date: desde, end_date: hasta,
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
        models: 'era5', timezone: 'America/Monterrey', timeformat: 'iso8601'
    });
    const d = resp?.daily;
    return (d?.time ?? []).map((fecha, i) => ({
        fecha,
        tmax: d.temperature_2m_max?.[i] ?? null,
        tmin: d.temperature_2m_min?.[i] ?? null,
        lluviaMm: d.precipitation_sum?.[i] ?? null
    }));
}

// Lluvia diaria de los últimos 90 días (más hoy) por municipio, en el mismo orden: [[{ fecha, lluviaMm }]]
export async function obtenerLluviaDiaria(municipios) {
    const resp = await pedir(URL_FORECAST, municipios, {
        daily: 'precipitation_sum', past_days: 90, forecast_days: 1,
        timezone: 'America/Monterrey', timeformat: 'iso8601'
    });
    return resp.map((r) => (r?.daily?.time ?? []).map((fecha, i) => ({
        fecha, lluviaMm: r.daily.precipitation_sum?.[i] ?? null
    })));
}
