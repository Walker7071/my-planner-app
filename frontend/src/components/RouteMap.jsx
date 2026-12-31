import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { routeOf, valueAt } from '../lib/track';

const CREDIT = '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

const mark = (className, html = '') => ({ icon: L.divIcon({ className: `map-mark ${className}`, html, iconSize: null }), interactive: false, keyboard: false });
/** A number at every kilometre, or at every second or fifth one of a long run. */
const everyKm = (km) => (km <= 12 ? 1 : km <= 25 ? 2 : 5);

/** The route on the streets of OpenStreetMap. `at`: a distance that is pointed at, `part`: a stretch to be stressed. In a file of its own, so that it is loaded only for a run. */
export default function RouteMap({ track, at, part }) {
  const box = useRef(null);
  const [map, setMap] = useState(null);
  const [bare, setBare] = useState(false);

  useEffect(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // One finger moves the page and two move the map, so nobody gets stuck on it while scrolling.
    const touch = window.matchMedia('(pointer: coarse)').matches;
    const m = L.map(box.current, { dragging: !touch, zoomAnimation: !calm, fadeAnimation: !calm, markerZoomAnimation: !calm });
    m.attributionControl.setPrefix(false);
    m.zoomControl.setPosition('topright');
    const line = L.latLngBounds(track.latlng);
    const fit = () => { m.invalidateSize({ animate: false }); m.fitBounds(line, { padding: [28, 28], maxZoom: 17, animate: false }); };
    fit();
    L.tileLayer('/api/map/{z}/{x}/{y}', { maxZoom: 19, attribution: CREDIT }).on('tileerror', () => setBare(true)).on('tileload', () => setBare(false)).addTo(m);
    for (const className of ['route-edge', 'route']) L.polyline(track.latlng, { className, interactive: false }).addTo(m);
    const step = everyKm(track.length / 1000) * 1000;
    for (let d = step; d < track.length - 150; d += step) L.marker(valueAt(track, 'latlng', d), mark('map-km', d / 1000)).addTo(m);
    L.marker(track.latlng[0], mark('map-start')).addTo(m);
    L.marker(track.latlng.at(-1), mark('map-finish')).addTo(m);
    const observer = new ResizeObserver(fit);
    observer.observe(box.current);
    setMap(m);
    return () => { observer.disconnect(); m.remove(); };
  }, [track]);

  useEffect(() => {
    if (!map || at === null) return undefined;
    const here = L.marker(valueAt(track, 'latlng', at), { ...mark('map-here'), zIndexOffset: 1000 }).addTo(map);
    return () => { here.remove(); };
  }, [map, track, at]);

  useEffect(() => {
    if (!map || !part) return undefined;
    const line = L.polyline(routeOf(track, part.from, part.to), { className: 'route-part', interactive: false }).addTo(map);
    return () => { line.remove(); };
  }, [map, track, part]);

  return (
    <>
      <div ref={box} className="street-map" role="region" aria-label="Map of the route" />
      {bare && <p className="map-note">The streets could not be loaded, so this is only the route.</p>}
    </>
  );
}
