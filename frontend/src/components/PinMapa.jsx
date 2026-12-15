import { useEffect } from 'react';
import { GeoJSON, MapContainer, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import CapaBase from './CapaBase.jsx';
import municipiosGeo from '../data/municipios.js';
import { CENTRO_INICIAL } from '../utils/mapa.js';
import { VERDE } from '../theme/colores.js';

const iconoPin = L.divIcon({ className: 'pin', html: '<span></span>', iconSize: [28, 38], iconAnchor: [14, 36] });

function Clics({ onElegir }) {
  useMapEvents({ click: (e) => onElegir(e.latlng.lat, e.latlng.lng) });
  return null;
}

function Vista({ centro, zoom }) {
  const mapa = useMap();
  useEffect(() => {
    if (centro) mapa.setView(centro, zoom ?? mapa.getZoom());
  }, [centro, zoom, mapa]);
  return null;
}

// pin: [lat, lng] o null. Leaflet usa [lat, lng]; GeoJSON [lng, lat].
export default function PinMapa({ pin, onElegir, centro, zoom, municipio }) {
  return (
    <MapContainer center={pin ?? CENTRO_INICIAL} zoom={pin ? 13 : 9} className="mapa-form" attributionControl>
      <CapaBase />
      <GeoJSON
        key={municipio || 'todos'}
        data={municipiosGeo}
        interactive={false}
        style={(f) => (f.properties.nombre === municipio
          ? { color: VERDE[800], weight: 3, fillColor: VERDE[800], fillOpacity: 0.12 }
          : { color: VERDE.linea, weight: 1, dashArray: '4 4', fill: false })}
      />
      <Clics onElegir={onElegir} />
      <Vista centro={centro} zoom={zoom} />
      {pin && (
        <Marker
          position={pin}
          icon={iconoPin}
          draggable
          eventHandlers={{ dragend: (e) => { const { lat, lng } = e.target.getLatLng(); onElegir(lat, lng); } }}
        />
      )}
    </MapContainer>
  );
}
