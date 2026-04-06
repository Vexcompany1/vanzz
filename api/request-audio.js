'use strict';

/**
 * /api/request-audio.js — Vercel Serverless Function
 *
 * POST /api/request-audio
 * Body: { type, url, previewUrl?, title?, artist?, thumbnail? }
 *
 * Acts as a secure proxy between the browser and VPS.
 * - Validates input
 * - Injects VPS_API_KEY (never exposed to browser)
 * - Forwards request to VPS /api/download
 * - Returns streamUrl back to browser
 */

const axios = require('axios');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, message: 'POST only' });
  }

  const VPS_URL    = process.env.VPS_URL;
  const VPS_API_KEY = process.env.VPS_API_KEY;

  if (!VPS_URL) {
    return res.status(503).json({ success: false, message: 'VPS_URL not configured' });
  }

  const { type = 'apple', url, previewUrl, title, artist, thumbnail } = req.body || {};

  if (!url || typeof url !== 'string' || url.length < 5) {
    return res.status(400).json({ success: false, message: 'url is required' });
  }

  try {
    const vpsRes = await axios.post(
      `${VPS_URL}/api/download`,
      { type, url, previewUrl, title, artist, thumbnail },
      {
        timeout: 180000, // 3 min — download can take a while
        headers: {
          'Content-Type': 'application/json',
          ...(VPS_API_KEY ? { 'X-API-Key': VPS_API_KEY } : {}),
        },
      }
    );

    return res.status(200).json(vpsRes.data);
  } catch (err) {
    const status = err.response?.status || 500;
    const msg    = err.response?.data?.message || err.message;
    console.error('[/api/request-audio] VPS error:', msg);
    return res.status(status).json({ success: false, message: msg });
  }
};
