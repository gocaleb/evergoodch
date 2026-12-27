// <head>에서 먼저 실행됩니다. 영어로 볼 때 한글이 잠깐 비치지 않도록 번역이 끝날 때까지 본문을 가립니다.
(function () {
  var root = document.documentElement;
  var asked = new URLSearchParams(location.search).get('lang');
  var saved = null;
  try {
    if (asked === 'en' || asked === 'ko') localStorage.setItem('lang', asked);
    saved = localStorage.getItem('lang');
  } catch (e) {
    // 저장이 막힌 브라우저에서는 주소의 ?lang= 값만 씁니다.
  }
  if ((asked || saved) !== 'en') return;
  root.lang = 'en';
  root.classList.add('is-translating');
  setTimeout(function () {
    root.classList.remove('is-translating');
  }, 2500);
})();
