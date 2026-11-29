const unsuitableTitle = /소송|분쟁|손실|재판|혐의|사망|사고|논란|제쳤|누르고|고발|가처분|구속|노출|선정성|성적 대상|혹평|비판|취소|연기|의혹|표절|배상|계약 해지|루머|카더라|확률|못 할|못할|안 할|안할/;
const musicNews = /앨범|음반|발매|출시|컴백|예약|차트|빌보드|album|release|chart|billboard/i;
const concertNews = /콘서트|월드\s?투어|투어\s?(?:개최|일정|발표|개막)|티켓|예매|concert|world tour/i;
const normalize = value => String(value || '').normalize('NFKC').toLowerCase().replace(/[^a-z0-9가-힣]/g, '');

export function recommendProduct(artistId, artistName, article, catalog) {
  if (!article?.title || unsuitableTitle.test(article.title)) return null;
  const products = catalog.filter(product => product.artistId === artistId);
  const title = normalize(article.title);
  if (musicNews.test(article.title)) {
    for (const product of products) {
      if (product.connection !== 'album' || !product.releaseName) continue;
      const term = (product.releaseTerms || []).find(term => normalize(term).length >= 4 && title.includes(normalize(term)));
      if (!term) continue;
      const chart = /차트|빌보드|chart|billboard/i.test(article.title);
      return {
        relevanceVersion: 2,
        editorialTitle: chart ? '차트 소식으로 다시 만나는 ‘' + product.releaseName + '’' : '‘' + product.releaseName + '’, 앨범으로 만나보세요',
        category: chart ? '차트 속 앨범' : '앨범 소식',
        reason: '기사에 등장한 ‘' + term + '’와 같은 앨범의 등록 상품을 연결했어요. 아래에서 해당 버전을 확인할 수 있습니다.',
        evidence: { type: 'album', matchedTerm: term, label: '기사와 앨범명 일치' },
        product,
      };
    }
  }
  if (concertNews.test(article.title) && !/커버|따라|리뷰|평가/.test(article.title)) {
    const product = products.find(product => product.connection === 'concert-lightstick');
    if (product) return {
      relevanceVersion: 2,
      editorialTitle: artistName + ' 공연 소식과 함께 준비하는 응원봉',
      category: '공연 응원 준비',
      reason: '콘서트·투어 소식에 맞춰 공연 응원에 사용하는 같은 아티스트의 공식 응원봉을 연결했어요.',
      evidence: { type: 'concert', matchedTerm: article.title.match(concertNews)[0], label: '공연 소식과 응원봉 용도 연결' },
      product,
    };
  }
  return null;
}
