const el = id => document.getElementById(id);
const records = [];
const message = text => { el('status').textContent = text; };

function file() {
  return new File([JSON.stringify({ version: 1, registros: records }, null, 2)],
    'puntos-' + Date.now() + '.json', {type: 'application/json'});
}

function busy(waiting) {
  for (const control of document.querySelectorAll('button,select')) control.disabled = waiting;
  el('save').textContent = waiting ? 'Buscando ubicación…' : 'Guardar con ubicación';
}

document.querySelector('form').onsubmit = event => {
  event.preventDefault();
  if (!navigator.geolocation) return message('La ubicación no está disponible en este navegador.');
  busy(true);
  message('Esperando la ubicación del dispositivo…');
  navigator.geolocation.getCurrentPosition(({coords, timestamp}) => {
    busy(false);
    const record = {
      entorno: el('environment').value,
      latitud: coords.latitude,
      longitud: coords.longitude,
      precision_m: coords.accuracy,
      fecha_utc: new Date(timestamp).toISOString()
    };
    records.push(record);
    el('lat').textContent = record.latitud.toFixed(6);
    el('lon').textContent = record.longitud.toFixed(6);
    el('accuracy').textContent = record.precision_m.toLocaleString('es') + ' m';
    el('time').textContent = new Date(timestamp).toLocaleTimeString('es');
    document.querySelector('pre').textContent = JSON.stringify(record, null, 2);
    el('count').textContent = 'Registros incluidos en el archivo: ' + records.length;
    el('result').hidden = false;
    message('Ubicación guardada en esta página.');
    document.querySelector('h2').focus();
    plot(record);
    el('share').hidden = !(navigator.share && navigator.canShare?.({files: [file()]}));
  }, error => {
    busy(false);
    message(({
      1: 'Permití el acceso a la ubicación en los ajustes del navegador y del dispositivo.',
      2: 'No se pudo determinar tu ubicación. Revisá la señal e intentá de nuevo.',
      3: 'Se agotó el tiempo de espera. Volvé a intentarlo.'
    }[error.code] || 'Error de ubicación.') + ' No se agregó ningún registro.');
  }, {enableHighAccuracy: true, maximumAge: 0, timeout: 20000});
};

el('download').onclick = () => {
  const data = file();
  const link = document.createElement('a');
  link.href = URL.createObjectURL(data);
  link.download = data.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60000);
};

el('share').onclick = async () => {
  try {
    await navigator.share({files: [file()]});
  } catch (error) {
    message(error.name === 'AbortError' ? 'Envío cancelado.' : 'Descargá el JSON para compartirlo manualmente.');
  }
};

el('clear').onclick = () => {
  records.length = 0;
  map?.remove();
  map = streets = null;
  markers.length = 0;
  el('point').replaceChildren();
  el('mapError').textContent = '';
  el('result').hidden = true;
  for (const field of document.querySelectorAll('dd, pre, #count')) field.textContent = '';
  message('Se borraron los registros de esta página.');
  el('save').focus();
};
busy(false);

let map, streets;
const markers = [];

function toggleStreets() {
  el('mapError').textContent = '';
  if (!map) return;
  if (el('streets').checked) streets.addTo(map);
  else streets.remove();
}
el('streets').onchange = toggleStreets;

function fitPoints() {
  map.fitBounds(markers.map(marker => marker.getLatLng()), {
    paddingTopLeft: [66, 30], paddingBottomRight: [26, 42], maxZoom: 17, animate: false
  });
}
el('fit').onclick = () => {
  map.closePopup();
  fitPoints();
  el('point').value = '';
};
el('point').onchange = () => {
  const marker = markers[Number(el('point').value) - 1];
  if (!marker) return;
  map.setView(marker.getLatLng(), 18, {animate: false});
  marker.openPopup();
  el('point').value = '';
};

function plot(record) {
  if (!window.L) {
    el('mapError').textContent = 'El mapa no se pudo cargar. Podés descargar los registros.';
    return;
  }
  if (!map) {
    map = L.map('map', {maxZoom: 19, scrollWheelZoom: false, zoomAnimation: false});
    map.attributionControl.setPrefix(false);
    map.zoomControl.getContainer().querySelectorAll('a').forEach((a,i) => {
      a.title = i ? 'Alejar' : 'Acercar';
      a.setAttribute('aria-label', a.title);
    });
    L.control.scale({imperial: false, maxWidth: 75}).addTo(map);
    streets = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>'
    }).on('tileerror', () => {
      if (el('streets').checked) el('mapError').textContent = 'No se pudieron cargar todas las calles. Tus puntos siguen disponibles.';
    });
    el('point').add(new Option('Ir a punto…', ''));
    toggleStreets();
  }
  map.closePopup();
  const previous = markers.at(-1);
  if (previous) {
    previous.getElement().classList.remove('latest');
    previous.setZIndexOffset(0);
  }
  const n = records.length;
  const title = 'Punto ' + n;
  const marker = L.marker([record.latitud, record.longitud], {
    title, zIndexOffset: 1000,
    icon: L.divIcon({className: 'pin latest', html: String(n), iconSize: [32,32]})
  }).bindPopup('<strong>' + title + '</strong> · ' + new Date(record.fecha_utc).toLocaleTimeString('es') +
    '<br>Precisión: ' + record.precision_m.toLocaleString('es') + ' m', {maxWidth: 175});
  markers.push(marker);
  fitPoints();
  marker.addTo(map);
  marker.getElement().setAttribute('aria-label', title);
  el('point').add(new Option(title, String(n)));
}
