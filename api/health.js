'use strict';

/**
 * /api/health.js — Vercel Serverless Function
 * Returns health of both Vercel layer and VPS backend.
 */

const axios = require('axios');

module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method !== 'GET') return res.status(405).end();

  const VPS_URL = process.env.VPS_URL;
  let vpsStatus = null;

  if (VPS_URL) {
    try {
      const r = await axios.get(`${VPS_URL}/api/health`, { timeout: 5000 });
      vpsStatus = r.data;
    } catch (e) {
      vpsStatus = { status: 'unreachable', error: e.message };
    }
  }

  return res.status(200).json({
    status:    'ok',
    service:   'pagaska-music-vercel',
    version:   '2.0.0',
    timestamp: new Date().toISOString(),
    vps:       vpsStatus || { status: 'not_configured' },
  });
};
