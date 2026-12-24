export function getAttributeIcon(attribute) {
  const text = attribute.toLowerCase();
  if (text.includes('pasto')) return 'grass';
  if (text.includes('piso') || text.includes('cemento')) return 'grid_on';
  if (text.includes('alumbrado') || text.includes('luz')) return 'lightbulb';
  if (text.includes('porter')) return 'sports_soccer';
  if (text.includes('aro')) return 'sports_basketball';
  if (text.includes('libre') || text.includes('acceso')) return 'lock_open';
  return 'check_circle';
}

export function getStatusMeta(status) {
  switch (status) {
    case 'Se arma reta':
      return { icon: 'local_fire_department', tone: 'active' };
    case 'Hay fila de equipos':
      return { icon: 'groups', tone: 'busy' };
    case 'Piso mojado':
      return { icon: 'water_drop', tone: 'warn' };
    case 'Sin luz':
      return { icon: 'dark_mode', tone: 'warn' };
    default:
      return { icon: 'schedule', tone: 'calm' };
  }
}

export function getDirectionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}