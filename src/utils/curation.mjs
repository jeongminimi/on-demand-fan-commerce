const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

function titleTokens(title) {
  return new Set(String(title || '').toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9가-힣\s]/g, ' ').split(/\s+/).filter(token => token.length > 1));
}

export function sameNews(left, right) {
  if (left.url && left.url === right.url) return true;
  const a = titleTokens(left.title);
  const b = titleTokens(right.title);
  if (!a.size || !b.size) return false;
  const shared = [...a].filter(token => b.has(token)).length;
  return shared >= 3 && shared / Math.max(a.size, b.size) >= 0.6;
}

export function selectCurationItems(feed, artists, selection = 'all', now = Date.now()) {
  const candidates = artists.flatMap(artist => {
    if (selection !== 'all' && artist.id !== selection) return [];
    const entry = feed?.artists?.[artist.id];
    const items = Array.isArray(entry?.items) ? entry.items : [];
    return items.filter(item => item?.artistId === artist.id && item.product?.artistId === artist.id
      && /^https:\/\//.test(item.article?.url || '')
      && Date.parse(item.article.publishedAt) >= now - WEEK_MS
      && Date.parse(item.article.publishedAt) <= now + 300000)
      .map(item => ({ ...item, artistName: artist.name }));
  }).sort((a, b) => b.article.publishedAt.localeCompare(a.article.publishedAt));
  const distinct = [];
  for (const item of candidates) {
    if (!distinct.some(other => sameNews(other.article, item.article))) distinct.push(item);
  }
  if (selection !== 'all' || distinct.length < 2) return distinct.slice(0, 2);
  const first = distinct[0];
  const second = distinct.find(item => item.artistId !== first.artistId) || distinct[1];
  return [first, second];
}
