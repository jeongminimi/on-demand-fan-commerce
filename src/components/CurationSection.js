import artistsData from '../data/artists.json';
import { selectCurationItems } from '../utils/curation.mjs';
import React, { useEffect, useState } from 'react';
import { Alert, Badge, Button, Col, Form, Row, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FaExternalLinkAlt, FaFire, FaSyncAlt } from 'react-icons/fa';

const assetPath = path => /^https?:\/\//.test(path) ? path : process.env.PUBLIC_URL + '/' + path.replace(/^\.?\//, '');
const formatDate = value => new Date(value).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });

function ProductImage({ product }) {
  const [failed, setFailed] = useState(false);
  if (!product.img || failed) return <div className="rounded bg-secondary bg-opacity-25 text-secondary small d-flex align-items-center justify-content-center flex-shrink-0" style={{ width: 76, height: 76 }}>상품 목록</div>;
  return <img src={assetPath(product.img)} alt={product.name} className="rounded flex-shrink-0" style={{ width: 76, height: 76, objectFit: 'contain', background: '#fff' }} onError={() => setFailed(true)} />;
}

export default function CurationSection() {
  const [selection, setSelection] = useState('all');
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setRefresh(value => value + 1), 5 * 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let active = true;
    setLoading(true);
    fetch(process.env.PUBLIC_URL + '/data/curation.json?t=' + Date.now(), { signal: controller.signal, cache: 'no-store' })
      .then(response => {
        if (!response.ok) throw new Error('Curation HTTP ' + response.status);
        return response.json();
      })
      .then(data => {
        if (data.schemaVersion !== 2 || !data.artists) throw new Error('Invalid curation feed');
        if (active) { setFeed(data); setFailed(false); }
      })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { clearTimeout(timeout); if (active) setLoading(false); });
    return () => { active = false; clearTimeout(timeout); controller.abort(); };
  }, [refresh]);

  const selectedArtist = artistsData.find(artist => artist.id === selection);
  const entries = artistsData.filter(artist => selection === 'all' || artist.id === selection)
    .map(artist => feed?.artists?.[artist.id]).filter(Boolean);
  const collectedAt = entries.map(entry => entry.collectedAt).filter(Boolean).sort().pop();
  const articleCount = entries.reduce((total, entry) => total + (entry.articleCount || 0), 0);
  const items = selectCurationItems(feed, artistsData, selection).filter(item => item.relevanceVersion === 2 && item.editorialTitle && item.evidence?.matchedTerm);
  const stale = failed || entries.some(entry => entry.status === 'unavailable'
    || (entry.collectedAt && Date.now() - Date.parse(entry.collectedAt) > 8 * 60 * 60 * 1000));

  return (
    <section id="ai-curation" className="mb-5 pt-4">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-end mb-4 gap-3">
        <div>
          <div className="d-flex align-items-center gap-2 mb-1 text-primary small fw-bold"><FaFire className="text-danger" /> MERCH SMART-PICKED JUST FOR YOU</div>
          <h2 className="fw-bold text-white mb-2">Algorithm's Choice</h2>
          <p className="text-secondary small mb-0">{selectedArtist ? selectedArtist.name + '의 최근 7일 뉴스와 관련 상품' : 'Popular this week · 7개 아티스트의 최근 소식과 관련 상품'}</p>
        </div>
        <div className="d-flex flex-wrap align-items-center gap-3">
          <Form.Select aria-label="추천 아티스트" size="sm" className="bg-dark text-light border-secondary" style={{ width: 190 }} value={selection} onChange={event => setSelection(event.target.value)}>
            <option value="all">전체 아티스트</option>
            {artistsData.map(artist => <option key={artist.id} value={artist.id}>{artist.name}</option>)}
          </Form.Select>
          <span className="text-secondary small" aria-live="polite">
            {loading ? '최신 결과 확인 중' : collectedAt ? (stale ? '마지막 성공 수집 · ' : '뉴스 수집 · ') + formatDate(collectedAt) : '수집 결과 확인 필요'}
          </span>
          <Button variant="outline-secondary" size="sm" disabled={loading} className="rounded-circle p-2 text-info" title="수집 결과 새로고침" onClick={() => setRefresh(value => value + 1)}>
            {loading ? <Spinner size="sm" animation="border" /> : <FaSyncAlt size={12} />}
          </Button>
        </div>
      </div>
      {stale && <Alert variant="warning" className="small">새 수집 결과를 확인하지 못했습니다. 마지막으로 확보한 최근 7일 데이터를 표시합니다.</Alert>}
      {!items.length && !loading && <div role="status" className="glow-card p-4 text-secondary">
        {failed || entries.some(entry => entry.status === 'unavailable') || !entries.length ? '뉴스 수집에 연결하지 못했습니다. 잠시 후 다시 확인해 주세요.' : articleCount ? '최근 기사와 상품을 직접 연결할 근거를 확인하지 못했습니다.' : '최근 7일 내 확인된 기사가 없습니다.'}
      </div>}
      {!items.length && loading && <p role="status" className="text-secondary py-4">최근 뉴스와 상품을 확인하고 있습니다.</p>}
      {items.length === 1 && !loading && <p role="status" className="text-secondary small">현재 연결 가능한 소식은 1건입니다.</p>}
      <Row xs={1} md={2} className="g-4">
        {items.map(item => <Col key={item.id}>
          <article className="glow-card p-4 h-100 d-flex flex-column">
            <div className="text-info small fw-semibold mb-2">{item.artistName}</div>
            <div className="d-flex justify-content-between align-items-start gap-2 mb-3">
              <Badge className="badge-ai">{item.category}</Badge>
              <small className="text-secondary">{formatDate(item.article.publishedAt)}</small>
            </div>
            <h5 className="fw-bold text-white mb-2"><a className="text-white text-decoration-none" href={item.article.url} target="_blank" rel="noopener noreferrer">{item.editorialTitle}</a></h5>
            <a className="text-info small mb-3" href={item.article.url} target="_blank" rel="noopener noreferrer">{item.article.publisher || '기사'} 원문 <FaExternalLinkAlt size={10} /></a>
            <p className="text-secondary small mb-3">{item.reason}</p>
            <details className="text-secondary small mb-4">
              <summary className="mb-2" style={{ cursor: 'pointer' }}>근거 기사 보기</summary>
              <a href={item.article.url} target="_blank" rel="noopener noreferrer" className="text-secondary">{item.article.title}</a>
            </details>
            <div className="mt-auto p-3 bg-black rounded d-flex align-items-center gap-3">
              <ProductImage key={item.product.img || item.product.id} product={item.product} />
              <div className="flex-grow-1">
                <h6 className="text-white mb-2">{item.product.name}</h6>
                <p className="text-secondary small mb-0">{Number.isFinite(item.product.price) && item.product.price > 0 ? '등록 가격 ₩' + item.product.price.toLocaleString('ko-KR') : '가격은 구매처에서 확인'}</p>
              </div>
            </div>
            <div className="d-flex justify-content-between align-items-center gap-2 border-top border-secondary mt-3 pt-3">
              <small className="text-secondary">{item.evidence.label}</small>
              <Button as={item.product.path ? Link : 'a'} to={item.product.path} href={item.product.productUrl} target={item.product.path ? undefined : '_blank'} rel="noopener noreferrer" variant="outline-info" size="sm" className="rounded-pill">{item.product.category === 'CATALOG' ? '공식 상품 목록' : '상품 보기'}</Button>
            </div>
          </article>
        </Col>)}
      </Row>
    </section>
  );
}
