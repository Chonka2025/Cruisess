import { useEffect } from 'react';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) {
      map.setView(points[0], 9);
    } else if (points.length > 1) {
      map.fitBounds(points, { padding: [30, 30] });
    }
  }, [map, points]);
  return null;
}

function markerIcon(position) {
  return L.divIcon({
    className: 'route-marker-wrap',
    html: `<span class="route-marker">${position}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
}

export default function RouteMap({ stops = [] }) {
  if (!stops.length) {
    return <div className="map-placeholder">Маршрут пока не описан</div>;
  }

  const points = stops.map((stop) => [stop.lat, stop.lon]);

  return (
    <div className="route-map">
      <MapContainer center={points[0]} zoom={6} scrollWheelZoom={false}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polyline positions={points} pathOptions={{ color: '#1f4e79', weight: 4 }} />
        {stops.map((stop) => (
          <Marker key={`${stop.portId}-${stop.position}`} position={[stop.lat, stop.lon]} icon={markerIcon(stop.position)}>
            <Popup>
              <strong>{stop.portName}</strong>
              <br />
              {stop.city}
              <br />
              {stop.stayHours > 0 ? `Стоянка ${stop.stayHours} ч` : 'Отправление'}
            </Popup>
          </Marker>
        ))}
        <FitBounds points={points} />
      </MapContainer>
    </div>
  );
}
