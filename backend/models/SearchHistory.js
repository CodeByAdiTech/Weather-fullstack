/* =======================================================
   Mongoose Model — SearchHistory
   -------------------------------------------------------
   This defines the "shape" of a document stored in
   MongoDB's `searchhistories` collection. Every time
   someone searches a city, one document like this gets
   saved to the real database (MongoDB Atlas).
   ======================================================= */

const mongoose = require("mongoose");

const searchHistorySchema = new mongoose.Schema({
  city: { type: String, required: true },
  country: { type: String, required: true },
  searchedAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model("SearchHistory", searchHistorySchema);
