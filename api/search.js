'use strict';

/**
 * /api/search.js — Vercel Serverless Function
 *
 * GET /api/search?q=<query>&type=apple|youtube&region=id
 *
 * Apple Music search: scraped DIRECTLY from music.apple.com via cheerio.
 * Source: appleSearch.js (AgungDevX) — NO third-party API needed.
 *
 * YouTube search: proxy ke Anabot / Deline fallback.
 *
 * Ringan, tidak ada download, tidak ada CAPTCHA — cocok di Vercel.
 */

const axios   = require('axios');
const cheerio = require('cheerio');

const UA_DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36';

// ─────────────────────────────────────────────────────────────
//  APPLE MUSIC — Scrape langsung dari music.apple.com
//  Ported from: appleSearch.js by AgungDevX
// ─────────────────────────────────────────────────────────────
async function scrapeAppleMusic(query, region) {
  const url = `https://music.apple.com/${region}/search?term=${encodeURIComponent(query)}`;
  const { data } = await axios.get(url, {
    timeout: 15000,
    headers: { 'User-Agent': UA_DESKTOP },
  });

  const $ = cheerio.load(data);
  const results = [];

  $('.top-search-lockup, .shelf-grid__item').each((_, el) => {
    const title  = $(el).find('.top-search-lockup__primary__title, .product-lockup__title').text().trim();
    const artist = $(el).find('.top-search-lockup__secondary, .product-lockup__subtitle').text().trim();
    const link   = $(el).find('a.click-action, a.product-lockup__link').attr('href');
    const image  = $(el).find('picture source').attr('srcset')?.split(' ')[0]
                || $(el).find('img').attr('src') || null;

    if (title && artist && link) {
      results.push({
        title,
        artist,
        thumbnail: image,
        url: link.startsWith('http') ? link : `https://music.apple.com${link}`,
        previewUrl: null,
        source: 'apple',
      });
    }
  });

  // Prioritas lagu (bukan playlist/artist)
  const songs = results.filter(r => r.url.includes('/album/') && r.url.includes('?i='));
  return (songs.length ? songs : results).slice(0, 12);
}

// ─────────────────────────────────────────────────────────────
//  YOUTUBE SEARCH — Anabot → Deline fallback
// ─────────────────────────────────────────────────────────────
async function searchYouTube(q) {
  try {
    const r = await axios.get(
      `https://anabot.my.id/api/search/ytSearch?query=${encodeURIComponent(q)}&apikey=freeApikey`,
      { timeout: 10000, headers: { 'User-Agent': UA_DESKTOP } }
    );
    const raw = r.data?.result || r.data?.data;
    if (Array.isArray(raw) && raw.length) return normalizeYouTube(raw);
  } catch (e) { console.warn('[search/yt] Anabot failed:', e.message); }

  const r2  = await axios.get(
    `https://api.deline.web.id/search/youtube?q=${encodeURIComponent(q)}`,
    { timeout: 10000, headers: { 'User-Agent': UA_DESKTOP } }
  );
  return normalizeYouTube(Array.isArray(r2.data?.result || r2.data) ? (r2.data?.result || r2.data) : []);
}

function normalizeYouTube(raw) {
  return raw.slice(0, 12).map(r => ({
    title:     r.title   || r.name    || 'Unknown',
    artist:    r.channel || r.author  || 'YouTube',
    duration:  r.duration || '0:00',
    thumbnail: r.thumbnail || r.image || null,
    url:       r.url || r.link || '',
    previewUrl: null,
    source:    'youtube',
  })).filter(r => r.url);
}

// ─────────────────────────────────────────────────────────────
//  Handler
// ─────────────────────────────────────────────────────────────
module.exports = async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.status(200).end(); return; }
  if (req.method !== 'GET') return res.status(405).json({ success: false, message: 'GET only' });

  const { q, type = 'apple', region = 'id' } = req.query;
  if (!q || !q.trim()) return res.status(400).json({ success: false, message: 'q param required' });

  try {
    const results = type === 'youtube'
      ? await searchYouTube(q.trim())
      : await scrapeAppleMusic(q.trim(), region || 'id');

    return res.status(200).json({
      success: true,
      query:   q.trim(),
      type,
      region:  type === 'apple' ? (region || 'id') : null,
      source:  type === 'youtube' ? 'anabot/deline' : 'music.apple.com',
      results,
    });
  } catch (err) {
    console.error('[/api/search]', err.message);
    return res.status(500).json({ success: false, message: err.message });
  }
};
