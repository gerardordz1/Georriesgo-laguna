import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RutaProtegida from './components/RutaProtegida.jsx';
import Pendiente from './pages/Pendiente.jsx';
import Perfil from './pages/Perfil.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Pendiente titulo="Inicio" fase={2} />} />
        <Route path="login" element={<Pendiente titulo="Iniciar sesión / Registro" fase={2} />} />
        <Route path="mapa" element={<Pendiente titulo="Mapa" fase={3} />} />
        <Route path="alertas/nueva" element={<RutaProtegida><Pendiente titulo="Crear alerta" fase={4} /></RutaProtegida>} />
        <Route path="alertas/:id" element={<Pendiente titulo="Detalle de alerta" fase={4} />} />
        <Route path="alertas/:id/editar" element={<RutaProtegida soloAdmin><Pendiente titulo="Editar alerta" fase={4} /></RutaProtegida>} />
        <Route path="mis-alertas" element={<RutaProtegida><Pendiente titulo="Mis alertas" fase={5} /></RutaProtegida>} />
        <Route path="admin/moderacion" element={<RutaProtegida soloAdmin><Pendiente titulo="Moderación" fase={5} /></RutaProtegida>} />
        <Route path="perfil" element={<RutaProtegida><Perfil /></RutaProtegida>} />
        <Route path="historial" element={<Pendiente titulo="Historial" fase={6} />} />
        <Route path="acerca" element={<Pendiente titulo="Acerca de" fase={6} />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
