// Vercel Serverless Function entry point
const mongoose = require('mongoose');
const app = require('../backend/src/app');
const { connectDB } = require('../backend/src/config/db');

let dbPromise = null;

const ensureDbConnected = async () => {
  if (mongoose.connection.readyState === 1) return;
  if (!dbPromise) {
    dbPromise = connectDB().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  await dbPromise;
};

module.exports = async (req, res) => {
  await ensureDbConnected();
  return app(req, res);
};
