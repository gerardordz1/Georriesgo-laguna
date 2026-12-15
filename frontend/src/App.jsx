import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import RutaProtegida from './components/RutaProtegida.jsx';
import Inicio from './pages/Inicio.jsx';
import Mapa from './pages/Mapa.jsx';
import Detalle from './pages/Detalle.jsx';
import MisAlertas from './pages/MisAlertas.jsx';
import Moderacion from './pages/Moderacion.jsx';
import Acerca from './pages/Acerca.jsx';

import PaginaFormulario from './pages/PaginaFormulario.jsx';
import Login from './pages/Login.jsx';
import Perfil from './pages/Perfil.jsx';
import NoEncontrada from './pages/NoEncontrada.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Mapa />} />
        <Route path="resumen" element={<Inicio />} />
        <Route path="login" element={<Login />} />
        <Route path="mapa" element={<Mapa />} />
        <Route path="alertas/nueva" element={<RutaProtegida><PaginaFormulario /></RutaProtegida>} />
        <Route path="alertas/:id" element={<Detalle />} />
        <Route path="alertas/:id/editar" element={<RutaProtegida soloAdmin><PaginaFormulario /></RutaProtegida>} />
        <Route path="mis-alertas" element={<RutaProtegida><MisAlertas /></RutaProtegida>} />
        <Route path="admin/moderacion" element={<RutaProtegida soloAdmin><Moderacion /></RutaProtegida>} />
        <Route path="perfil" element={<RutaProtegida><Perfil /></RutaProtegida>} />
        <Route path="historial" element={<Navigate to="/" replace />} />
        <Route path="acerca" element={<Acerca />} />
        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}
