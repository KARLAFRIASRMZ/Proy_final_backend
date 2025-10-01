// Base de la API
const apiBase = `${window.location.origin}/api/employees`;

const state = {
  page: 1,
  pageSize: 10,
  q: ""
};

// Helpers DOM
const $  = (sel) => document.querySelector(sel);
const $$ = (sel) => Array.from(document.querySelectorAll(sel));

// ---- Renderizado de tabla y paginación ----
async function list() {
  const url = new URL(apiBase);
  url.searchParams.set("page", state.page);
  url.searchParams.set("pageSize", state.pageSize);
  if (state.q) url.searchParams.set("q", state.q);

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error("No se pudo listar");
    const json = await res.json();
    renderTable(json.data || []);
    renderPager(json.pagination || { page: 1, pageSize: 10, total: 0, totalPages: 1 });

        // 🔹 Actualiza tabla de top salaries
    /* await loadTopSalaries(); */

  } catch (err) {
    alert(err.message || "Error de red");
  }
}

function renderTable(rows) {
  const tbody = $("#tbl tbody");
  tbody.innerHTML = "";

  for (const r of rows) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${r.emp_no}</td>
      <td>${escapeHtml(r.first_name)}</td>
      <td>${escapeHtml(r.last_name)}</td>
      <td>${r.gender}</td>
      <td>${r.birth_date}</td>
      <td>${r.hire_date}</td>
      <td>${r.dept_name}</td>
      <td>${r.salary}</td>
      <td class="actions">
        <button class="edit" data-id="${r.emp_no}">Editar</button>
        <button class="danger delete" data-id="${r.emp_no}">Borrar</button>
      </td>
    `;
    tbody.appendChild(tr);
  }

  // Wire events
  $$("#tbl .edit").forEach((b) => b.addEventListener("click", onEdit));
  $$("#tbl .delete").forEach((b) => b.addEventListener("click", onDelete));
}

function renderPager(p) {
  $("#page-info").textContent = `Página ${p.page} de ${p.totalPages} · ${p.total} registros`;
  $("#prev").disabled = p.page <= 1;
  $("#next").disabled = p.page >= p.totalPages || p.totalPages === 0;
}

// ---- Crear ----
$("#create-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const payload = Object.fromEntries(new FormData(form));

  // Validación mínima
  if (!payload.first_name || !payload.last_name || !payload.gender || !payload.birth_date || !payload.hire_date) {
    alert("Completa todos los campos");
    return;
  }

  try {
    toggleForm(form, true);
    const res = await fetch(apiBase, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const j = await safeJson(res);
      throw new Error(j?.error || "Error creando empleado");
    }
    form.reset();
    // Defaults útiles
    setDefaultDates();
    state.page = 1; // vuelve al inicio para ver el nuevo en la lista
    await list();
    alert("Empleado creado");
  } catch (err) {
    alert(err.message || "Error de red");
  } finally {
    toggleForm(form, false);
  }
});

// ---- Búsqueda ----
$("#btn-search").addEventListener("click", () => {
  state.q = $("#q").value.trim();
  state.page = 1;
  list();
});
$("#q").addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    $("#btn-search").click();
  }
});

// ---- Paginación ----
$("#prev").addEventListener("click", () => {
  state.page = Math.max(1, state.page - 1);
  list();
});
$("#next").addEventListener("click", () => {
  state.page += 1;
  list();
});

// ---- Editar ----
const dlg = $("#edit-dialog");
$("#edit-form").addEventListener("submit", onEditSave);

async function onEdit(e) {
  const id = e.currentTarget.dataset.id;
  try {
    const res = await fetch(`${apiBase}/${id}`);
    if (!res.ok) throw new Error("No se pudo obtener el empleado");
    const emp = await res.json();

    const form = $("#edit-form");
    form.emp_no.value = emp.emp_no;
    form.first_name.value = emp.first_name || "";
    form.last_name.value = emp.last_name || "";
    form.gender.value = emp.gender || "M";
    form.birth_date.value = emp.birth_date || "";
    form.hire_date.value = emp.hire_date || "";

    dlg.showModal();
  } catch (err) {
    alert(err.message || "Error de red");
  }
}

async function onEditSave(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const id = form.emp_no.value;
  const payload = Object.fromEntries(new FormData(form));
  delete payload.emp_no;

  try {
    toggleForm(form, true);
    const res = await fetch(`${apiBase}/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    if (!res.ok) {
      const j = await safeJson(res);
      throw new Error(j?.error || "Error actualizando empleado");
    }
    dlg.close();
    await list();
    alert("Empleado actualizado");
  } catch (err) {
    alert(err.message || "Error de red");
  } finally {
    toggleForm(form, false);
  }
}

// Cerrar con botón cancelar del <dialog>
dlg.addEventListener("click", (e) => {
  const rect = dlg.getBoundingClientRect();
  const inDialog =
    rect.top <= e.clientY && e.clientY <= rect.top + rect.height &&
    rect.left <= e.clientX && e.clientX <= rect.left + rect.width;
  if (!inDialog) dlg.close();
});

// ---- Borrar ----
async function onDelete(e) {
  const id = e.currentTarget.dataset.id;
  if (!confirm(`¿Borrar empleado ${id}?`)) return;

  try {
    const res = await fetch(`${apiBase}/${id}`, { method: "DELETE" });
    if (res.status === 204) {
      await list();
      alert("Empleado borrado");
      return;
    }
    const j = await safeJson(res);
    throw new Error(j?.error || "Error borrando empleado");
  } catch (err) {
    alert(err.message || "Error de red");
  }
}

// ---- Utilidades ----
function toggleForm(form, disabled) {
  $$("input, select, button", form).forEach((el) => (el.disabled = disabled));
}
function escapeHtml(str) {
  return String(str ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
async function safeJson(res) {
  try { return await res.json(); } catch { return null; }
}
function setDefaultDates() {
  const today = new Date().toISOString().slice(0, 10);
  const birth = "1990-01-01";
  const birthInput = document.querySelector('input[name="birth_date"]');
  const hireInput  = document.querySelector('input[name="hire_date"]');
  if (birthInput && !birthInput.value) birthInput.value = birth;
  if (hireInput && !hireInput.value) hireInput.value = today;
}

// ---- Cargar departamentos para el combo ----
async function cargarDepartamentos() {
  try {
    const res = await fetch("/api/departments");
    if (!res.ok) throw new Error("No se pudo cargar los departamentos");
    const departamentos = await res.json();

    const select = document.getElementById("dept_no");
    if (!select) return;

    // Limpiar opciones existentes
    select.innerHTML = '<option value="">-- Selecciona un departamento --</option>';

    // Agregar cada departamento
    departamentos.forEach(d => {
      const option = document.createElement("option");
      option.value = d.dept_no;   // valor interno
      option.text = d.dept_name;  // texto visible
      select.add(option);
    });
  } catch (err) {
    console.error(err);
  }
}


// ---- Init ----
(function init() {
  setDefaultDates();
  list();
  cargarDepartamentos(); // <-- agregamos esta línea
})();

(async function initEnvWidget() {
  const el = document.getElementById('env-widget');
  if (!el) return;

  try {
    el.textContent = 'Detectando…';

    // 1) Zona horaria del navegador
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '—';

    // 2) Conseguir lat/lon: geolocalización → fallback por IP
    let coords;
    try {
      coords = await getPosition(); // puede pedir permiso
    } catch {
      coords = await getLocationByIP(); // respaldo por IP
    }

    // 3) Pedir clima al backend (usa tu OPENWEATHER_API_KEY en .env)
    const w = await getWeather(coords.lat, coords.lon);
    const temp = (w?.weather?.temp != null) ? Math.round(w.weather.temp) : '—';
    const city = w?.place?.name || '';
    const pieces = [tz, `${temp}°C` + (city ? ` (${city})` : '')];

    el.textContent = pieces.join(' · ');
  } catch (err) {
    console.error(err);
    el.textContent = 'TZ/Clima no disponible';
  }
})();

// --- helpers de ubicacion/clima (ligeros) ---
function getPosition() {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) {
      return reject(new Error('Geolocalización no disponible'));
    }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
      err => reject(err),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 300000 }
    );
  });
}

async function getLocationByIP() {
  const r = await fetch('https://ipapi.co/json/');
  if (!r.ok) throw new Error('No se pudo geolocalizar por IP');
  const j = await r.json();
  return { lat: j.latitude, lon: j.longitude };
}

async function getWeather(lat, lon) {
  const u = new URL(`${window.location.origin}/api/weather`);
  u.searchParams.set('lat', lat);
  u.searchParams.set('lon', lon);
  const r = await fetch(u);
  if (!r.ok) throw new Error('Clima no disponible');
  return r.json();
}

async function loadTopSalaries() {
  try {
    const res = await fetch("/api/top-salaries");
    console.log("Hola");
    if (!res.ok) throw new Error('No se pudieron cargar los empleados con mayor salario');
    const data = await res.json();

    const tbody = document.querySelector('#tbl2 tbody');
    tbody.innerHTML = '';

    for (const e of data) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${e.emp_no}</td>
        <td>${escapeHtml(e.first_name)}</td>
        <td>${escapeHtml(e.last_name)}</td>
        <td>${escapeHtml(e.salary)}</td>
      `;
      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error(err);
    alert(err.message);
  }
}

async function loadlowestSalaries() {
  try {
    const res = await fetch("/api/lowest-salaries");
    console.log("Hola");
    if (!res.ok) throw new Error('No se pudieron cargar los empleados con mayor salario');
    const data = await res.json();

    const tbody = document.querySelector('#tbl3 tbody');
    tbody.innerHTML = '';

    for (const e of data) {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${e.emp_no}</td>
        <td>${escapeHtml(e.first_name)}</td>
        <td>${escapeHtml(e.last_name)}</td>
        <td>${escapeHtml(e.salary)}</td>
      `;
      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error(err);
    alert(err.message);
  }
}

loadTopSalaries();
loadlowestSalaries();