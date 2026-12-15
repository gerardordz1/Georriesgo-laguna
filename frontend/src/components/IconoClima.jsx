// Iconos climáticos lineales (un solo trazo fino, blanco, sin animación).
// condicion: despejado | parcial | nublado | lluvia | tormenta | viento | nieve

const NUBE = 'M14 33a6 6 0 0 1 0-12 8 8 0 0 1 15.5-2A7 7 0 0 1 35 33z';
const RAYOS = [0, 45, 90, 135, 180, 225, 270, 315];

function Sol({ x, y, r, largo = 4, sep = 4 }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r} />
      {RAYOS.map((a) => <line key={a} x1="0" y1={-(r + sep)} x2="0" y2={-(r + sep + largo)} transform={`rotate(${a})`} />)}
    </g>
  );
}

export default function IconoClima({ condicion = 'despejado', tam = 56, titulo }) {
  let cuerpo;
  switch (condicion) {
    case 'parcial':
      cuerpo = (
        <>
          <Sol x={32} y={15} r={5} largo={3} sep={3} />
          <path d="M11 40a6 6 0 0 1 0-12 8 8 0 0 1 15.5-2A7 7 0 0 1 32 40z" transform="translate(4 2)" />
        </>
      );
      break;
    case 'nublado':
      cuerpo = <path d={NUBE} transform="translate(2 4)" />;
      break;
    case 'lluvia':
      cuerpo = (<><path d={NUBE} transform="translate(2 -2)" /><path d="M16 38l-2 6M24 38l-2 6M32 38l-2 6" /></>);
      break;
    case 'tormenta':
      cuerpo = (<><path d={NUBE} transform="translate(2 -3)" /><path d="M25 32l-5 8h6l-4 8" /></>);
      break;
    case 'nieve':
      cuerpo = (<><path d={NUBE} transform="translate(2 -2)" /><path d="M16 40v.01M24 43v.01M32 40v.01M20 46v.01M28 46v.01" strokeWidth="2.6" /></>);
      break;
    case 'viento':
      cuerpo = (<><path d="M6 18h22a5 5 0 1 0-5-5" /><path d="M6 26h32a5 5 0 1 1-5 5" /><path d="M6 34h16a4 4 0 1 1-4 4" /></>);
      break;
    default:
      cuerpo = <Sol x={24} y={24} r={7} largo={5} sep={4} />;
  }

  return (
    <svg className={`wx wx-${condicion}`} width={tam} height={tam} viewBox="0 0 48 48" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" role="img" aria-label={titulo || condicion}>
      {titulo && <title>{titulo}</title>}
      {cuerpo}
    </svg>
  );
}
