/* =======================================================
   SKYLINE — Weather App (Frontend)
   -------------------------------------------------------
   This file no longer talks to OpenWeatherMap directly.
   It calls OUR OWN backend (server.js), which holds the
   secret API key and talks to OpenWeatherMap on our behalf.
   ======================================================= */

const BASE_URL = "/api"; // our own backend, see backend/server.js

// ---------- DOM references ----------
const searchForm   = document.getElementById("searchForm");
const cityInput    = document.getElementById("cityInput");
const locateBtn    = document.getElementById("locateBtn");
const unitToggle   = document.getElementById("unitToggle");
const themeToggle  = document.getElementById("themeToggle");
const statusBox    = document.getElementById("status");
const nowCard      = document.getElementById("nowCard");
const forecastSection = document.getElementById("forecastSection");
const forecastRow  = document.getElementById("forecastRow");
const recentBox    = document.getElementById("recent");
const skyEl        = document.getElementById("sky");
const cloudsEl     = document.getElementById("clouds");
const rainEl       = document.getElementById("rain");
const celestialEl  = document.getElementById("celestial");

// ---------- App state ----------
let unit = localStorage.getItem("skyline_unit") || "metric"; // metric = Celsius, imperial = Fahrenheit
let lastData = null; // remembers last successful fetch so unit toggle can re-render without a new API call

// ---------- Init ----------
document.addEventListener("DOMContentLoaded", async () => {
  applyTheme(localStorage.getItem("skyline_theme") || "light");
  unitToggle.textContent = unit === "metric" ? "°C" : "°F";
  spawnClouds();
  await loadRecentFromServer();

  const lastCity = localStorage.getItem("skyline_last_city");
  if (lastCity) fetchByCity(lastCity);
});

// ---------- Search form ----------
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const city = cityInput.value.trim();
  if (!city) return;
  fetchByCity(city);
  cityInput.value = "";
});

// ---------- Geolocation ----------
locateBtn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    showStatus("Geolocation isn't supported by your browser.");
    return;
  }
  showStatus("Finding your location…");
  navigator.geolocation.getCurrentPosition(
    (pos) => fetchByCoords(pos.coords.latitude, pos.coords.longitude),
    () => showStatus("Couldn't access your location. Try searching a city instead.")
  );
});

// ---------- Unit toggle (Celsius / Fahrenheit) ----------
unitToggle.addEventListener("click", () => {
  unit = unit === "metric" ? "imperial" : "metric";
  localStorage.setItem("skyline_unit", unit);
  unitToggle.textContent = unit === "metric" ? "°C" : "°F";
  if (lastData) {
    // Re-fetch so figures come straight from the API in the new unit
    fetchByCity(lastData.name);
  }
});

// ---------- Theme toggle ----------
themeToggle.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  applyTheme(current === "dark" ? "light" : "dark");
});

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggle.textContent = theme === "dark" ? "☀" : "☾";
  localStorage.setItem("skyline_theme", theme);
}

// ---------- Fetch helpers (calls OUR backend, not OpenWeatherMap directly) ----------
async function fetchByCity(city) {
  showStatus(`Looking up ${city}…`);
  try {
    const current = await getJSON(`${BASE_URL}/weather?city=${encodeURIComponent(city)}&units=${unit}`);
    const forecast = await getJSON(`${BASE_URL}/forecast?city=${encodeURIComponent(city)}&units=${unit}`);
    handleSuccess(current, forecast);
  } catch (err) {
    handleError(err);
  }
}

async function fetchByCoords(lat, lon) {
  try {
    const current = await getJSON(`${BASE_URL}/weather/coords?lat=${lat}&lon=${lon}&units=${unit}`);
    const forecast = await getJSON(`${BASE_URL}/forecast/coords?lat=${lat}&lon=${lon}&units=${unit}`);
    handleSuccess(current, forecast);
  } catch (err) {
    handleError(err);
  }
}

async function getJSON(url) {
  const res = await fetch(url);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(body.error || "Something went wrong fetching the weather.");
  }
  return body;
}

function handleSuccess(current, forecast) {
  lastData = current;
  hideStatus();
  renderNow(current);
  renderForecast(forecast);
  updateSky(current);
  saveRecent(current.name);
  localStorage.setItem("skyline_last_city", current.name);
}

function handleError(err) {
  console.error(err);
  nowCard.hidden = true;
  forecastSection.hidden = true;
  showStatus(err.message || "Couldn't fetch weather right now.");
}

// ---------- Rendering ----------
function renderNow(data) {
  nowCard.hidden = false;
  const unitLabel = unit === "metric" ? "°C" : "°F";
  const windUnit = unit === "metric" ? "km/h" : "mph";
  const windSpeed = unit === "metric" ? Math.round(data.wind.speed * 3.6) : Math.round(data.wind.speed);

  document.getElementById("place").textContent = `${data.name}, ${data.sys.country}`;
  document.getElementById("datetime").textContent = new Date().toLocaleString(undefined, {
    weekday: "long", hour: "2-digit", minute: "2-digit"
  });
  document.getElementById("condition").textContent = data.weather[0].description;
  document.getElementById("conditionIcon").textContent = iconFor(data.weather[0].main);
  document.getElementById("temp").textContent = `${Math.round(data.main.temp)}${unitLabel}`;
  document.getElementById("feels").textContent = `Feels like ${Math.round(data.main.feels_like)}${unitLabel}`;

  document.getElementById("humidity").textContent = `${data.main.humidity}%`;
  document.getElementById("wind").textContent = `${windSpeed} ${windUnit}`;
  document.getElementById("pressure").textContent = `${data.main.pressure} hPa`;
  document.getElementById("visibility").textContent = `${(data.visibility / 1000).toFixed(1)} km`;
  document.getElementById("sunrise").textContent = formatTime(data.sys.sunrise, data.timezone);
  document.getElementById("sunset").textContent = formatTime(data.sys.sunset, data.timezone);
}

function renderForecast(forecast) {
  // OpenWeatherMap's free forecast endpoint returns data every 3 hours.
  // Pick the reading closest to midday for each of the next 5 days.
  const byDay = {};
  forecast.list.forEach((entry) => {
    const date = entry.dt_txt.split(" ")[0];
    const hour = entry.dt_txt.split(" ")[1];
    if (!byDay[date] || hour === "12:00:00") byDay[date] = entry;
  });

  const days = Object.values(byDay).slice(0, 5);
  forecastRow.innerHTML = "";
  const unitLabel = unit === "metric" ? "°C" : "°F";

  days.forEach((entry) => {
    const day = document.createElement("div");
    day.className = "forecast-day";
    day.innerHTML = `
      <p class="fd-name">${new Date(entry.dt_txt).toLocaleDateString(undefined, { weekday: "short" })}</p>
      <p class="fd-icon">${iconFor(entry.weather[0].main)}</p>
      <p class="fd-temp">${Math.round(entry.main.temp)}${unitLabel}</p>
    `;
    forecastRow.appendChild(day);
  });

  forecastSection.hidden = false;
}

function iconFor(main) {
  const map = {
    Clear: "☀️", Clouds: "☁️", Rain: "🌧️", Drizzle: "🌦️",
    Thunderstorm: "⛈️", Snow: "❄️", Mist: "🌫️", Fog: "🌫️", Haze: "🌫️"
  };
  return map[main] || "🌡️";
}

function formatTime(unixSeconds, tzOffsetSeconds) {
  const d = new Date((unixSeconds + tzOffsetSeconds) * 1000);
  return d.toUTCString().match(/\d{2}:\d{2}/)[0];
}

// ---------- Status messages ----------
function showStatus(msg) {
  statusBox.hidden = false;
  statusBox.textContent = msg;
}
function hideStatus() {
  statusBox.hidden = true;
}

// ---------- Recent cities ----------
// The backend already saves every successful search to backend/data/history.json
// (our JSON "database"). We just re-read it here to refresh the UI, and also
// keep a localStorage copy so recent chips still show up instantly on reload.
function saveRecent(city) {
  let list = JSON.parse(localStorage.getItem("skyline_recent") || "[]");
  list = list.filter((c) => c.toLowerCase() !== city.toLowerCase());
  list.unshift(city);
  list = list.slice(0, 5);
  localStorage.setItem("skyline_recent", JSON.stringify(list));
  renderRecent(list);
}

async function loadRecentFromServer() {
  try {
    const history = await getJSON(`${BASE_URL}/history`);
    const cities = history.map((h) => h.city);
    renderRecent(cities);
  } catch {
    // Backend not reachable (e.g. opened without `npm start`) — fall back to localStorage.
    const list = JSON.parse(localStorage.getItem("skyline_recent") || "[]");
    renderRecent(list);
  }
}

function renderRecent(list) {
  recentBox.innerHTML = "";

  list.forEach((city) => {
    const chip = document.createElement("span");
    chip.className = "chip";

    const btn = document.createElement("button");
    btn.textContent = city;
    btn.className = "chip-city";
    btn.addEventListener("click", () => fetchByCity(city));

    const removeBtn = document.createElement("button");
    removeBtn.textContent = "✕";
    removeBtn.className = "chip-remove";
    removeBtn.setAttribute("aria-label", `Remove ${city} from recent searches`);
    removeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      removeFromHistory(city);
    });

    chip.appendChild(btn);
    chip.appendChild(removeBtn);
    recentBox.appendChild(chip);
  });

  if (list.length > 0) {
    const clearBtn = document.createElement("button");
    clearBtn.textContent = "Clear all";
    clearBtn.className = "chip-clear-all";
    clearBtn.addEventListener("click", clearAllHistory);
    recentBox.appendChild(clearBtn);
  }
}

async function removeFromHistory(city) {
  try {
    await fetch(`${BASE_URL}/history/${encodeURIComponent(city)}`, { method: "DELETE" });
  } catch {
    // backend not reachable — fall through and still update the local view
  }
  let list = JSON.parse(localStorage.getItem("skyline_recent") || "[]");
  list = list.filter((c) => c.toLowerCase() !== city.toLowerCase());
  localStorage.setItem("skyline_recent", JSON.stringify(list));
  renderRecent(list);
}

async function clearAllHistory() {
  try {
    await fetch(`${BASE_URL}/history`, { method: "DELETE" });
  } catch {
    // backend not reachable — still clear the local view
  }
  localStorage.setItem("skyline_recent", "[]");
  renderRecent([]);
}

// ---------- Living sky: sun position + weather effects ----------
function updateSky(data) {
  const now = Date.now() / 1000;
  const { sunrise, sunset } = data.sys;
  const dayLength = sunset - sunrise;
  const progress = Math.min(Math.max((now - sunrise) / dayLength, 0), 1); // 0 = sunrise, 1 = sunset

  document.documentElement.style.setProperty("--sun-pos", `${progress * 100}%`);
  document.documentElement.style.setProperty("--sun-height", `${20 + Math.sin(progress * Math.PI) * -15 + 15}%`);

  const main = data.weather[0].main;
  const isRainy = ["Rain", "Drizzle", "Thunderstorm"].includes(main);
  rainEl.classList.toggle("active", isRainy);
  if (isRainy && rainEl.children.length === 0) spawnRain();
}

function spawnClouds() {
  cloudsEl.innerHTML = "";
  const count = 6;
  for (let i = 0; i < count; i++) {
    const cloud = document.createElement("span");
    const size = 60 + Math.random() * 100;
    cloud.style.width = `${size}px`;
    cloud.style.height = `${size * 0.4}px`;
    cloud.style.top = `${5 + Math.random() * 40}%`;
    cloud.style.animationDuration = `${40 + Math.random() * 40}s`;
    cloud.style.animationDelay = `-${Math.random() * 40}s`;
    cloudsEl.appendChild(cloud);
  }
}

function spawnRain() {
  rainEl.innerHTML = "";
  const count = 60;
  for (let i = 0; i < count; i++) {
    const drop = document.createElement("span");
    drop.style.left = `${Math.random() * 100}%`;
    drop.style.animationDuration = `${0.5 + Math.random() * 0.5}s`;
    drop.style.animationDelay = `-${Math.random() * 1}s`;
    rainEl.appendChild(drop);
  }
}
