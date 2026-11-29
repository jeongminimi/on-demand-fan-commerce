import { sameNews, selectCurationItems } from '../src/utils/curation.mjs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';

const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const outputPath = 'public/data/curation.json';
const aliases = {
  seventeen: ['세븐틴', 'SEVENTEEN'], txt: ['투모로우바이투게더', 'TXT', 'TOMORROW X TOGETHER'],
  bts: ['방탄소년단', 'BTS'], enhypen: ['엔하이픈', 'ENHYPEN'],
  newjeans: ['뉴진스', 'NewJeans'], le_sserafim: ['르세라핌', 'LE SSERAFIM'], illit: ['아일릿', 'ILLIT'],
};
const categories = [
  { id: 'CONCERT', label: '공연·투어', pattern: /콘서트|투어|공연|무대|concert|tour|festival/i },
  { id: 'ALBUM', label: '음반·컴백', pattern: /앨범|컴백|신곡|음반|발매|차트|빌보드|뮤직비디오|album|comeback|release|billboard/i },
  { id: 'MEMBERSHIP', label: '팬미팅·멤버십', pattern: /팬미팅|멤버십|팬클럽|팬사인회|fanmeeting|membership|fansign/i },
  { id: 'COLLECTION', label: '포토카드·컬렉션', pattern: /포토카드|화보|photocard|collection/i },
];
function decode(value) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').trim();
}
function field(block, tag) {
  const match = block.match(new RegExp('<' + tag + '(?:\\s[^>]*)?>([\\s\\S]*?)</' + tag + '>'));
  return match ? decode(match[1]) : '';
}
export function parseArticles(xml, artistId, now = Date.now()) {
  if (!/<rss[\s>]/i.test(xml)) throw new Error('Invalid RSS response');
  const seen = new Set();
  const articles = [];
  for (const item of xml.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/g)) {
    const block = item[1];
    const publisher = field(block, 'source');
    const title = field(block, 'title').replace(new RegExp(' - ' + publisher.replace(/[.*+?^$()|[\]\\]/g, '\\$&') + '$'), '');
    const url = field(block, 'link');
    const date = Date.parse(field(block, 'pubDate'));
    const relevant = (aliases[artistId] || []).some(name => title.toLowerCase().includes(name.toLowerCase()));
    if (!title || !relevant || !Number.isFinite(date) || date < now - WINDOW_MS || date > now + 300000) continue;
    if (!/^https:\/\//i.test(url) || seen.has(title)) continue;
    seen.add(title);
    articles.push({ title, url, publisher, publishedAt: new Date(date).toISOString() });
  }
  return articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 20);
}
export function matchProducts(artistId, articles, catalog) {
  const candidates = catalog.filter(product => product.artistId === artistId);
  const picks = [];
  for (const article of articles) {
    if (picks.some(item => sameNews(item.article, article))) continue;
    if (/소송|분쟁|손실|재판|혐의|사망|사고|논란|제쳤|누르고|고발|가처분|구속/.test(article.title)) continue;
    const context = categories.find(category => category.pattern.test(article.title));
    if (!context) continue;
    const product = candidates.find(product => product.category === context.id)
      || candidates.find(product => product.category === 'CATALOG')
      || (context.id === 'CONCERT' && candidates.find(product => product.category === 'ALBUM'));
    if (!product) continue;
    picks.push({ id: article.url + '#' + product.id, artistId, article, product,
      category: context.label,
      reason: product.category === 'CATALOG'
        ? context.label + ' 소식을 확인한 뒤 해당 아티스트의 공식 상품 목록을 둘러볼 수 있습니다.'
        : product.category === 'ALBUM' && context.id === 'CONCERT'
          ? '공연 소식과 함께 같은 아티스트의 음악을 살펴볼 수 있도록 등록 음반을 연결했습니다.'
          : '기사 제목에서 확인한 ' + context.label + ' 맥락에 맞춰 같은 아티스트의 등록 상품을 연결했습니다.',
    });
    if (picks.length === 4) break;
  }
  return picks;
}
async function readJson(path, fallback) {
  try { return JSON.parse(await readFile(path, 'utf8')); }
  catch (error) { if (fallback !== undefined) return fallback; throw error; }
}
async function update() {
  const artists = await readJson('src/data/artists.json');
  const goods = await readJson('src/data/goods_catalog.json');
  const albums = await readJson('src/data/best_albums.json');
  const albumArtists = { 'alb-01': 'bts', 'alb-02': 'seventeen', 'alb-03': 'illit', 'alb-04': 'enhypen', 'alb-05': 'le_sserafim', 'alb-06': 'seventeen', 'alb-07': 'bts', 'alb-08': 'newjeans' };
  const catalog = goods.map(product => ({ ...product, artistId: 'seventeen' }));
  for (const album of albums) {
    if (!albumArtists[album.id]) continue;
    catalog.push({ id: album.id, artistId: albumArtists[album.id], name: album.title, category: 'ALBUM',
      price: Number(album.price.replace(/,/g, '')), img: album.banner, path: '/album/' + album.id });
  }
  catalog.push({ id: 'txt-catalog', artistId: 'txt', name: 'TOMORROW X TOGETHER 공식 상품 목록',
    category: 'CATALOG', price: null, img: null, productUrl: 'https://shop.weverse.io/en/shop/KRW/artists/3' });
  const previous = await readJson(outputPath, { artists: {} });
  const result = { schemaVersion: 1, checkedAt: new Date().toISOString(), artists: {} };
  for (const artist of artists) {
    try {
      const query = '"' + aliases[artist.id][0] + '" when:7d';
      const url = 'https://news.google.com/rss/search?q=' + encodeURIComponent(query) + '&hl=ko&gl=KR&ceid=KR:ko';
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      if (!response.ok) throw new Error('RSS HTTP ' + response.status);
      const articles = parseArticles(await response.text(), artist.id);
      result.artists[artist.id] = { artistId: artist.id, name: artist.name, status: 'ready',
        collectedAt: new Date().toISOString(), articleCount: articles.length,
        items: matchProducts(artist.id, articles, catalog) };
      console.log(artist.id + ': ' + articles.length + ' recent articles, ' + result.artists[artist.id].items.length + ' matches');
    } catch (error) {
      const old = previous.artists?.[artist.id];
      result.artists[artist.id] = { artistId: artist.id, name: artist.name, status: 'unavailable',
        collectedAt: old?.collectedAt || null, articleCount: old?.articleCount || 0,
        items: (old?.items || []).filter(item => Date.parse(item.article?.publishedAt) >= Date.now() - WINDOW_MS) };
      console.warn(artist.id + ': ' + error.message);
    }
  }
  await mkdir('public/data', { recursive: true });
  await writeFile(outputPath, JSON.stringify(result, null, 2) + '\n');
}
function test() {
  const now = Date.parse('2026-11-29T12:00:00Z');
  const item = '<item><title><![CDATA[세븐틴 새 앨범 발매 - 뉴스]]></title><source>뉴스</source><pubDate>Sun, 29 Nov 2026 10:00:00 GMT</pubDate><link>https://example.com/news</link></item>';
  const xml = '<rss><channel>' + item + item + '</channel></rss>';
  const articles = parseArticles(xml, 'seventeen', now);
  assert.equal(articles.length, 1);
  assert.equal(articles[0].publisher, '뉴스');
  assert.equal(parseArticles(xml, 'bts', now).length, 0);
  assert.equal(parseArticles(xml, 'seventeen', now + WINDOW_MS * 2).length, 0);
  assert.throws(() => parseArticles('<html>error</html>', 'seventeen', now));
  const catalog = [{ id: 'wrong', artistId: 'bts', category: 'ALBUM' }, { id: 'right', artistId: 'seventeen', category: 'ALBUM' }];
  assert.equal(matchProducts('seventeen', articles, catalog)[0].product.id, 'right');
  assert.equal(matchProducts('txt', articles, catalog).length, 0);
  assert.equal(matchProducts('seventeen', [{ ...articles[0], title: '세븐틴 컴백 관련 손실 논란' }], catalog).length, 0);
  assert.equal(matchProducts('seventeen', [{ ...articles[0], title: '세븐틴 콘서트 발표' }], catalog)[0].product.id, 'right');
  const differentNews = { ...articles[0], url: 'https://example.com/second', title: '세븐틴 정규 음반 빌보드 차트 진입' };
  assert.equal(matchProducts('seventeen', [...articles, differentNews], catalog).length, 2);
  assert.equal(matchProducts('seventeen', [...articles, { ...articles[0], url: 'https://example.com/duplicate' }], catalog).length, 1);
  const fixture = (artistId, article) => ({ id: article.url, artistId, article, product: { id: 'p', artistId } });
  const groups = [{ id: 'seventeen', name: '세븐틴' }, { id: 'bts', name: 'BTS' }];
  const feed = { artists: {
    seventeen: { items: [fixture('seventeen', articles[0]), fixture('seventeen', differentNews)] },
    bts: { items: [fixture('bts', { ...articles[0], url: 'https://example.com/bts', title: 'BTS 월드투어 새로운 공연 일정' })] },
  } };
  assert.deepEqual(selectCurationItems(feed, groups, 'all', now).map(item => item.artistId), ['seventeen', 'bts']);
  assert.equal(selectCurationItems(feed, groups, 'seventeen', now).length, 2);
  assert.equal(selectCurationItems(feed, groups, 'all', now + WINDOW_MS * 2).length, 0);
  assert.equal(selectCurationItems({ artists: { seventeen: { items: 'invalid' } } }, groups, 'all', now).length, 0);
  console.log('RSS freshness, distinct news, artist filtering and two-card selection passed');
}
if (process.argv.includes('--test')) test();
else await update();
