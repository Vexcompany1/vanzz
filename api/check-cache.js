'use strict';

/**
 * /api/check-cache.js — Vercel Serverless Function
 *
 * GET /api/check-cache?url=<source_url>
 *
 * Ask VPS if a track is already cached (no auth needed for check).
 * Browser can use this to show "instant play" vs "loading" state.
 */

const axios = require('axios');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'GET') return res.status(405).end();

  const { url } = req.query;
  if (!url) return res.status(400).json({ success: false, message: 'url required' });

  const VPS_URL = process.env.VPS_URL;
  if (!VPS_URL) return res.status(200).json({ success: true, cached: false });

  try {
    const r = await axios.get(`${VPS_URL}/api/check?url=${encodeURIComponent(url)}`, { timeout: 5000 });
    return res.status(200).json(r.data);
  } catch {
    return res.status(200).json({ success: true, cached: false });
  }
};
