export default function Cargando({ filas = 3 }) {
  return (
    <div className="grid" role="status" aria-label="Cargando">
      {Array.from({ length: filas }, (_, i) => <div key={i} className="skeleton" style={{ height: 72 }} />)}
    </div>
  );
}
