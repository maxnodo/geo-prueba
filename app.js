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
  el('result').hidden = true;
  for (const field of document.querySelectorAll('dd, pre, #count')) field.textContent = '';
  message('Se borraron los registros de esta página.');
  el('save').focus();
};
busy(false);
