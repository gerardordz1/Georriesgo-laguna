export default function ErrorApi({ error, onReintentar }) {
  return (
    <div className="estado error" role="alert">
      <p>{error?.message || 'Ocurrió un error'}</p>
      {onReintentar && <button className="btn" onClick={onReintentar}>Reintentar</button>}
    </div>
  );
}
