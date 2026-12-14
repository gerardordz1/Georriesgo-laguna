export default function Pendiente({ titulo, fase }) {
  return (
    <section className="tarjeta">
      <h1>{titulo}</h1>
      <p className="suave">Esta pantalla se construye en la fase {fase}.</p>
    </section>
  );
}
