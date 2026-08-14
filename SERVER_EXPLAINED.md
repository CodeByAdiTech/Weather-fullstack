# `server.js` — Har Ek Line Ki Explanation

> **Update note:** Backend ab JSON file ki jagah **MongoDB Atlas** (real cloud database) use karta hai. Neeche wali explanation abhi bhi 95% sahi hai (routes, OpenWeatherMap logic, structure — sab same hai), bas jaha bhi "JSON file" (`fs.readFileSync`, `fs.writeFileSync`, `history.json`) ka zikar hai, wahan ab **MongoDB queries** (`SearchHistory.find()`, `.create()`, `.deleteMany()`) use hoti hain. Iska poora, sahi explanation file ke **bilkul end me "MongoDB Update" section** me hai — pehle upar wala poora padho (concepts same hain), phir end wala section padho jo exact naya code samjhata hai.

Ye file `backend/server.js` ki **line-by-line** explanation hai. Code ko upar se niche, jaisa likha hai waisa hi cover kiya hai.

---

## Lines 1-10 — Top Comment

```js
/* =======================================================
   SKYLINE — Backend Server (Node.js + Express)
   ...
   ======================================================= */
```
Ye sirf ek **comment block** hai — code nahi chalta, sirf insaan padhne ke liye hai. Batata hai file ka overall purpose: (1) OpenWeatherMap se secure tareeke se baat karna, (2) history save/read karna.

---

## Lines 12-16 — Imports (Libraries Load Karna)

```js
require("dotenv").config();
```
`dotenv` package `.env` file ko padhta hai aur usme likhi cheezein (`PORT`, `OPENWEATHER_API_KEY`) ko `process.env` naam ki ek global jagah me daal deta hai, taaki niche code unhe use kar sake. **Ye line sabse pehle honi chahiye**, warna baaki code ko keys nahi milengi.

```js
const express = require("express");
```
`express` ek library hai jo server banana aasan banati hai — HTTP requests handle karna, routes banana, etc. Isse `express` naam ke variable me store kiya.

```js
const cors = require("cors");
```
`cors` browser security rule (Cross-Origin Resource Sharing) ko handle karta hai — allow karta hai ki frontend is backend ko call kar sake bina block hue.

```js
const fs = require("fs");
```
`fs` = File System. Node.js ka built-in module hai jisse files padh (`read`) aur likh (`write`) sakte hain — hum isse `history.json` ke sath kaam karte hain.

```js
const path = require("path");
```
`path` bhi built-in module hai — file paths (jaise folder/file ka address) ko sahi tarike se banane me help karta hai, chahe Windows ho ya Mac/Linux.

---

## Lines 18-22 — Setup Variables

```js
const app = express();
```
Ye asli **server object** banata hai. `app` variable se hi hum aage routes (`app.get(...)`) define karenge.

```js
const PORT = process.env.PORT || 5000;
```
Server kis port pe chalega. Pehle `.env` file me likha `PORT` uthane ki koshish karta hai; agar wo na mile to default `5000` use karta hai. (`||` ka matlab hai "agar pehla wala na mile to doosra use karo".)

```js
const API_KEY = process.env.OPENWEATHER_API_KEY;
```
`.env` file se secret API key nikal kar is variable me daal di. Isi variable ko aage OpenWeatherMap ko call karte waqt use karenge.

```js
const OWM_BASE = "https://api.openweathermap.org/data/2.5";
```
OpenWeatherMap ke API ka base URL — baar-baar poora URL na likhna pade, isliye ek variable me store kar liya.

```js
const HISTORY_FILE = path.join(__dirname, "data", "history.json");
```
`history.json` file ka poora path banata hai. `__dirname` ka matlab hai "is file (`server.js`) ka folder". `path.join()` isliye use kiya taaki slashes (`/` ya `\`) sahi se lagein chahe Windows ho ya Mac.

---

## Lines 24-32 — Country-Bias Helper

```js
const DEFAULT_COUNTRY = "IN";
```
Ek constant — agar city ke saath country specify nahi ki gayi, to hum default IN (India) maan lenge. Isse "Delhi" jaisi common naam wali cities sahi milti hain, kisi doosre desh ka same-naam town nahi.

```js
function normalizeCityQuery(city) {
  return city.includes(",") ? city : `${city},${DEFAULT_COUNTRY}`;
}
```
Ye ek **function** hai jo ek city name leta hai aur usse "smart" banata hai:
- `city.includes(",")` — check karta hai ki city me pehle se comma hai ya nahi (jaise agar user ne khud "London,GB" likha)
- Agar comma hai → city ko waisa hi rehne do
- Agar comma nahi hai → `${city},${DEFAULT_COUNTRY}` — city ke aage ",IN" jod do (template literal syntax, backticks `` ` `` use karke variables ko string ke andar daala jaata hai)

**Example:** `normalizeCityQuery("Varanasi")` → `"Varanasi,IN"` deta hai. `normalizeCityQuery("Tokyo,JP")` → waisa hi `"Tokyo,JP"` deta hai.

---

## Lines 34-36 — Middleware (Har Request Pe Chalne Wale Rules)

```js
app.use(cors());
```
Server ko batata hai: "kisi bhi frontend se aane wali request ko allow karo" (CORS restriction hata deta hai). Development me isse na lagayen to browser requests ko block kar deta.

```js
app.use(express.json());
```
Agar koi request `POST`/`PUT` ke through JSON data bheje, to ye use automatically samajh (parse) leta hai. (Hamare project me zyada use nahi hota kyunki hum GET/DELETE zyada use kar rahe hain, lekin standard practice hai isko rakhna.)

```js
app.use(express.static(path.join(__dirname, "..", "frontend")));
```
Ye line backend ko **frontend files bhi serve** karne ko bolti hai. `..` ka matlab hai "ek folder upar jao" (backend se nikal ke `frontend` folder me), phir wahan ki saari files (`index.html`, `style.css`, `script.js`) automatically serve ho jaati hain jab koi `http://localhost:5000/` khole.

---

## Lines 38-46 — History Padhne Wala Function

```js
function readHistory() {
  try {
    const raw = fs.readFileSync(HISTORY_FILE, "utf-8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}
```
- `fs.readFileSync(HISTORY_FILE, "utf-8")` — `history.json` file ko **synchronously** (turant, bina aage badhe) text ke roop me padhta hai
- `JSON.parse(raw)` — us text (jo JSON format me hai) ko JavaScript array/object me badalta hai taaki code isse use kar sake
- `try { ... } catch { ... }` — agar file na mile ya kharaab ho (error aaye), to crash hone ke bajaye khaali array `[]` return kar deta hai — isse app kabhi crash nahi hota agar history file missing ho

---

## Lines 48-57 — History Me Save Karne Wala Function

```js
function saveToHistory(entry) {
```
`entry` ek object hoga jaise `{ city: "Delhi", country: "IN", searchedAt: "..." }`.

```js
  const history = readHistory();
```
Pehle purani history padho.

```js
  const filtered = history.filter(
    (h) => h.city.toLowerCase() !== entry.city.toLowerCase()
  );
```
`.filter()` array me se sirf wahi items rakhta hai jo condition true karein. Yahan hum us city ko **hata rahe hain** jo already list me hai (agar wahi city dobara search ho, purani entry hata do, taaki duplicate na bane). `.toLowerCase()` isliye taaki "Delhi" aur "delhi" ko same maana jaye.

```js
  filtered.unshift(entry);
```
`.unshift()` naye item ko array ke **sabse shuru** me daal deta hai (matlab sabse latest search sabse upar dikhega).

```js
  const trimmed = filtered.slice(0, 10);
```
`.slice(0, 10)` sirf pehli 10 entries rakhta hai — taaki history file bahut badi na ho jaaye.

```js
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
```
Agar `data` folder exist nahi karta (jaise pehli baar), to use bana deta hai. `recursive: true` ka matlab hai agar zaroorat pade to beech ke saare folders bhi bana do.

```js
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(trimmed, null, 2));
}
```
- `JSON.stringify(trimmed, null, 2)` — array ko wapas JSON text me badalta hai (`2` ka matlab hai 2-space indentation, taaki file padhne me easy lage)
- `fs.writeFileSync(...)` — us text ko `history.json` file me likh (save kar) deta hai

---

## Lines 61-74 — `/api/weather` Route (Sabse Important)

```js
app.get("/api/weather", async (req, res) => {
```
`app.get(path, handler)` ek naya route define karta hai. Jab bhi koi `GET /api/weather` request aaye, ye function chalega. `req` = incoming request ki details, `res` = response bhejne ka tareeka. `async` isliye hai kyunki andar `await` use hoga (internet se data mangwana time leta hai).

```js
  const city = req.query.city;
```
URL se `city` naam ka query parameter nikalta hai. Jaise agar URL hai `/api/weather?city=Delhi`, to `city` variable me `"Delhi"` aa jayega.

```js
  const units = req.query.units || "metric";
```
Isi tarah `units` nikalta hai; agar na diya ho to default `"metric"` (Celsius) use karta hai.

```js
  if (!city) return res.status(400).json({ error: "city query param is required" });
```
Agar city nahi di gayi, to error message ke sath rok deta hai — `res.status(400)` matlab "Bad Request" wala HTTP status code, aur `.json({...})` us error ko JSON format me client ko bhej deta hai. `return` isliye taaki neeche ka code na chale.

```js
  try {
    const data = await fetchWeatherSmart(city, units);
```
`try` block me risky code (jo fail ho sakta hai, jaise internet call) daala jaata hai. `await` batata hai "jab tak `fetchWeatherSmart` ka result na aaye, yahi ruk jao" — bina isko block kiye poora server rukta, sirf ye ek request wait karti hai.

```js
    saveToHistory({ city: data.name, country: data.sys.country, searchedAt: new Date().toISOString() });
```
Weather mil jaane ke baad, us city ko history me save kar deta hai. `data.name` aur `data.sys.country` OpenWeatherMap ke response se aate hain. `new Date().toISOString()` current time ko ek standard text format me deta hai.

```js
    res.json(data);
```
Poora weather data JSON format me frontend ko wapas bhej deta hai.

```js
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});
```
Agar upar kahi bhi error aaye (city na mile, API key galat ho, internet down ho), to yahan pakad liya jaata hai. `err.status || 500` — agar humne khud error me status set kiya hai to wo use karo, warna default `500` (Internal Server Error) bhej do.

---

## Lines 77-88 — `/api/forecast` Route

Bilkul `/api/weather` jaisa hi hai, bas farak: forecast route history me save nahi karta (kyunki current-weather route pehle se save kar chuka hota hai, dono ek saath call hote hain frontend se), aur `fetchForecastSmart()` function use karta hai (jo 5-day forecast API endpoint hit karta hai).

---

## Lines 91-102 — `/api/weather/coords` Route

```js
app.get("/api/weather/coords", async (req, res) => {
  const { lat, lon, units = "metric" } = req.query;
```
Ye **destructuring** hai — `req.query` object se seedha `lat`, `lon`, `units` nikal leta hai ek hi line me. `units = "metric"` ka matlab hai agar `units` na mile to default `"metric"` le lo.

```js
  if (!lat || !lon) return res.status(400).json({ error: "lat and lon query params are required" });
```
Dono coordinates zaroori hain, warna error.

Baaki logic same hai jaise `/api/weather` — bas city name ki jagah **coordinates** (latitude/longitude) se search hota hai. Ye tab use hota hai jab user "Use my location" button dabata hai — browser GPS se lat/lon deta hai.

---

## Lines 105-115 — `/api/forecast/coords`

Same jaisa `/api/weather/coords`, bas forecast data ke liye.

---

## Lines 118-120 — History Padhne Ka Route

```js
app.get("/api/history", (req, res) => {
  res.json(readHistory());
});
```
Jab frontend page load hota hai, ye route call hota hai taaki purani searched cities ke chips dikhaye ja sakein. Bas `readHistory()` function ka result JSON me bhej deta hai — isme koi `async/await` nahi chahiye kyunki `readFileSync` already turant (synchronous) kaam karta hai.

---

## Lines 123-129 — Ek City Delete Karna

```js
app.delete("/api/history/:city", (req, res) => {
```
`app.delete(...)` — ye **DELETE** HTTP method wala route hai (GET se alag). `:city` ek **route parameter** hai — matlab URL ka wo hissa dynamic hai, jaise `/api/history/Delhi` call karo to `city` = `"Delhi"`.

```js
  const cityToRemove = req.params.city.toLowerCase();
```
URL se city nikalta hai (`req.params`, na ki `req.query`, kyunki ye URL path ka hissa hai, question-mark wala parameter nahi).

```js
  const history = readHistory();
  const remaining = history.filter((h) => h.city.toLowerCase() !== cityToRemove);
```
Poori history padho, aur us city ko chhod kar baaki sab rakho (`.filter()` phir se).

```js
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(remaining, null, 2));
  res.json(remaining);
});
```
Naya (chhota) list file me save karo, aur frontend ko bhi wapas bhej do taaki wo turant screen update kar sake.

---

## Lines 132-135 — Poori History Clear Karna

```js
app.delete("/api/history", (req, res) => {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify([], null, 2));
  res.json([]);
});
```
Simplest route — `history.json` me seedha ek **khaali array** `[]` likh deta hai, matlab sab kuch delete. Phir khaali array hi wapas frontend ko bhej deta hai.

---

## Lines 138-155 — OpenWeatherMap Ko Call Karne Wala Function

```js
async function fetchFromOWM(endpoint, params) {
```
Ye woh **core function** hai jo asal me OpenWeatherMap se baat karta hai. `endpoint` jaise `"/weather"` ya `"/forecast"`, `params` ek object hai jaise `{ q: "Delhi,IN", units: "metric" }`.

```js
  if (!API_KEY) {
    const err = new Error("Server is missing OPENWEATHER_API_KEY. Add it to backend/.env");
    err.status = 500;
    throw err;
  }
```
Agar `.env` me API key hi nahi hai (khaali/missing), to yahi rok kar ek custom error "throw" kar deta hai — taaki aage jaakar confusing OpenWeatherMap error na aaye, seedha clear message mile.

```js
  const query = new URLSearchParams({ ...params, appid: API_KEY }).toString();
```
- `{ ...params, appid: API_KEY }` — `params` object ke saare keys copy karo (`...` spread operator), aur ek naya key `appid` (secret key) add kar do
- `new URLSearchParams(...)` — is object ko URL-friendly query string me convert karta hai (jaise `q=Delhi%2CIN&units=metric&appid=xxxx`)
- `.toString()` — usse text (string) me badal deta hai

```js
  const response = await fetch(`${OWM_BASE}${endpoint}?${query}`);
```
Asli internet request — `fetch()` built-in JavaScript function hai jo kisi URL ko call karta hai. Poora URL banaya jaata hai: base + endpoint + query string. `await` isliye taaki response aane tak ruke.

```js
  if (!response.ok) {
    const err = new Error(
      response.status === 404 ? "City not found." : "OpenWeatherMap request failed."
    );
    err.status = response.status;
    throw err;
  }
```
- `response.ok` — agar HTTP status 200-299 range me nahi hai (matlab kuch galat hua), to `false` hota hai
- Agar status `404` hai (city nahi mili) to specific message, warna generic error message
- `throw err` — is error ko upar wale function (jisne ye call kiya tha) ko bhej deta hai, jahan `catch` block usse pakadega

```js
  return response.json();
}
```
Sab theek raha to response ke andar ka JSON data nikaal kar return kar deta hai.

---

## Lines 160-176 — "Smart" Weather/Forecast Functions

```js
async function fetchWeatherSmart(city, units) {
  try {
    return await fetchFromOWM("/weather", { q: normalizeCityQuery(city), units });
  } catch (err) {
    if (err.status === 404) return fetchFromOWM("/weather", { q: city, units });
    throw err;
  }
}
```
- Pehle **India-biased** query try karta hai (`normalizeCityQuery` se, jaise "Delhi,IN")
- Agar wo fail ho jaaye **aur** reason `404` (city not found) ho, to **plain city name** se dubara try karta hai (bina country ke, poori duniya me dhundhta hai)
- Agar koi aur error ho (jaise `401` invalid key), to usse dobara `throw` kar deta hai — retry nahi karta, kyunki wo problem country se related nahi hai

`fetchForecastSmart()` bilkul yahi karta hai, bas `/forecast` endpoint ke liye.

---

## Lines 178-180 — Server Start Karna

```js
app.listen(PORT, () => {
  console.log(`Skyline backend running on http://localhost:${PORT}`);
});
```
Ye file ki **aakhri aur sabse zaroori line** hai — bina iske server kabhi start hi nahi hoga. `app.listen(PORT, callback)` server ko us port pe requests sunna shuru karwa deta hai. Jaise hi server start ho jaata hai, `callback` function chalta hai jo terminal me confirmation message print karta hai.

---

## Ek Line Me Poora Summary

Ye file ek **Express server** banati hai jo: apni `.env` se secret key aur database connection leta hai → 6 routes deता hai (weather, forecast, coords-versions, history read/delete) → in sab requests ko OpenWeatherMap ki taraf forward karta hai secret key ke saath → responses ko **MongoDB Atlas** (real database) me bhi save karta hai → aur end me sab kuch frontend ko JSON format me wapas bhej deta hai.

---

## MongoDB Update — Naya Database Code Explain Kiya

Ye section batata hai ki JSON file ki jagah **MongoDB Atlas** kaise use ho raha hai. Ye woh 3 farak hain jo purane code se hain.

### 1. `models/SearchHistory.js` — Naya File

```js
const mongoose = require("mongoose");

const searchHistorySchema = new mongoose.Schema({
  city: { type: String, required: true },
  country: { type: String, required: true },
  searchedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("SearchHistory", searchHistorySchema);
```

- `mongoose` ek library hai jo Node.js ko MongoDB se baat karna aasan banati hai
- `new mongoose.Schema({...})` — ek **blueprint/design** define karta hai ki database me har entry (document) kaisi dikhegi. Yahan bola gaya hai: har entry me `city` (text, zaroori), `country` (text, zaroori), aur `searchedAt` (date, agar na di jaye to automatically current time le legi) honi chahiye
- `mongoose.model("SearchHistory", searchHistorySchema)` — is schema se ek **model** banata hai naam `SearchHistory` — ye model hi hume database se data padhne/likhne ke liye use hoga (jaise `.find()`, `.create()`, `.deleteMany()` functions milte hain isi se)

### 2. Database Se Connect Hona (`server.js` ke shuru me)

```js
const mongoose = require("mongoose");
const SearchHistory = require("./models/SearchHistory");
const MONGODB_URI = process.env.MONGODB_URI;

mongoose
  .connect(MONGODB_URI)
  .then(() => console.log("✅ Connected to MongoDB Atlas"))
  .catch((err) => console.error("❌ MongoDB connection failed:", err.message));
```

- `MONGODB_URI` — `.env` file se database ka connection string leta hai (jaise `mongodb+srv://username:password@cluster0...`)
- `mongoose.connect(MONGODB_URI)` — asli internet ke through MongoDB Atlas ke server se connect hone ki koshish karta hai. Ye ek **Promise** return karta hai (matlab kaam turant complete nahi hota, thoda time lagta hai)
- `.then(...)` — agar connection **successful** ho, ye chalta hai (terminal me green tick wala message print hota hai)
- `.catch(...)` — agar connection **fail** ho (galat URL, internet na ho, password galat ho), ye chalta hai aur error dikhata hai — lekin server crash nahi hota, bas warning dikhti hai

### 3. History Functions — Purane vs Naye

**Purana (JSON file wala):**
```js
function readHistory() {
  const raw = fs.readFileSync(HISTORY_FILE, "utf-8");
  return JSON.parse(raw);
}
```

**Naya (MongoDB wala):**
```js
async function readHistory() {
  return SearchHistory.find().sort({ searchedAt: -1 }).limit(10);
}
```
- `SearchHistory.find()` — database se **saari entries** mangwata hai (jaise `SELECT * FROM ...` SQL me hota hai)
- `.sort({ searchedAt: -1 })` — sabse **naye search sabse upar** aaye, isliye `searchedAt` field ko descending (`-1`) order me sort karta hai
- `.limit(10)` — sirf pehli 10 hi le, baaki chhod de
- **`async` keyword add hui hai** kyunki database se baat karna internet jaisa hi hai — turant response nahi aata, thoda wait karna padta hai. Isliye ise call karte waqt `await readHistory()` likhna padta hai

**Purana (save karna):**
```js
function saveToHistory(entry) {
  const history = readHistory();
  const filtered = history.filter(h => h.city !== entry.city);
  filtered.unshift(entry);
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(filtered.slice(0, 10)));
}
```

**Naya (MongoDB wala):**
```js
async function saveToHistory(entry) {
  await SearchHistory.deleteMany({ city: new RegExp(`^${entry.city}$`, "i") });
  await SearchHistory.create(entry);
}
```
- `SearchHistory.deleteMany({ city: new RegExp(...) })` — pehle us city ki **purani entry hata do** (agar ho), taaki duplicate na bane. `RegExp(..., "i")` ka matlab hai case-insensitive match (jaise "Delhi" aur "delhi" same maane jayein)
- `SearchHistory.create(entry)` — ek **naya document** database me insert karta hai (jaise SQL me `INSERT INTO ...`)
- Purane 10-limit wala kaam ab `readHistory()` ke andar `.limit(10)` se ho raha hai, isliye yahan alag se trim karne ki zarurat nahi

### 4. Routes Me Farak — Sirf `await` Add Hui Hai

```js
app.get("/api/history", async (req, res) => {
  const history = await readHistory();   // pehle: res.json(readHistory())
  res.json(history);
});
```
Chunki `readHistory()` ab `async` hai (database call karta hai), route handler ko bhi `async` banaya gaya hai aur result ko `await` kiya gaya hai — taaki data aane tak ruke, phir response bheje.

### Kyun Behtar Hai JSON File Se

| | JSON File | MongoDB Atlas |
|---|---|---|
| Data kaha rehta hai | Aapke server ke computer pe ek file me | Cloud pe, alag secure server pe |
| Deploy karne pe | Free hosting pe server restart hote hi data **udd jaata hai** | Data **hamesha safe** rehta hai, server restart se farak nahi padta |
| Real project me use hota hai? | Nahi, sirf practice/demo ke liye | Haan, real companies isi tarah ka database use karti hain |

**Simple line:** Concept same hai (data save karo, padho, delete karo) — bas ab ye kaam apne computer ki ek file ke bajaye ek **real, professional database** (MongoDB Atlas) me ho raha hai jo internet pe kahi aur (cloud pe) store hai.

