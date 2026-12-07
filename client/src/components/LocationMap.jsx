import { useEffect } from "react";
import {
  CircleMarker,
  MapContainer,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";

const DEFAULT_CENTER = [20, 0];
const DEFAULT_ZOOM = 2;

const TILE_URL =
  import.meta.env.VITE_MAP_TILE_URL ||
  "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  import.meta.env.VITE_MAP_ATTRIBUTION ||
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

function Recenter({ center, zoom }) {
  const map = useMap();
  const lat = center ? center[0] : null;
  const lng = center ? center[1] : null;

  useEffect(() => {
    if (lat === null || lng === null) return;
    map.setView([lat, lng], zoom ?? map.getZoom(), { animate: true });
  }, [lat, lng, zoom, map]);

  return null;
}

function ClickHandler({ onPick }) {
  useMapEvents({
    click(event) {
      if (onPick) onPick(event.latlng.lat, event.latlng.lng);
    },
  });

  return null;
}

export const LocationMap = ({
  coordinates,
  onPick,
  zoom = 13,
  className = "h-64 w-full overflow-hidden rounded-xl border border-slate-200",
}) => {
  const lat = Number(coordinates?.lat);
  const lng = Number(coordinates?.lng);
  const hasCoords = Number.isFinite(lat) && Number.isFinite(lng);
  const center = hasCoords ? [lat, lng] : DEFAULT_CENTER;

  return (
    <div className={className}>
      <MapContainer
        center={center}
        zoom={hasCoords ? zoom : DEFAULT_ZOOM}
        scrollWheelZoom={Boolean(onPick)}
        className="h-full w-full"
      >
        <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
        <Recenter center={hasCoords ? center : null} zoom={hasCoords ? zoom : undefined} />
        {hasCoords && (
          <CircleMarker
            center={center}
            radius={9}
            pathOptions={{
              color: "#047857",
              fillColor: "#10b981",
              fillOpacity: 1,
              weight: 2,
            }}
          />
        )}
        {onPick && <ClickHandler onPick={onPick} />}
      </MapContainer>
    </div>
  );
};
