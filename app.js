const $ = id => document.getElementById(id);
let db, editing = null, map = null, marker = null, searchTimer = null, searchAbort = null;
let reverseTimer = null, lastGeocode = 0;

const fields = ["street","city","state","postal","country","code","name","lat","lng","notes"];

function say(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("DeliveryAccess", 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("places"))
        request.result.createObjectStore("places", { keyPath: "code" });
    };
    request.onsuccess = () => { db = request.result; resolve(); };
    request.onerror = () => reject(request.error);
  });
}

function all() {
  return new Promise((resolve, reject) => {
    const request = db.transaction("places").objectStore("places").getAll();
    request.onsuccess = () => resolve(request.result.sort((a,b) => String(a.code).localeCompare(String(b.code))));
    request.onerror = () => reject(request.error);
  });
}

function saveRow(row) {
  return new Promise((resolve, reject) => {
    const request = db.transaction("places","readwrite").objectStore("places").put(row);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function removeRow(code) {
  return new Promise((resolve, reject) => {
    const request = db.transaction("places","readwrite").objectStore("places").delete(code);
    request.onsuccess = resolve;
    request.onerror = () => reject(request.error);
  });
}

function switchTab(id) {
  document.querySelectorAll(".tab").forEach(button =>
    button.classList.toggle("active", button.dataset.tab === id));
  document.querySelectorAll(".tab-panel").forEach(panel =>
    panel.classList.toggle("hidden", panel.id !== id));
  if (id === "editor") {
    initMap();
    setTimeout(() => { if (map) map.invalidateSize(); }, 150);
  }
}

document.querySelectorAll(".tab").forEach(button => {
  button.addEventListener("click", () => {
    if (button.dataset.tab === "editor" && !editing) resetForm();
    switchTab(button.dataset.tab);
  });
});

function fullAddress(row) {
  return [row.street,row.city,row.state,row.postal,row.country].filter(Boolean).join(", ") || row.address || "";
}

function resetForm() {
  editing = null;
  fields.forEach(key => { $(key).value = ""; });
  $("address").value = "";
  $("editorTitle").textContent = "Agregar ubicación";
  $("suggestions").classList.add("hidden");
  $("mapHint").textContent = "Busca una dirección y selecciona una sugerencia. También puedes mover el marcador.";
  if (marker && map) { map.removeLayer(marker); marker = null; }
  if (map) map.setView([37.8,-122.2],9);
}

function formData() {
  const row = {
    code: $("code").value.trim().toUpperCase(),
    name: $("name").value.trim(),
    street: $("street").value.trim(),
    city: $("city").value.trim(),
    state: $("state").value.trim(),
    postal: $("postal").value.trim(),
    country: $("country").value.trim(),
    lat: $("lat").value.trim(),
    lng: $("lng").value.trim(),
    notes: $("notes").value.trim(),
    updatedAt: new Date().toISOString()
  };
  row.address = fullAddress(row);
  return row;
}

async function render() {
  const rows = await all();
  const query = $("search").value.trim().toLowerCase();
  const filtered = rows.filter(row =>
    [row.code,row.name,row.address,row.city,row.state,row.postal].join(" ").toLowerCase().includes(query));
  $("count").textContent = `${filtered.length} de ${rows.length} ubicaciones`;
  $("list").innerHTML = "";

  if (!filtered.length) {
    $("list").innerHTML = '<div class="empty">Todavía no hay ubicaciones. Usa «Agregar» o importa tu archivo de Excel.</div>';
    return;
  }

  filtered.forEach(row => {
    const card = document.createElement("article");
    card.className = "entry";
    const head = document.createElement("div");
    head.className = "entry-head";
    const title = document.createElement("strong");
    title.textContent = row.code + (row.name ? " · " + row.name : "");
    head.append(title);
    card.append(head);

    const address = document.createElement("p");
    address.textContent = row.address || fullAddress(row);
    card.append(address);

    if (row.notes) {
      const notes = document.createElement("p");
      notes.textContent = "Notas: " + row.notes;
      card.append(notes);
    }

    const actions = document.createElement("div");
    actions.className = "actions";

    const editButton = document.createElement("button");
    editButton.className = "secondary";
    editButton.textContent = "Editar";
    editButton.onclick = () => loadForEdit(row);

    const mapButton = document.createElement("button");
    mapButton.className = "primary";
    mapButton.textContent = "Ver mapa / navegar";
    mapButton.onclick = () => {
      const url = row.lat && row.lng
        ? `https://www.openstreetmap.org/?mlat=${encodeURIComponent(row.lat)}&mlon=${encodeURIComponent(row.lng)}#map=17/${row.lat}/${row.lng}`
        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(row.address || fullAddress(row))}`;
      window.open(url,"_blank","noopener");
    };

    const deleteButton = document.createElement("button");
    deleteButton.className = "secondary";
    deleteButton.textContent = "Borrar";
    deleteButton.onclick = async () => {
      if (confirm(`¿Borrar ${row.code}?`)) {
        await removeRow(row.code);
        await render();
        say("Ubicación eliminada");
      }
    };

    actions.append(editButton,mapButton,deleteButton);
    card.append(actions);
    $("list").append(card);
  });
}

function loadForEdit(row) {
  editing = row.code;
  $("street").value = row.street || row.address || "";
  ["city","state","postal","country","code","name","lat","lng","notes"].forEach(key => {
    $(key).value = row[key] || "";
  });
  $("address").value = row.address || fullAddress(row);
  $("editorTitle").textContent = "Editar " + row.code;
  switchTab("editor");
  if (row.lat && row.lng) setPin(Number(row.lat),Number(row.lng),false);
}

function initMap() {
  if (map || !window.L) return;
  map = L.map("map").setView([37.8,-122.2],9);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom:19,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);
  map.on("click", event => setPin(event.latlng.lat,event.latlng.lng,true));
}

function setPin(lat,lng,reverse=true) {
  initMap();
  if (!map) return;
  const point = [lat,lng];
  if (!marker) marker = L.marker(point,{draggable:true}).addTo(map);
  else marker.setLatLng(point);
  marker.off("dragend").on("dragend",() => {
    const position = marker.getLatLng();
    setPin(position.lat,position.lng,true);
  });
  $("lat").value = Number(lat).toFixed(6);
  $("lng").value = Number(lng).toFixed(6);
  map.setView(point,17);
  if (reverse) reverseLookup(lat,lng);
}

function applyAddress(item) {
  const a = item.address || {};
  $("street").value = [a.house_number,a.road || a.pedestrian || a.footway || a.path].filter(Boolean).join(" ") || item.display_name.split(",")[0] || "";
  $("city").value = a.city || a.town || a.village || a.municipality || a.suburb || "";
  $("state").value = a.state || a.region || "";
  $("postal").value = a.postcode || "";
  $("country").value = a.country || "";
  $("address").value = item.display_name || "";
  $("mapHint").textContent = "Ubicación encontrada. Puedes mover el marcador para ajustar el punto exacto.";
  setPin(Number(item.lat),Number(item.lon),false);
  $("suggestions").classList.add("hidden");
}

async function lookupAddress(query) {
  if (!navigator.onLine) throw new Error("Conéctate a Internet para buscar direcciones.");
  if (searchAbort) searchAbort.abort();
  searchAbort = new AbortController();
  const url = "https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&q=" + encodeURIComponent(query);
  const response = await fetch(url,{signal:searchAbort.signal,headers:{"Accept-Language":"es,en"}});
  if (!response.ok) throw new Error("No se pudo consultar el mapa.");
  return response.json();
}

$("address").addEventListener("input",() => {
  clearTimeout(searchTimer);
  const query = $("address").value.trim();
  if (query.length < 4) { $("suggestions").classList.add("hidden"); return; }

  searchTimer = setTimeout(async () => {
    try {
      const results = await lookupAddress(query);
      const box = $("suggestions");
      box.innerHTML = "";
      if (!results.length) {
        const empty = document.createElement("div");
        empty.className = "suggestion";
        empty.textContent = "No se encontraron coincidencias.";
        box.append(empty);
      } else {
        results.forEach(item => {
          const option = document.createElement("div");
          option.className = "suggestion";
          option.textContent = item.display_name;
          option.addEventListener("click",() => applyAddress(item));
          box.append(option);
        });
      }
      box.classList.remove("hidden");
    } catch (error) {
      if (error.name !== "AbortError") say(error.message);
    }
  },650);
});

document.addEventListener("click",event => {
  if (!event.target.closest(".autocomplete")) $("suggestions").classList.add("hidden");
});

async function reverseLookup(lat,lng) {
  if (!navigator.onLine) {
    $("mapHint").textContent = "Pin guardado. Conéctate para completar los campos desde el mapa.";
    return;
  }
  clearTimeout(reverseTimer);
  reverseTimer = setTimeout(async () => {
    try {
      const wait = Math.max(0,1100 - (Date.now()-lastGeocode));
      await new Promise(resolve => setTimeout(resolve,wait));
      lastGeocode = Date.now();
      const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,{headers:{"Accept-Language":"es,en"}});
      if (!response.ok) throw new Error("Geocodificación no disponible");
      const item = await response.json();
      if (!item.address) return;
      const a = item.address;
      $("street").value = [a.house_number,a.road || a.pedestrian || a.path].filter(Boolean).join(" ") || $("street").value;
      $("city").value = a.city || a.town || a.village || a.municipality || a.suburb || $("city").value;
      $("state").value = a.state || a.region || $("state").value;
      $("postal").value = a.postcode || $("postal").value;
      $("country").value = a.country || $("country").value;
      $("address").value = item.display_name || fullAddress(formData());
      $("mapHint").textContent = "Campos completados desde el punto seleccionado. Verifica el número y los detalles antes de guardar.";
    } catch (_) {
      $("mapHint").textContent = "No se pudieron completar los campos automáticamente. Puedes escribirlos manualmente.";
    }
  },500);
}

$("useMyLocation").onclick = () => {
  if (!navigator.geolocation) return say("Este dispositivo no permite obtener la ubicación.");
  navigator.geolocation.getCurrentPosition(
    position => setPin(position.coords.latitude,position.coords.longitude,true),
    () => say("No se pudo obtener tu ubicación."),
    {enableHighAccuracy:true,timeout:12000}
  );
};

$("save").onclick = async () => {
  try {
    const row = formData();
    if (!row.code || (!row.street && !row.city && !row.address))
      return say("Completa el código y selecciona una dirección.");
    if (!/^[A-Z0-9_-]{2,30}$/.test(row.code))
      return say("Código inválido. Usa letras, números o guiones.");
    const rows = await all();
    if (rows.some(item => item.code === row.code && item.code !== editing))
      return say("Ese código ya existe.");
    if ((row.lat && !row.lng) || (!row.lat && row.lng))
      return say("Faltan las coordenadas.");
    if (row.lat && (!Number.isFinite(Number(row.lat)) || Math.abs(Number(row.lat)) > 90 ||
                    !Number.isFinite(Number(row.lng)) || Math.abs(Number(row.lng)) > 180))
      return say("Coordenadas inválidas.");

    await saveRow(row);
    resetForm();
    await render();
    switchTab("places");
    say("Ubicación guardada en este dispositivo");
  } catch (error) {
    say("No se pudo guardar. Comprueba el almacenamiento del navegador.");
  }
};

$("cancel").onclick = () => { resetForm(); switchTab("places"); };
$("newLocation").onclick = resetForm;
$("search").oninput = () => render().catch(() => say("No se pudo actualizar la lista."));

function csv(value) { return '"' + String(value ?? "").replace(/"/g,'""') + '"'; }
function download(data,name,type) {
  const url = URL.createObjectURL(new Blob([data],{type}));
  const link = document.createElement("a");
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

$("export").onclick = async () => {
  const rows = await all();
  const headings = ["Codigo","Nombre","Direccion","Ciudad","Estado","CodigoPostal","Pais","Latitud","Longitud","Notas"];
  const data = [headings,...rows.map(row => [row.code,row.name,row.address,row.city,row.state,row.postal,row.country,row.lat,row.lng,row.notes])]
    .map(line => line.map(csv).join(",")).join("\r\n");
  download("\ufeff"+data,"delivery-access.csv","text/csv;charset=utf-8");
};

$("backupJson").onclick = async () => {
  download(JSON.stringify(await all(),null,2),"delivery-access-respaldo.json","application/json");
};

$("file").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    let rows;
    if (file.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(await file.text());
      rows = Array.isArray(parsed) ? parsed : parsed.locations || [];
    } else {
      if (!window.XLSX) throw new Error("No se pudo cargar el lector Excel. Comprueba tu conexión.");
      const workbook = file.name.toLowerCase().endsWith(".csv")
        ? XLSX.read(await file.text(),{type:"string"})
        : XLSX.read(await file.arrayBuffer());
      rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]],{defval:""});
    }

    let imported = 0;
    for (const source of rows) {
      const normalized = {};
      Object.entries(source).forEach(([key,value]) => {
        normalized[key.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z]/g,"")] = value;
      });
      const row = {
        code:String(normalized.codigo || normalized.code || "").trim().toUpperCase(),
        name:String(normalized.nombre || normalized.name || ""),
        street:String(normalized.direccion || normalized.street || ""),
        address:String(normalized.direccioncompleta || normalized.address || normalized.direccion || ""),
        city:String(normalized.ciudad || normalized.city || ""),
        state:String(normalized.estado || normalized.state || ""),
        postal:String(normalized.codigopostal || normalized.zip || normalized.postal || ""),
        country:String(normalized.pais || normalized.country || ""),
        lat:String(normalized.latitud || normalized.lat || ""),
        lng:String(normalized.longitud || normalized.lng || ""),
        notes:String(normalized.notas || normalized.notes || "")
      };
      if (row.code && (row.address || row.street || row.city)) {
        row.address = row.address || fullAddress(row);
        await saveRow(row);
        imported++;
      }
    }
    await render();
    say("Importadas o actualizadas: " + imported);
  } catch (error) {
    say(error.message || "No se pudo importar el archivo.");
  }
  event.target.value = "";
};

addEventListener("online",() => say("Conexión restablecida"));
addEventListener("offline",() => say("Sin Internet: tus ubicaciones guardadas siguen disponibles"));

(async () => {
  try {
    await openDB();
    await render();
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }
    if (!navigator.onLine) say("Sin Internet: directorio local disponible");
  } catch (error) {
    console.error(error);
    say("No se pudo abrir el almacenamiento local.");
  }
})();
