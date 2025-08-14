// app.js - single page logic
const qs = s => document.querySelector(s);

// Tabs
const tabEntry = qs('#tab-entry'), tabVeh = qs('#tab-vehicle'), tabReport = qs('#tab-report');
const secEntry = qs('#section-entry'), secVeh = qs('#section-vehicle'), secReport = qs('#section-report');

function showSection(section) {
  [secEntry, secVeh, secReport].forEach(s => s.style.display = 'none');
  [tabEntry, tabVeh, tabReport].forEach(t => t.classList.add('inactive'));
  if (section === 'entry') { secEntry.style.display = ''; tabEntry.classList.remove('inactive'); }
  if (section === 'vehicle') { secVeh.style.display = ''; tabVeh.classList.remove('inactive'); }
  if (section === 'report') { secReport.style.display = ''; tabReport.classList.remove('inactive'); }
}
tabEntry.addEventListener('click', ()=> showSection('entry'));
tabVeh.addEventListener('click', ()=> showSection('vehicle'));
tabReport.addEventListener('click', ()=> showSection('report'));

// initial
showSection('entry');

/* ---------------- Entry form ---------------- */
const entryForm = qs('#laborForm');
const entryId = qs('#entryId');
const dateEl = qs('#date');
const labourEl = qs('#labourName');
const motoEl = qs('#motoMal'), gitiEl = qs('#giti'), patiEl = qs('#pati'), moodEl = qs('#mood'), paloEl = qs('#palo');
const calcTotalEl = qs('#calcTotal'), calcGrandEl = qs('#calcGrand');
const resetEntryBtn = qs('#resetEntry');

function num(v){ const n=parseFloat(v); return Number.isFinite(n)? n:0; }
function fmt(n){ return Number(n||0).toFixed(2).replace(/\.00$/,''); }
function updateCalcs(){
  const total = num(motoEl.value)+num(gitiEl.value)+num(patiEl.value)+num(moodEl.value);
  const grand = total + num(paloEl.value);
  calcTotalEl.textContent = fmt(total);
  calcGrandEl.textContent = fmt(grand);
}
[motoEl,gitiEl,patiEl,moodEl,paloEl].forEach(i=>i.addEventListener('input', updateCalcs));
resetEntryBtn.addEventListener('click', resetEntryForm);

function resetEntryForm(){
  entryId.value=''; dateEl.value=new Date().toISOString().slice(0,10);
  labourEl.value=''; motoEl.value=0; gitiEl.value=0; patiEl.value=0; moodEl.value=0; paloEl.value=0;
  updateCalcs();
}
resetEntryForm();

// Save entry
entryForm.addEventListener('submit', async e=>{
  e.preventDefault();
  const payload = {
    date: dateEl.value,
    labourName: labourEl.value.trim(),
    motoMal: num(motoEl.value), giti: num(gitiEl.value), pati: num(patiEl.value), mood: num(moodEl.value), palo: num(paloEl.value)
  };
  try {
    if (entryId.value) {
      const res = await fetch(`/api/entries/${entryId.value}`, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json()).error || 'Update failed');
      alert('Updated');
    } else {
      const res = await fetch('/api/entries', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error((await res.json()).error || 'Save failed');
      alert('Saved');
    }
    await loadRecentEntries();
    await loadLabours();
    resetEntryForm();
  } catch (err) { alert('Error: '+err.message); }
});

/* Recent entries list (small table) */
async function loadRecentEntries(){
  const res = await fetch('/api/entries');
  const rows = await res.json();
  const tbody = qs('#recentEntriesTable tbody');
  tbody.innerHTML = '';
  rows.slice(0,20).forEach(r=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date}</td><td>${escapeHtml(r.labourName)}</td><td>${fmt(r.total)}</td><td>${fmt(r.grandTotal)}</td>
      <td class="row-actions"><button data-id="${r.id}" data-action="edit">Edit</button> <button data-id="${r.id}" data-action="delete">Delete</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', async () => {
      const id = btn.dataset.id, action = btn.dataset.action;
      if (action === 'edit') {
        await loadEntryIntoForm(id);
        showSection('entry');
      } else {
        if (!confirm('Delete this entry?')) return;
        const res = await fetch(`/api/entries/${id}`, { method:'DELETE' });
        if (!res.ok) return alert('Delete failed');
        await loadRecentEntries(); await loadReport(); await loadLabours();
      }
    });
  });
}

async function loadEntryIntoForm(id){
  const res = await fetch(`/api/entries/${id}`);
  if (!res.ok) return alert('Load failed');
  const e = await res.json();
  entryId.value = e.id; dateEl.value = e.date || new Date().toISOString().slice(0,10); labourEl.value = e.labourName || '';
  motoEl.value = e.motoMal ?? 0; gitiEl.value = e.giti ?? 0; patiEl.value = e.pati ?? 0; moodEl.value = e.mood ?? 0; paloEl.value = e.palo ?? 0;
  updateCalcs();
}

/* ---------------- Vehicle section ---------------- */
const vehDate = qs('#vehDate'), vehLabour = qs('#vehLabour'), vehicleNo = qs('#vehicleNo'), vehStatus = qs('#vehStatus'), vehWeight = qs('#vehWeight');
const vehForm = qs('#vehicleForm'), vehReset = qs('#vehReset'), vehTableBody = qs('#vehTable tbody');

function escapeHtml(s){ if (!s) return ''; return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;'); }

// auto format vehicle number AAA 11 BB 1234
vehicleNo.addEventListener('input', function(e){
  let v = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'');
  let out = '';
  if (v.length > 0) out += v.substring(0,2);
  if (v.length > 2) out += ' ' + v.substring(2,4);
  if (v.length > 4) out += ' ' + v.substring(4,6);
  if (v.length > 6) out += ' ' + v.substring(6,10);
  e.target.value = out.trim();
});

vehReset.addEventListener('click', ()=>{
  vehDate.value = new Date().toISOString().slice(0,10);
  vehLabour.value = ''; vehicleNo.value=''; vehStatus.value='Load'; vehWeight.value = 0;
});

vehForm.addEventListener('submit', async e=>{
  e.preventDefault();
  const payload = {
    date: vehDate.value,
    labourName: vehLabour.value,
    vehicleNo: vehicleNo.value.trim().toUpperCase(),
    status: vehStatus.value,
    weight: parseFloat(vehWeight.value) || 0
  };
  try {
    const res = await fetch('/api/vehicles', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Save failed');
    alert('Vehicle saved');
    loadVehicleList();
    vehReset.click();
  } catch (err) { alert('Error: '+err.message); }
});

async function loadLabours(){
  const res = await fetch('/api/labours');
  const list = await res.json();
  vehLabour.innerHTML = `<option value="">-- select labour --</option>` + list.map(l => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('');
  // set labour list also for quick selection in other areas if needed
}

async function loadVehicleList(){
  const res = await fetch('/api/vehicles');
  const rows = await res.json();
  vehTableBody.innerHTML = '';
  rows.slice(0,50).forEach(r=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date}</td><td>${escapeHtml(r.labourName)}</td><td>${escapeHtml(r.vehicleNo)}</td><td>${escapeHtml(r.status)}</td><td>${fmt(r.weight)}</td>
      <td><button data-id="${r.id}" class="row-del">Delete</button></td>`;
    vehTableBody.appendChild(tr);
  });
  vehTableBody.querySelectorAll('button.row-del').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const id = btn.dataset.id;
      if (!confirm('Delete vehicle record?')) return;
      const res = await fetch(`/api/vehicles/${id}`, { method:'DELETE' });
      if (!res.ok) return alert('Delete failed');
      loadVehicleList(); loadReport();
    });
  });
}

/* ---------------- Report section ---------------- */
const filterLabour = qs('#filterLabour'), filterMonth = qs('#filterMonth'), btnApply = qs('#btnApply'), btnClear = qs('#btnClear');
const reportEntriesTbody = qs('#reportEntriesTable tbody'), reportVehiclesTbody = qs('#reportVehiclesTable tbody');

btnApply.addEventListener('click', loadReport);
btnClear.addEventListener('click', ()=>{
  filterLabour.value=''; filterMonth.value=''; loadReport();
});

qs('#exportLabCsv').addEventListener('click', ()=>{
  const p = new URLSearchParams();
  if (filterLabour.value.trim()) p.set('labour', filterLabour.value.trim());
  if (filterMonth.value) p.set('month', filterMonth.value);
  window.open('/api/entries.csv?' + p.toString(), '_blank');
});
qs('#exportVehCsv').addEventListener('click', ()=>{
  const p = new URLSearchParams();
  if (filterLabour.value.trim()) p.set('labour', filterLabour.value.trim());
  if (filterMonth.value) p.set('month', filterMonth.value);
  window.open('/api/vehicles.csv?' + p.toString(), '_blank');
});

async function loadReport(){
  const params = new URLSearchParams();
  if (filterLabour.value.trim()) params.set('labour', filterLabour.value.trim());
  if (filterMonth.value) params.set('month', filterMonth.value);
  const res = await fetch('/api/entries' + (params.toString()? ('?' + params.toString()) : ''));
  const rows = await res.json();
  renderReportEntries(rows);

  const vres = await fetch('/api/vehicles' + (params.toString()? ('?' + params.toString()) : ''));
  const vrows = await vres.json();
  renderReportVehicles(vrows);
}

function renderReportEntries(rows){
  reportEntriesTbody.innerHTML = '';
  let sums = { moto:0,giti:0,pati:0,mood:0,palo:0,total:0,grand:0 };
  rows.forEach(r=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date}</td><td>${escapeHtml(r.labourName)}</td><td>${fmt(r.motoMal)}</td><td>${fmt(r.giti)}</td><td>${fmt(r.pati)}</td><td>${fmt(r.mood)}</td><td>${fmt(r.palo)}</td><td>${fmt(r.total)}</td><td>${fmt(r.grandTotal)}</td>
      <td><button data-id="${r.id}" data-action="edit">Edit</button> <button data-id="${r.id}" data-action="delete">Delete</button></td>`;
    reportEntriesTbody.appendChild(tr);
    sums.moto += Number(r.motoMal||0); sums.giti += Number(r.giti||0); sums.pati += Number(r.pati||0); sums.mood += Number(r.mood||0);
    sums.palo += Number(r.palo||0); sums.total += Number(r.total||0); sums.grand += Number(r.grandTotal||0);
  });
  qs('#sumMoto').textContent = fmt(sums.moto);
  qs('#sumGiti').textContent = fmt(sums.giti);
  qs('#sumPati').textContent = fmt(sums.pati);
  qs('#sumMood').textContent = fmt(sums.mood);
  qs('#sumPalo').textContent = fmt(sums.palo);
  qs('#sumTotal').textContent = fmt(sums.total);
  qs('#sumGrand').textContent = fmt(sums.grand);

  // attach actions
  reportEntriesTbody.querySelectorAll('button').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const id = btn.dataset.id, action = btn.dataset.action;
      if (action === 'edit') {
        await loadEntryIntoForm(id);
        showSection('entry');
      } else {
        if (!confirm('Delete this entry?')) return;
        const res = await fetch(`/api/entries/${id}`, { method:'DELETE' });
        if (!res.ok) return alert('Delete failed');
        loadReport(); loadRecentEntries(); loadLabours();
      }
    });
  });
}

function renderReportVehicles(rows){
  reportVehiclesTbody.innerHTML = '';
  rows.forEach(r=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${r.date}</td><td>${escapeHtml(r.vehicleNo)}</td><td>${escapeHtml(r.status)}</td><td>${fmt(r.weight)}</td><td>${escapeHtml(r.notes || '')}</td>
      <td><button data-id="${r.id}" class="veh-del">Delete</button></td>`;
    reportVehiclesTbody.appendChild(tr);
  });
  reportVehiclesTbody.querySelectorAll('button.veh-del').forEach(btn=>{
    btn.addEventListener('click', async ()=>{
      const id = btn.dataset.id;
      if (!confirm('Delete vehicle record?')) return;
      const res = await fetch(`/api/vehicles/${id}`, { method:'DELETE' });
      if (!res.ok) return alert('Delete failed');
      loadReport(); loadVehicleList();
    });
  });
}

/* ---------------- startup ---------------- */
(async function init(){
  dateEl.value = new Date().toISOString().slice(0,10);
  vehDate.value = new Date().toISOString().slice(0,10);
  await loadRecentEntries();
  await loadLabours();
  await loadVehicleList();
  await loadReport();
})();
