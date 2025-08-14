import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, push, set, onValue, remove } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

// Firebase config
const firebaseConfig = {
  apiKey: "AIzaSyBeZP5r0iz3bdn_T9sz9NaOZRsksgXfSSY",
  authDomain: "charcoal-management.firebaseapp.com",
  databaseURL: "https://charcoal-management-default-rtdb.firebaseio.com",
  projectId: "charcoal-management",
  storageBucket: "charcoal-management.firebasestorage.app",
  messagingSenderId: "378702999288",
  appId: "1:378702999288:web:18374bc06ce877a5c3150d"
};
const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

// Global state
let laborData = [];
let vehicleData = [];
let currentUser = null;
const USERS = [
  { name: "admin", pass: "Yash@3670", role: "admin" },
  { name: "balaji", pass: "balaji", role: "balaji" },
  // You can add client users here
];

// Elements
const loginSection = document.getElementById("login-section");
const header = document.getElementById("header");
const sidebar = document.getElementById("sidebar");
const menuList = document.getElementById("menu-list");
const mainContent = document.getElementById("main-content");

// Sidebar toggle
document.getElementById("toggle-nav").onclick = () => {
  sidebar.classList.toggle("active");
};

// Logout
document.getElementById("logout-btn").onclick = () => {
  currentUser = null;
  header.style.display = "none";
  sidebar.style.display = "none";
  loginSection.style.display = "flex";
};

// Login
document.getElementById("login-btn").onclick = () => {
  const u = document.getElementById("username").value.trim();
  const p = document.getElementById("password").value.trim();
  const found = USERS.find(user => user.name === u && user.pass === p);
  if (found) {
    currentUser = found;
    loginSection.style.display = "none";
    header.style.display = "flex";
    sidebar.style.display = "block";
    renderMenu();
    loadData();
  } else {
    alert("Invalid credentials");
  }
};

// Load Firebase data
function loadData() {
  onValue(ref(db, "laborData"), snap => {
    laborData = snap.val() ? Object.values(snap.val()) : [];
    if (currentUser.role === "admin") renderReport();
  });
  onValue(ref(db, "vehicleData"), snap => {
    vehicleData = snap.val() ? Object.values(snap.val()) : [];
  });
}

// Menu based on role
function renderMenu() {
  menuList.innerHTML = "";
  if (currentUser.role === "admin") {
    addMenuItem("Labor Entry", renderLaborEntry);
    addMenuItem("Vehicle Entry", renderVehicleEntry);
    addMenuItem("Reports", renderReport);
  }
  if (currentUser.role === "balaji") {
    addMenuItem("Reports", renderReport);
  }
}
function addMenuItem(name, action) {
  const li = document.createElement("li");
  li.textContent = name;
  li.onclick = () => {
    sidebar.classList.remove("active");
    action();
  };
  menuList.appendChild(li);
}

// Labor Entry
function renderLaborEntry() {
  mainContent.innerHTML = `
    <div class="card">
      <h2>Labor Entry</h2>
      <form id="labor-form">
        <input name="name" placeholder="Labor Name" required>
        <input type="date" name="date" required>
        <input type="number" name="palo" placeholder="Palo" required>
        <input type="number" name="total" placeholder="Total" required>
        <button type="submit">Add</button>
      </form>
    </div>
  `;
  document.getElementById("labor-form").onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    push(ref(db, "laborData"), {
      name: f.name.value,
      date: f.date.value,
      palo: f.palo.value,
      total: f.total.value
    });
    f.reset();
  };
}

// Vehicle Entry
function renderVehicleEntry() {
  const laborNames = [...new Set(laborData.map(l => l.name))];
  mainContent.innerHTML = `
    <div class="card">
      <h2>Vehicle Entry</h2>
      <form id="vehicle-form">
        <select name="name" required>
          ${laborNames.map(n => `<option>${n}</option>`).join("")}
        </select>
        <input type="date" name="date" required>
        <input type="text" name="vehicleno" placeholder="Vehicle No" required>
        <select name="status">
          <option>Load</option>
          <option>Unload</option>
        </select>
        <input type="number" name="weight" placeholder="Weight" required>
        <button type="submit">Add Vehicle</button>
      </form>
    </div>
  `;
  document.getElementById("vehicle-form").onsubmit = e => {
    e.preventDefault();
    const f = e.target;
    push(ref(db, "vehicleData"), {
      name: f.name.value,
      date: f.date.value,
      vehicleno: f.vehicleno.value,
      status: f.status.value,
      weight: f.weight.value
    });
    f.reset();
  };
}

// Reports
function renderReport() {
  const names = ["All Labors", ...new Set(laborData.map(l => l.name))];
  mainContent.innerHTML = `
    <div class="card">
      <h2>Reports</h2>
      <select id="report-select">
        ${names.map(n => `<option>${n}</option>`).join("")}
      </select>
      <div id="labor-report"></div>
      <div id="vehicle-report"></div>
    </div>
  `;
  document.getElementById("report-select").onchange = () => {
    const val = document.getElementById("report-select").value;
    renderReportTables(val === "All Labors" ? null : val);
  };
  renderReportTables();
}

function renderReportTables(nameFilter=null) {
  const filteredLabor = laborData.filter(r => !nameFilter || r.name === nameFilter);
  const filteredVehicle = vehicleData.filter(v => !nameFilter || v.name === nameFilter);
  document.getElementById("labor-report").innerHTML = renderLaborTable(filteredLabor);
  document.getElementById("vehicle-report").innerHTML = renderVehicleTable(filteredVehicle);
}

function renderLaborTable(data) {
  if (!data.length) return "<p>No labor data</p>";
  let totalPalo = 0, totalTotal = 0;
  let html = `<div class="table-container"><table><thead><tr>
      <th>Name</th><th>Date</th><th>Palo</th><th>Total</th>
    </tr></thead><tbody>`;
  data.forEach(r => {
    totalPalo += +r.palo;
    totalTotal += +r.total;
    html += `<tr><td>${r.name}</td><td>${r.date}</td><td>${r.palo}</td><td>${r.total}</td></tr>`;
  });
  html += `</tbody><tfoot><tr><td colspan="2">Total</td><td>${totalPalo}</td><td>${totalTotal}</td></tr></tfoot></table></div>`;
  return html;
}

function renderVehicleTable(data) {
  if (!data.length) return "<p>No vehicle data</p>";
  let totalWeight = 0;
  let html = `<div class="table-container"><table><thead><tr>
      <th>Name</th><th>Date</th><th>Vehicle No</th><th>Status</th><th>Weight</th>
    </tr></thead><tbody>`;
  data.forEach(r => {
    totalWeight += +r.weight;
    html += `<tr><td>${r.name}</td><td>${r.date}</td><td>${r.vehicleno}</td><td>${r.status}</td><td>${r.weight}</td></tr>`;
  });
  html += `</tbody><tfoot><tr><td colspan="4">Total Weight</td><td>${totalWeight}</td></tr></tfoot></table></div>`;
  return html;
}
