// Fórmula de Haversine: calcula la distancia en metros entre dos coordenadas.
// NOTA DE SEGURIDAD:
// En este prototipo sin backend corre en el navegador solo para pruebas.
// Al conectar Supabase, esta validación se moverá al servidor (RPC con PostGIS)
// para evitar que alguien falsifique su ubicación desde el navegador.
export function getDistanceMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export const CHECK_IN_RADIUS_METERS = 150;