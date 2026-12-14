const env = process.env;
const cache = new Map();
const ttl = 900000;

function count(value) {
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(Number(value))) throw Error();
  return Number(value);
}

async function read(url, headers = {}) {
  const response = await fetch(url, { headers, redirect: 'error', signal: AbortSignal.timeout(6000) });
  if (!response.ok) throw Error();
  return response.json();
}

const sources = {
  async youtube() {
    if (!env.YOUTUBE_API_KEY) throw Error();
    const data = await read('https://www.googleapis.com/youtube/v3/channels?part=statistics&id=UCKo7B_oGws8vtP2TWs4DXLw',
      { 'X-Goog-Api-Key': env.YOUTUBE_API_KEY });
    const stats = data.items[0].statistics;
    if (stats.hiddenSubscriberCount) throw Error();
    return { audience: count(stats.subscriberCount), views: count(stats.viewCount), videos: count(stats.videoCount) };
  },
  async instagram() {
    if (!env.INSTAGRAM_ACCESS_TOKEN) throw Error();
    const data = await read('https://graph.instagram.com/me?fields=username,followers_count,media_count',
      { Authorization: 'Bearer ' + env.INSTAGRAM_ACCESS_TOKEN });
    if (data.username.toLowerCase() !== 'theasifazad') throw Error();
    return { audience: count(data.followers_count), posts: count(data.media_count) };
  },
  async substack() {
    // Use an authorized publication stats endpoint. Never infer audience from RSS.
    const url = new URL(env.SUBSTACK_STATS_URL);
    if (url.protocol !== 'https:') throw Error();
    const data = await read(url, env.SUBSTACK_STATS_TOKEN ?
      { Authorization: 'Bearer ' + env.SUBSTACK_STATS_TOKEN } : {});
    return { audience: count(data.subscriber_count ?? data.subscriberCount) };
  }
};

async function snapshot(key) {
  const previous = cache.get(key);
  if (previous && Date.now() - previous.time < ttl) return previous;
  try {
    const result = { ...await sources[key](), time: Date.now() };
    cache.set(key, result);
    return result;
  } catch {
    return previous ? { ...previous, stale: true } : null;
  }
}

export default {
  async fetch() {
    const keys = Object.keys(sources);
    const values = await Promise.all(keys.map(snapshot));
    return Response.json(Object.fromEntries(keys.map((key, i) => [key, values[i]])), {
      headers: { 'Cache-Control': 'public, max-age=0, s-maxage=900, stale-if-error=86400' }
    });
  }
};
