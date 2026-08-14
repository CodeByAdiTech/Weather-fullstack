# Skyline — Full-Stack Weather App

A full-stack weather application with a Node.js/Express backend and a vanilla JS frontend. Search any city for live weather + a 5-day forecast, with an animated sky that reflects the real time of day and current conditions.

## Why This Is Full-Stack

| Layer | Tech | What it does |
|---|---|---|
| **Frontend** | HTML, CSS, JavaScript | UI, forms, animations, calls our backend with `fetch()` |
| **Backend** | Node.js + Express | Receives requests from the frontend, calls the OpenWeatherMap API using a secret key, returns the data |
| **Database** | MongoDB Atlas (via Mongoose) | Stores every searched city in a real cloud database so a history can be read back later |

The frontend **never talks to OpenWeatherMap directly** — it only talks to our own backend at `/api/...`. The backend is the only place that holds the API key, and it's the only place that reads/writes the history file. That separation (frontend never touches secrets or the database directly) is the core idea of a full-stack app.

## Features

- 🔍 Search weather by city name
- 📍 "Use my location" (Geolocation API)
- 📅 5-day forecast
- 🌡️ Celsius / Fahrenheit toggle
- 🌗 Light / dark mode toggle
- 🎨 Animated sky — sun position follows real sunrise/sunset, rain animation appears automatically in rainy conditions
- 🗂️ Server-side search history (last 10 searched cities, stored permanently in MongoDB Atlas)
- 📱 Fully responsive

## Project Structure

```
weather-fullstack/
├── backend/
│   ├── server.js          # Express server + API routes
│   ├── models/
│   │   └── SearchHistory.js  # Mongoose schema (defines a "search" document)
│   ├── package.json
│   ├── .env.example        # copy to .env and add your API key + MongoDB URI
├── frontend/
│   ├── index.html
│   ├── style.css
│   └── script.js
└── README.md
```

## API Routes (Backend)

| Method | Route | Description |
|---|---|---|
| GET | `/api/weather?city=Jaipur` | Current weather for a city |
| GET | `/api/forecast?city=Jaipur` | 5-day forecast for a city |
| GET | `/api/weather/coords?lat=..&lon=..` | Current weather by coordinates |
| GET | `/api/forecast/coords?lat=..&lon=..` | Forecast by coordinates |
| GET | `/api/history` | Last 10 searched cities |

## Setup & Run

1. **Clone the repo**
   ```bash
   git clone <your-repo-url>
   cd weather-fullstack/backend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Add your API key and database connection**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Get a free key from [OpenWeatherMap](https://openweathermap.org/api) and paste it into `.env`:
     ```
     OPENWEATHER_API_KEY=your_actual_key_here
     ```
   - Get a free MongoDB Atlas connection string (see below) and paste it into `.env`:
     ```
     MONGODB_URI=your_connection_string_here
     ```

### Setting up MongoDB Atlas (free, ~5 minutes)

1. Go to [mongodb.com/cloud/atlas/register](https://www.mongodb.com/cloud/atlas/register) and sign up (free).
2. Create a free **M0 cluster** (pick any provider/region, defaults are fine).
3. Under **Database Access**, create a database user with a username and password (save these — you'll need them).
4. Under **Network Access**, click **Add IP Address** → **Allow Access from Anywhere** (`0.0.0.0/0`) so it works both locally and when deployed.
5. Click **Connect** on your cluster → **Drivers** → copy the connection string. It looks like:
   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/?retryWrites=true&w=majority
   ```
6. Replace `<username>` and `<password>` with the database user you created, and paste the full string into `.env` as `MONGODB_URI`.
7. Optional: add a database name before the `?`, e.g. `.../skyline?retryWrites=true...` — otherwise MongoDB uses a default database name.

4. **Start the server**
   ```bash
   npm start
   ```

5. **Open the app**
   - Go to `http://localhost:5000` in your browser.
   - The backend also serves the frontend, so this one URL runs the whole app.

## How It Works (for your viva/explanation)

1. User types a city and hits search.
2. Frontend calls **our own backend**: `fetch('/api/weather?city=Jaipur')`.
3. Backend (`server.js`) receives this, adds the secret API key, and calls OpenWeatherMap.
4. OpenWeatherMap sends weather data back to our backend.
5. Backend saves the searched city into MongoDB Atlas (our real cloud database, via the `SearchHistory` model), then forwards the weather data to the frontend.
6. Frontend updates the page — temperature, forecast cards, and the animated sky.

This is exactly the client → server → external API / database → server → client flow that makes it a full-stack project.

## Author

Submitted as a major full-stack project for virtual internship.
