export default function Atribucion() {
  return (
    <footer className="pie">
      <div>
        Límites municipales: <a href="https://www.inegi.org.mx/" target="_blank" rel="noreferrer">INEGI</a>. Clima y calidad del aire:{' '}
        <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo.com</a> y CAMS (Copernicus Atmosphere Monitoring Service).
      </div>
      <div>
        Mapa: © <a href="https://stadiamaps.com/" target="_blank" rel="noreferrer">Stadia Maps</a>{' '}
        © <a href="https://openmaptiles.org/" target="_blank" rel="noreferrer">OpenMapTiles</a>{' '}
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
      </div>
    </footer>
  );
}
