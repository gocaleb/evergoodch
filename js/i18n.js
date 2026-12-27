/**
 * 영어 보기: 한글 화면을 그대로 두고 글자만 data/en.json의 번역으로 바꿉니다.
 * 영어 페이지를 따로 만들지 않으므로 한글 내용을 고치면 영어 화면도 함께 바뀝니다.
 */
import { hasKorean, translate } from './en-rules.js';

const ATTRIBUTES = ['aria-label', 'alt', 'data-label'];
export const isEnglish = document.documentElement.lang === 'en';
let dictionary = {};
// 번역에 한글이 일부러 남아 있는 글(예금주 등)을 다시 번역하지 않도록 바꾼 결과를 기억합니다.
const translated = new WeakMap();

/** 영어로 볼 때는 번역을, 아니면(또는 번역이 없으면) 원래 글을 돌려줍니다. */
export function t(text) {
  return (isEnglish && translate(text, dictionary)) || text;
}

function translateText(node) {
  const raw = node.nodeValue;
  if (!hasKorean(raw) || translated.get(node) === raw || node.parentElement?.closest('script, style, [data-no-translate]')) return;
  const english = translate(raw, dictionary);
  if (!english) return;
  const result = raw.match(/^\s*/)[0] + english + raw.match(/\s*$/)[0];
  translated.set(node, result);
  node.nodeValue = result;
}

function translateTree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    translateText(root);
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) translateText(walker.currentNode);
  for (const element of [root, ...root.querySelectorAll('[aria-label], [alt], [data-label]')]) {
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (value && hasKorean(value)) element.setAttribute(name, t(value));
    }
  }
}

function addLanguageButton() {
  const nav = document.querySelector('.site-nav');
  if (!nav) return;
  const link = document.createElement('a');
  const url = new URL(window.location.href);
  url.searchParams.set('lang', isEnglish ? 'ko' : 'en');
  link.className = 'lang-switch';
  link.href = url.href;
  link.lang = isEnglish ? 'ko' : 'en';
  link.hreflang = link.lang;
  link.dataset.noTranslate = '';
  // 좁은 휴대폰에서는 짧은 이름만 보입니다(css .lang-switch).
  link.setAttribute('aria-label', isEnglish ? '한국어' : 'English');
  link.innerHTML = isEnglish
    ? '<span class="lang-long">한국어</span><span class="lang-short">한글</span>'
    : '<span class="lang-long">English</span><span class="lang-short">EN</span>';
  nav.append(link);
}

function addTranslationNote() {
  const footer = document.querySelector('.footer-bottom');
  if (!footer) return;
  const note = document.createElement('span');
  note.textContent = 'This page is translated automatically from Korean.';
  footer.append(note);
}

export async function initLanguage() {
  addLanguageButton();
  if (!isEnglish) return;
  try {
    const response = await fetch('./data/en.json', { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Failed to load data/en.json (${response.status})`);
    const { glossary, auto, fixed } = await response.json();
    dictionary = { ...glossary, ...auto, ...fixed };

    document.title = t(document.title);
    translateTree(document.body);
    addTranslationNote();
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'characterData') translateText(record.target);
        else record.addedNodes.forEach(translateTree);
      }
    }).observe(document.body, { childList: true, characterData: true, subtree: true });
  } catch (error) {
    console.error(error);
  } finally {
    document.documentElement.classList.remove('is-translating');
  }
}
