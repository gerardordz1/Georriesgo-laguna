// Umbrales de las reglas automáticas de clima. Cada regla con niveles usa [valor, severidad]
// de menor a mayor gravedad; se aplica el nivel más alto alcanzado.
export const UMBRALES = {
    // Temperatura (°C) >= valor
    calorExtremo: [[40, 'media'], [43, 'alta'], [45, 'critica']],
    // tmax >= minimo (°C) en 3 días consecutivos incluido hoy; 'alta' si todos >= minimoAlta
    olaCalor: { dias: 3, minimo: 40, minimoAlta: 43 },
    // Sensación térmica (°C) <= valor
    frioExtremo: [[3, 'media'], [0, 'alta'], [-5, 'critica']],
    // Temperatura (°C) <= valor
    helada: [[0, 'media'], [-3, 'alta']],
    // tmin <= maximo (°C) en 3 días consecutivos incluido hoy; 'alta' si todos <= maximoAlta
    olaFrio: { dias: 3, maximo: 5, maximoAlta: 2 },
    // Rachas (km/h) >= valor, y además pm10 >= pm10Min o polvo >= polvoMin (ug/m3)
    tolvanera: { pm10Min: 100, polvoMin: 50, rachas: [[50, 'media'], [65, 'alta'], [80, 'critica']] },
    // Rachas (km/h) >= valor
    vientoFuerte: [[60, 'media'], [75, 'alta'], [90, 'critica']],
    // Código WMO de tormenta
    tormentaElectrica: { 95: 'media', 97: 'alta', 96: 'critica', 99: 'critica' },
    // Código entre 95 y 99 y CAPE (J/kg) >= valor (estimación, no detección)
    granizo: { codigoMin: 95, codigoMax: 99, cape: [[2000, 'media'], [3000, 'alta']] },
    // Lluvia por hora (mm) >= valor
    lluviaIntensa: [[10, 'media'], [20, 'alta'], [40, 'critica']],
    // Lluvia acumulada 24 h (mm) >= valor
    inundacion: [[50, 'alta'], [80, 'critica']],
    // Nieve (cm) > 0 media; >= 2 alta
    nieve: { alta: 2 },
    // Índice US AQI >= valor
    calidadAire: [[101, 'media'], [151, 'alta'], [201, 'critica']]
};

// Sequía: lluvia acumulada de los últimos `ventanaDias` días ÷ promedio histórico (ERA5) de la misma
// ventana calendario. razon <= valor; se aplica el nivel más grave alcanzado. Exige `minAnios` años completos.
export const SEQUIA = {
    ventanaDias: 90,
    minAnios: 10,
    razones: [[0.5, 'media'], [0.3, 'alta'], [0.15, 'critica']]
};

// Lecturas consecutivas sin cumplirse la regla antes de resolver una alerta automática
export const LIMPIAS_PARA_RESOLVER = 3;
