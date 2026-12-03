'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { searchMovienerds, resetKeyCache } = require('../lib/sites/movienerds');

test('searchMovienerds extrae x-app-key del bundle y mapea sources', async () => {
  resetKeyCache();
  const mockFetch = async (url) => {
    if (url === 'https://movienerds.site') {
      return '<html><script src="/assets/index-abc123.js"></script></html>';
    }
    if (url === 'https://movienerds.site/assets/index-abc123.js') {
      return 'const h={"x-app-key":"pub_test_key_123"};';
    }
    if (url.startsWith('https://api.movienerds.online/api/stream?')) {
      assert.ok(url.includes('tmdbId=550'));
      assert.ok(url.includes('type=movie'));
      return JSON.stringify({
        success: true,
        sources: [
          { url: 'https://cdn.example.com/video.m3u8', type: 'hls', isDirect: true, language: 'lat', quality: '1080p' },
          { url: 'https://embed.example.com/e/123', type: 'embed', isDirect: false, language: 'es' },
        ],
      });
    }
    return null;
  };

  const results = await searchMovienerds('Fight Club', 1999, { tmdbId: '550', type: 'movie', fetchText: mockFetch });
  assert.equal(results.length, 2);
  assert.equal(results[0].url, 'https://cdn.example.com/video.m3u8');
  assert.equal(results[0].direct, true);
  assert.equal(results[0].audio, 'Latino');
  assert.equal(results[1].audio, 'Castellano');
});

test('searchMovienerds devuelve [] si no hay tmdbId', async () => {
  const results = await searchMovienerds('Fight Club', 1999, {});
  assert.deepEqual(results, []);
});
