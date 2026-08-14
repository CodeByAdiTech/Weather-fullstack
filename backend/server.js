/* =======================================================
   SKYLINE — Backend Server (Node.js + Express + MongoDB)
   -------------------------------------------------------
   What this backend does (2 real jobs):
   1. Talks to OpenWeatherMap on behalf of the frontend, so
      the secret API key never has to sit inside browser code.
   2. Saves every successful search into a real database
      (MongoDB Atlas) and lets the frontend read that
      search history back.
   ======================================================= */

require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const mongoose = require("mongoose");
const dns  = require("dns");
dns.setServers(['8.8.8.8','8.8.4.4']);
const SearchHistory = require("./models/SearchHistory");

const app = express();
const PORT = process.env.PORT || 5000;
const API_KEY = process.env.OPENWEATHER_API_KEY;
const MONGODB_URI = process.env.MONGODB_URI;
const OWM_BASE = "https://api.openweathermap.org/data/2.5";

// ---------- connect to MongoDB Atlas ----------
mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("✅ Connected to MongoDB Atlas"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err.message));

// If a search doesn't include a country (e.g. "Varanasi" instead of
// "Varanasi, IN"), OpenWeatherMap can match a same-named town in another
// country. We default to India here since that's where most of our
// searches are from — change this or remove it if you need worldwide-first results.
const DEFAULT_COUNTRY = "IN";

function normalizeCityQuery(city) {
  return city.includes(",") ? city : `${city},${DEFAULT_COUNTRY}`;
}

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend"))); // serves the frontend too

// ---------- MongoDB "database" helpers ----------
async function readHistory() {
  // Most recent first, only the last 10 searches
  return SearchHistory.find().sort({ searchedAt: -1 }).limit(10);
}

async function saveToHistory(entry) {
  // Remove any older entry for the same city so it doesn't appear twice
  await SearchHistory.deleteMany({ city: new RegExp(`^${entry.city}$`, "i") });
  await SearchHistory.create(entry);
}

// ---------- routes ----------

// Current weather by city name
app.get("/api/weather", async (req, res) => {
  const city = req.query.city;
  const units = req.query.units || "metric";
  if (!city) return res.status(400).json({ error: "city query param is required" });

  try {
    const data = await fetchWeatherSmart(city, units);
    await saveToHistory({ city: data.name, country: data.sys.country, searchedAt: new Date() });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// 5-day forecast by city name
app.get("/api/forecast", async (req, res) => {
  const city = req.query.city;
  const units = req.query.units || "metric";
  if (!city) return res.status(400).json({ error: "city query param is required" });

  try {
    const data = await fetchForecastSmart(city, units);
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Current weather by coordinates (used by "Use my location")
app.get("/api/weather/coords", async (req, res) => {
  const { lat, lon, units = "metric" } = req.query;
  if (!lat || !lon) return res.status(400).json({ error: "lat and lon query params are required" });

  try {
    const data = await fetchFromOWM("/weather", { lat, lon, units });
    await saveToHistory({ city: data.name, country: data.sys.country, searchedAt: new Date() });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// 5-day forecast by coordinates
app.get("/api/forecast/coords", async (req, res) => {
  const { lat, lon, units = "metric" } = req.query;
  if (!lat || !lon) return res.status(400).json({ error: "lat and lon query params are required" });

  try {
    const data = await fetchFromOWM("/forecast", { lat, lon, units });
    res.json(data);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// Search history (the "database read" endpoint)
app.get("/api/history", async (req, res) => {
  try {
    const history = await readHistory();
    res.json(history);
  } catch (err) {
    res.status(500).json({ error: "Could not read history from database." });
  }
});

// Remove one city from history (used by the "x" on each recent chip)
app.delete("/api/history/:city", async (req, res) => {
  try {
    await SearchHistory.deleteMany({ city: new RegExp(`^${req.params.city}$`, "i") });
    const remaining = await readHistory();
    res.json(remaining);
  } catch (err) {
    res.status(500).json({ error: "Could not delete from database." });
  }
});

// Clear all history (used by "Clear all")
app.delete("/api/history", async (req, res) => {
  try {
    await SearchHistory.deleteMany({});
    res.json([]);
  } catch (err) {
    res.status(500).json({ error: "Could not clear database." });
  }
});

// ---------- helper to call OpenWeatherMap ----------
async function fetchFromOWM(endpoint, params) {
  if (!API_KEY) {
    const err = new Error("Server is missing OPENWEATHER_API_KEY. Add it to backend/.env");
    err.status = 500;
    throw err;
  }
  const query = new URLSearchParams({ ...params, appid: API_KEY }).toString();
  const response = await fetch(`${OWM_BASE}${endpoint}?${query}`);

  if (!response.ok) {
    const err = new Error(
      response.status === 404 ? "City not found." : "OpenWeatherMap request failed."
    );
    err.status = response.status;
    throw err;
  }
  return response.json();
}

// Tries the India-biased query first (e.g. "Varanasi,IN"); if that specific
// combination doesn't exist, falls back to a plain worldwide search so a
// genuinely non-Indian city (e.g. "Tokyo") still works.
async function fetchWeatherSmart(city, units) {
  try {
    return await fetchFromOWM("/weather", { q: normalizeCityQuery(city), units });
  } catch (err) {
    if (err.status === 404) return fetchFromOWM("/weather", { q: city, units });
    throw err;
  }
}

async function fetchForecastSmart(city, units) {
  try {
    return await fetchFromOWM("/forecast", { q: normalizeCityQuery(city), units });
  } catch (err) {
    if (err.status === 404) return fetchFromOWM("/forecast", { q: city, units });
    throw err;
  }
}

app.listen(PORT, () => {
  console.log(`Skyline backend running on http://localhost:${PORT}`);
});
