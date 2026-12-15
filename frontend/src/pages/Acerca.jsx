const UMBRALES = [
  ['Calor extremo', 'Temperatura °C', '≥ 40', '≥ 43', '≥ 45'],
  ['Ola de calor', 'Máxima en 3 días seguidos que incluyan hoy', '≥ 40', 'todos ≥ 43', '—'],
  ['Frío extremo', 'Sensación térmica °C', '≤ 3', '≤ 0', '≤ -5'],
  ['Helada', 'Temperatura °C', '≤ 0', '≤ -3', '—'],
  ['Ola de frío', 'Mínima en 3 días seguidos que incluyan hoy', '≤ 5', 'todos ≤ 2', '—'],
  ['Tolvanera', 'Rachas km/h, con PM10 ≥ 100 o polvo ≥ 50 µg/m³', '≥ 50', '≥ 65', '≥ 80'],
  ['Viento fuerte', 'Rachas km/h', '≥ 60', '≥ 75', '≥ 90'],
  ['Tormenta eléctrica', 'Código del tiempo (WMO)', '95', '97', '96 o 99'],
  ['Granizo (estimado)', 'Código 95-99 y CAPE J/kg', '≥ 2000', '≥ 3000', '—'],
  ['Lluvia intensa', 'mm por hora', '≥ 10', '≥ 20', '≥ 40'],
  ['Inundación', 'Lluvia en 24 h (mm)', '—', '≥ 50', '≥ 80'],
  ['Nieve', 'cm', '> 0', '≥ 2', '—'],
  ['Calidad del aire', 'US AQI', '≥ 101', '≥ 151', '≥ 201'],
  ['Sequía', 'Lluvia de 90 días ÷ promedio histórico', '≤ 0.5', '≤ 0.3', '≤ 0.15']
];

export default function Acerca() {
  return (
    <section>
      <h1>Acerca de Georriesgo Laguna</h1>
      <div className="tarjeta">
        <p>
          Georriesgo Laguna reúne en un mapa las alertas de clima y desastres naturales de la Comarca Lagunera
          (Coahuila y Durango). Combina alertas automáticas, generadas a partir de datos meteorológicos, con reportes
          que hace la ciudadanía y que pueden pasar por moderación antes de publicarse.
        </p>
        <p className="suave">Cubre 11 municipios: Torreón, Matamoros, San Pedro de las Colonias, Francisco I. Madero y Viesca (Coahuila); Gómez Palacio, Lerdo, Mapimí, Tlahualilo, Cuencamé y San Pedro del Gallo (Durango).</p>
      </div>

      <div className="tarjeta">
        <h2>Cómo funciona</h2>
        <ul className="lista">
          <li><strong>Alertas automáticas:</strong> cada 30 minutos se consultan Torreón, Gómez Palacio, Lerdo y Matamoros. Si una lectura rebasa un umbral (tabla de abajo) se crea o actualiza una alerta, y se resuelve tras 3 ciclos seguidos sin cumplirse.</li>
          <li><strong>Reportes ciudadanos:</strong> cualquier usuario registrado puede reportar una situación colocando un pin en el mapa. El municipio se detecta con los límites oficiales y el reporte puede llevar hasta 3 fotos. Según la configuración, queda pendiente hasta que un administrador lo aprueba o lo rechaza con un motivo.</li>
          <li><strong>Sequía:</strong> una vez al día se compara la lluvia de los últimos 90 días con el promedio histórico (ERA5) de la misma ventana; solo se evalúa con al menos 10 años de datos.</li>
          <li><strong>Simulaciones:</strong> para demostraciones un administrador puede simular valores; esas alertas se marcan como «Simulación» y no representan una condición real.</li>
        </ul>
      </div>

      <div className="tarjeta">
        <h2>Umbrales de las alertas automáticas</h2>
        <p className="suave">Se aplica el nivel más alto alcanzado. Un dato ausente nunca dispara una alerta. Los valores son propuestas ajustables en el servidor, no normas oficiales.</p>
        <div className="tabla-scroll">
          <table className="tabla">
            <thead><tr><th>Regla</th><th>Variable</th><th>Media</th><th>Alta</th><th>Crítica</th></tr></thead>
            <tbody>
              {UMBRALES.map(([regla, variable, m, a, c]) => (
                <tr key={regla}><td>{regla}</td><td>{variable}</td><td>{m}</td><td>{a}</td><td>{c}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="tarjeta">
        <h2>Limitaciones</h2>
        <ul className="lista">
          <li><strong>Granizo estimado:</strong> no existen datos de granizo para México; se estima con tormenta y energía convectiva (CAPE). No es una detección.</li>
          <li><strong>Sin rayos:</strong> no hay datos de descargas eléctricas; las tormentas se infieren del código del tiempo.</li>
          <li><strong>Calidad del aire:</strong> tiene resolución global de unos 45 km, así que las ciudades cercanas muestran valores casi iguales.</li>
          <li><strong>Sequía:</strong> compara lluvia reciente del pronóstico contra el promedio ERA5, productos distintos; es un indicador aproximado, no una medición oficial.</li>
          <li><strong>Clima en vivo:</strong> solo cuatro municipios tienen monitoreo automático; el resto depende de reportes.</li>
          <li>Esta aplicación es un proyecto académico y no sustituye los avisos de Protección Civil ni del Servicio Meteorológico Nacional. En una emergencia llama al 911.</li>
        </ul>
      </div>

      <div className="tarjeta">
        <h2>Fuentes y créditos</h2>
        <ul className="lista">
          <li>Clima y calidad del aire: <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> (histórico ERA5 del ECMWF/Copernicus) y Copernicus Atmosphere Monitoring Service (CAMS).</li>
          <li>Límites municipales: <a href="https://www.inegi.org.mx/" target="_blank" rel="noreferrer">INEGI</a>, Marco Geoestadístico 2025.</li>
          <li>Mapa base: © <a href="https://stadiamaps.com/" target="_blank" rel="noreferrer">Stadia Maps</a> © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a> © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>.</li>
          <li>Hecho con MongoDB, Express, React y Node.js (stack MERN), Leaflet y Recharts.</li>
        </ul>
      </div>
    </section>
  );
}
