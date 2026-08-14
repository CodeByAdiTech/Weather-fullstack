# Skyline Weather App — Poora Project Kaise Kaam Karta Hai

Ye file poore project ko step-by-step samjhati hai — konsi file kya karti hai, aur jab aap city search karte ho tab code me exactly kya-kya hota hai, order me.

---

## 1. Sabse Pehle — Poori Tasveer (Big Picture)

Project 3 layers me bata hai:

```
┌─────────────┐         ┌──────────────┐         ┌────────────────────┐
│  FRONTEND   │  ──────▶│   BACKEND    │  ──────▶│   OpenWeatherMap    │
│ (Browser)   │◀──────  │ (Node.js/    │◀──────  │   (External API)    │
│             │         │  Express)    │         │                     │
└─────────────┘         └──────┬───────┘
                                │
                                ▼
                         ┌──────────────┐
                         │ history.json │  ← apna "database"
                         └──────────────┘
```

**Simple bhasha me:** Aap browser me city likhte ho → Frontend hamare apne backend ko poochta hai → Backend OpenWeatherMap se asli data leta hai (secret key ke saath) → Backend us city ko history file me save karta hai → Data wapas frontend ko milta hai → Screen pe dikhta hai.

**Frontend kabhi bhi OpenWeatherMap se seedha baat nahi karta** — ye poore project ka sabse important concept hai, isse hi "full-stack" banta hai.

---

## 2. Folder Structure — Kaunsi File Kaha Hai

```
weather-fullstack/
├── backend/
│   ├── server.js          ← poora backend logic yahi hai
│   ├── package.json       ← backend ko kaunsi libraries chahiye, uski list
│   ├── .env                ← aapki secret API key (kisi ko mat dikhana)
│   ├── .env.example        ← .env ka khaali template (GitHub pe jaata hai)
│   └── data/
│       └── history.json    ← searched cities yahan save hoti hain
│
└── frontend/
    ├── index.html          ← page ka structure/skeleton
    ├── style.css           ← sab kuch dikhne (design) ka kaam
    └── script.js           ← sab kuch chalane (logic) ka kaam
```

---

## 3. Frontend Files — Ek Ek Karke

### 3.1 `index.html` — Structure

Ye file batati hai screen par **kya-kya cheezein hain**, unka design nahi. Important parts:

| HTML element | Kaam |
|---|---|
| `<div class="sky">...</div>` | Background me chalne wala animated aasman (sun, clouds, rain) |
| `<form id="searchForm">` | City search karne ka box |
| `<button id="locateBtn">` | "Use my location" button |
| `<div id="recent">` | Recently searched cities ke chips yahan dikhte hain |
| `<section id="nowCard">` | Current weather ka bada card (temperature, humidity, etc.) |
| `<div id="forecastRow">` | 5-din ka forecast yahan cards me dikhta hai |

Har important element ko ek `id` di gayi hai (jaise `id="temp"`, `id="place"`) — JavaScript inhi `id` se pakad kar unke andar data bharta hai.

### 3.2 `style.css` — Design

Ye sirf **dikhaava** control karti hai, koi logic nahi hai isme. Kuch important parts:

- **`:root { ... }`** — yahan saare colors/fonts ek jagah define kiye hain (variables ki tarah), taaki dark mode switch karna easy ho
- **`.sky`, `.celestial`, `.clouds`, `.rain`** — animated background ka style (sun ki position, clouds ka drift animation, rain girne ka animation)
- **`.search-form`** — search box ka gol/rounded design, glass jaisa blur effect
- **`.now-card`** — current weather wala bada card
- **`.forecast-day`** — chhote 5 cards jo forecast dikhate hain
- **`@media (max-width: 560px)`** — mobile screen pe layout kaise badalta hai (responsive design)

### 3.3 `script.js` — Poora Logic (sabse important file)

Ye file top se bottom tak chalti hai. Yahan hai iska flow:

**Step 1 — Page load hote hi (`DOMContentLoaded`):**
```js
document.addEventListener("DOMContentLoaded", async () => {
  applyTheme(...)       // dark/light mode set karta hai
  spawnClouds()         // background me clouds banata hai
  await loadRecentFromServer()   // backend se history mangata hai
  if (lastCity) fetchByCity(lastCity)  // last search ko dobara load karta hai
});
```

**Step 2 — User city likh kar Search dabata hai:**
```js
searchForm.addEventListener("submit", (e) => {
  e.preventDefault();          // page ko refresh hone se rokta hai
  fetchByCity(city);           // asli kaam yahan shuru hota hai
});
```

**Step 3 — `fetchByCity()` function — dil hai poore app ka:**
```js
async function fetchByCity(city) {
  const current = await getJSON(`/api/weather?city=${city}&units=${unit}`);
  const forecast = await getJSON(`/api/forecast?city=${city}&units=${unit}`);
  handleSuccess(current, forecast);
}
```
Ye **hamare apne backend** ko call karta hai (`/api/weather`), OpenWeatherMap ko nahi. Backend ka URL isliye chhota hai kyunki wo same server pe hai jaha frontend serve ho raha hai.

**Step 4 — Data mil gaya to screen update:**
```js
function renderNow(data) {
  document.getElementById("temp").textContent = `${data.main.temp}°`;
  document.getElementById("place").textContent = data.name;
  // ...aise hi baaki fields
}
```
Ye seedha-saadha kaam hai: API se mile JSON object se value nikalo, aur HTML element ke andar daal do.

**Step 5 — Sky ko real time ke hisaab se update karna:**
```js
function updateSky(data) {
  const progress = (now - sunrise) / (sunset - sunrise);
  document.documentElement.style.setProperty("--sun-pos", `${progress * 100}%`);
}
```
Ye current city ke real sunrise/sunset time se calculate karta hai ki din kitna beet chuka hai (0 = sunrise, 1 = sunset), aur us hisaab se CSS variable badal deta hai jo sun ki position control karta hai.

**Step 6 — Recent cities (chips) dikhana aur hatana:**
```js
function renderRecent(list) { ... }       // list ko chips me dikhata hai
async function removeFromHistory(city) {  // ek city ko backend se delete karta hai
  await fetch(`/api/history/${city}`, { method: "DELETE" });
}
```

---

## 4. Backend File — `server.js`

Ye Node.js (Express) server hai. Isko samjhne ke liye socho ye ek **receptionist** hai jo requests leta hai aur sahi jagah bhejta hai.

### 4.1 Setup (file ke shuru me)
```js
require("dotenv").config();      // .env file ko padhta hai (secret key milta hai)
const app = express();            // server banata hai
app.use(express.static(...));     // frontend ki files bhi yahi serve karta hai
```

### 4.2 Sabse important route — `/api/weather`
```js
app.get("/api/weather", async (req, res) => {
  const city = req.query.city;                    // URL se city nikalta hai
  const data = await fetchWeatherSmart(city, units); // OpenWeatherMap se data mangata hai
  saveToHistory({ city: data.name, ... });          // JSON file me save karta hai
  res.json(data);                                    // frontend ko wapas bhejta hai
});
```

Jab frontend `fetch('/api/weather?city=Jaipur')` karta hai, to ye function chalta hai. 4 kaam karta hai: **city padho → data mangwao → save karo → wapas bhejo.**

### 4.3 OpenWeatherMap se baat karne wala function
```js
async function fetchFromOWM(endpoint, params) {
  const query = new URLSearchParams({ ...params, appid: API_KEY }).toString();
  const response = await fetch(`${OWM_BASE}${endpoint}?${query}`);
  return response.json();
}
```
Yahi wo jagah hai jaha secret `API_KEY` use hoti hai — aur ye sirf **backend me** hoti hai, frontend/browser me kabhi nahi jaati. Isliye ye secure hai.

### 4.4 Smart city matching (India-bias)
```js
function normalizeCityQuery(city) {
  return city.includes(",") ? city : `${city},IN`;
}

async function fetchWeatherSmart(city, units) {
  try {
    return await fetchFromOWM("/weather", { q: normalizeCityQuery(city), units });
  } catch (err) {
    if (err.status === 404) return fetchFromOWM("/weather", { q: city, units });
    throw err;
  }
}
```
**Kyun hai ye:** Agar sirf "Varanasi" likho, duniya me kai jagah same naam ho sakta hai. Ye function pehle `"Varanasi,IN"` try karta hai (India wala match). Agar wo na mile (404 error), to bina country ke poori duniya me dhundta hai — taaki "Tokyo" jaisi cities bhi kaam karein.

### 4.5 History (database) ka kaam
```js
function readHistory() {
  const raw = fs.readFileSync(HISTORY_FILE, "utf-8");  // file padhta hai
  return JSON.parse(raw);                                // text ko object me badalta hai
}

function saveToHistory(entry) {
  const history = readHistory();
  const filtered = history.filter(h => h.city !== entry.city); // duplicate hatao
  filtered.unshift(entry);           // naya sabse upar
  const trimmed = filtered.slice(0, 10); // sirf last 10 rakho
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed));  // file me wapas likho
}
```
`history.json` hi hamara "database" hai — koi MySQL/MongoDB nahi hai, seedha ek JSON file hai jisme read/write hota hai. Concept database jaisa hi hai (data store karna, padhna, delete karna), bas simple version hai.

### 4.6 Delete routes
```js
app.delete("/api/history/:city", (req, res) => { ... })  // ek city hatao
app.delete("/api/history", (req, res) => { ... })          // sab hatao
```
Ye tab chalte hain jab frontend me "✕" ya "Clear all" dabate ho.

---

## 5. Poora Flow — Ek Real Example Se Samjho

Maan lo aap **"Delhi"** search karte ho:

1. **Frontend:** `searchForm` ka submit event chalta hai → `fetchByCity("Delhi")` call hota hai
2. **Frontend:** `fetch('/api/weather?city=Delhi&units=metric')` — apne backend ko request jaati hai
3. **Backend:** `/api/weather` route ye request pakadta hai, city = "Delhi" nikalta hai
4. **Backend:** `fetchWeatherSmart("Delhi", "metric")` chalta hai → pehle `"Delhi,IN"` try karta hai
5. **Backend:** `fetchFromOWM()` OpenWeatherMap ko asli request bhejta hai, secret key ke saath
6. **OpenWeatherMap:** Delhi ka real weather data (JSON) wapas bhejta hai
7. **Backend:** Ye data leta hai, `saveToHistory()` se "Delhi" ko history.json me save karta hai
8. **Backend:** Wahi data frontend ko `res.json(data)` se wapas bhejta hai
9. **Frontend:** `handleSuccess()` chalta hai → `renderNow()` aur `renderForecast()` screen update karte hain
10. **Frontend:** `updateSky()` chalta hai → Delhi ke real sunrise/sunset se sky ka animation update hota hai
11. **User** ko screen pe Delhi ka real, live weather dikhta hai

---

## 6. Viva/Explanation Ke Liye Quick Answers

**Q: Ye full-stack kyun hai?**
A: Frontend (HTML/CSS/JS), Backend (Node.js/Express server), aur Database (JSON file) — teeno alag layers hain, aur frontend seedha external API se baat nahi karta, apne backend se karta hai.

**Q: API key kaha store hai, kyun?**
A: `.env` file me, sirf backend padh sakta hai. Isse browser/frontend me kabhi expose nahi hoti — koi bhi user "View Source" karke usse chura nahi sakta.

**Q: Database kya use kiya?**
A: Real project me MongoDB/MySQL use hota, lekin yahan simplicity ke liye ek JSON file (`history.json`) ko database jaisa use kiya — read/write/delete sab operations wahi hoti hain jo real database me hoti hain.

**Q: Backend ka kaam sirf itna hi hai?**
A: Do kaam: (1) OpenWeatherMap se secure tareeke se data lana, (2) search history ko save/read/delete karna.

**Q: Frontend-backend kaise baat karte hain?**
A: HTTP requests se — frontend `fetch()` API use karke backend ke `/api/...` routes ko call karta hai, backend JSON response wapas bhejta hai.

---

Koi bhi part samajh na aaye to bata dena, us cheez ko aur detail me explain kar dunga.
