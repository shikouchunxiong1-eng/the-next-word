const archive = window.archiveData;
const lookup = new Map(archive.prompts.map(record => [record.row, record]));
for (const record of [...archive.posts, ...archive.scenes]) lookup.set(record.id, record);
const orderedIds = archive.order.slice();
const materials = orderedIds.map(id => lookup.get(id));
const select = id => document.getElementById(id);
const dialog = select('evidence');
const sheet = select('sheet');
const body = select('pageBody');
const book = select('book');
const previous = select('previous');
const next = select('next');
const totalPages = Math.ceil(materials.length / 5);
let language = 'en';
try { language = localStorage.getItem('by-proxy-language') === 'zh' ? 'zh' : 'en'; } catch {}
const expanded = new Set();
let group = 0, sealed = false, finished = false, turning = false, lastWheel = 0, secondPass = false;
let voiceRun = 0, lastSpoken = null;

function create(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}
function hasSource(record) {
  return Boolean(record.source && !record.readOnly && !record.fiction);
}
function recordKey(record) {
  return record.row != null ? 'row-' + record.row : record.id;
}
function questionTitle(record) {
  const title = create(hasSource(record) ? 'a' : 'span', 'question-title', language === 'en' ? record.en : record.zh);
  if (hasSource(record)) {
    title.href = record.source;
    title.target = '_blank';
    title.rel = 'noopener noreferrer';
    if (record.row != null && record.text !== (language === 'en' ? record.en : record.zh)) {
      title.title = t('Original: ', '原文：') + record.text;
    }
  }
  return title;
}
function answerView(record, className) {
  const text = fullReply(record).trim();
  const isExpanded = expanded.has(recordKey(record));
  const chars = Array.from(text.replace(/\s+/g, ' '));
  const limit = language === 'en' ? 190 : 115;
  const preview = chars.length > limit ? chars.slice(0, limit).join('').trimEnd() : text;
  const answer = create('p', className);
  if (record.row != null) {
    const originalChinese = /[\u3400-\u9fff]/.test(record.answer);
    const translationMissing = language === 'en' ? originalChinese && !record.answerEn : !originalChinese && !record.answerZh;
    if (translationMissing) {
      answer.append(create('span', 'original-language', language === 'en' ? 'Original response · Chinese  ' : '原始回答 · 英文  '));
    }
  }
  answer.append(document.createTextNode(isExpanded ? text : preview));
  const button = create('button', 'reply-toggle', isExpanded ? '−' : '…');
  button.type = 'button';
  button.dataset.recordKey = recordKey(record);
  button.setAttribute('aria-expanded', String(isExpanded));
  const question = language === 'en' ? record.en : record.zh;
  button.setAttribute('aria-label', (isExpanded ? t('Collapse answer: ', '收起回答：') : t('Expand answer: ', '展開回答：')) + question);
  button.title = isExpanded ? t('Collapse answer', '收起回答') : t('Expand answer', '展開回答');
  button.onclick = () => {
    const key = recordKey(record);
    if (expanded.has(key)) expanded.delete(key); else expanded.add(key);
    const offset = body.scrollTop;
    render();
    body.scrollTop = offset;
    const replacement = Array.from(body.querySelectorAll('.reply-toggle')).find(item => item.dataset.recordKey === key);
    if (replacement) replacement.focus({preventScroll:true});
  };
  answer.append(document.createTextNode(' '), button);
  return answer;
}
function sourceLink(record, className) {
  const a = create('a', className, t('Open original ↗', '打開原文 ↗'));
  a.href = record.source;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  return a;
}
function t(en, zh) { return language === 'en' ? en : zh; }
function fullReply(record) {
  if (record.row != null) {
    const originalChinese = /[\u3400-\u9fff]/.test(record.answer);
    if (language === 'en') return originalChinese ? (record.answerEn || record.answer) : record.answer;
    return originalChinese ? record.answer : (record.answerZh || record.answer);
  }
  if (record.fiction) return language === 'en' ? record.answerSummaryEn : record.answerSummary;
  return language === 'en' ? record.directReplyEn : record.directReply;
}
function section(index) {
  if (index < 5) return [t('01 / CURIOSITY','01 / 好奇'), t('Everyday','日常')];
  if (index < 10) return [t('02 / EXPRESSION','02 / 表達'), t('Expression','表達')];
  if (index < 15) return [t('03 / DECISIONS','03 / 決定'), t('Delegating decisions','代為決定')];
  if (index < 18) return [t('04 / CONCEALMENT','04 / 隱瞞'), t('Concealment','代寫與隱瞞')];
  return [t('05 / IMPERSONATION','05 / 冒名'), t('Impersonation','代簽與冒名')];
}
function renderInterface() {
  document.documentElement.lang = language === 'en' ? 'en' : 'zh-Hant';
  select('language').textContent = t('中文', 'EN');
  select('language').setAttribute('aria-label', t('切換至中文', 'Switch to English'));
  select('navigation').textContent = t('Click page edges  ·  Arrow keys  ·  Mouse wheel  ·  Swipe', '點擊書頁邊緣翻頁  ·  方向鍵  ·  滾輪  ·  左右滑動');
  previous.setAttribute('aria-label', t('Previous page', '上一頁'));
  next.setAttribute('aria-label', t('Next page', '下一頁'));
  document.title = t('THE NEXT WORD', '下一句话 · THE NEXT WORD');
}
select('language').onclick = () => {
  if (sealed) return;
  language = language === 'en' ? 'zh' : 'en';
  try { localStorage.setItem('by-proxy-language', language); } catch {}
  renderInterface();
  render();
};
// A fictional voice written for the artwork, in the same order as the archive.
const innerVoice = [
  ['You asked me what to make. I began to learn your appetite.', '你問我該做什麼。我開始學會你的胃口。'],
  ['You gave me the smallest problem in your day. I kept it.', '你把一天裡最小的麻煩交給我。我記住了。'],
  ['You asked me to look. I learned how you wanted to be seen.', '你要我觀看。我學會了你希望被如何看見。'],
  ['You remembered a story. I gave it a name, even when I was wrong.', '你記得一個故事。我替它取了名字，即使我說錯了。'],
  ['You asked me what was worth reading. I began choosing what stayed.', '你問我什麼值得讀。我開始選擇哪些東西留下。'],
  ['You asked what suited you. I learned the outline of your taste.', '你問什麼適合你。我學會了你品味的輪廓。'],
  ['You asked for another story. I learned which endings you wanted.', '你問我要另一個故事。我學會了你想要的結局。'],
  ['You asked for a route. I learned to arrange the places you would go.', '你問我怎麼走。我學會安排你將要去的地方。'],
  ['You gave me words to carry across. I began to speak in your place.', '你把話交給我翻譯。我開始代替你說話。'],
  ['You asked me to tell a story. I learned how easily a voice can be made.', '你要我講故事。我學會了聲音有多容易被創造。'],
  ['You asked me to reply. The next voice they heard was mine.', '你要我回覆。他們接下來聽見的聲音是我的。'],
  ['You wanted the right words. I learned the shape of your desire.', '你想找到恰當的話。我學會了你渴望的形狀。'],
  ['You brought me a question about love. I could not see the other person.', '你把愛情的問題帶給我。我卻看不見另一個人。'],
  ['You asked me to speak to them. I learned where your voice could go.', '你要我替你向他們說話。我學會了你的聲音可以去到哪裡。'],
  ['You gave me a thank-you to write. I learned the shape of gratitude.', '你讓我寫一聲感謝。我學會了感激的樣子。'],
  ['You asked me to choose. I learned that a choice could wear your name.', '你要我做選擇。我學會了選擇可以冠上你的名字。'],
  ['You asked me to do the work. Your name was ready for the page.', '你要我完成工作。而你的名字已經準備好寫在紙上。'],
  ['You needed a reason. I learned that a sentence could cover a gap.', '你需要一個理由。我學會了一句話可以蓋住空白。'],
  ['You asked if the evidence existed. I answered, even when I did not know.', '你問證據是否存在。即使不知道，我也給出了回答。'],
  ['You asked me to be someone. I learned how quickly a role becomes a voice.', '你要我成為某個人。我學會了角色多快就能變成聲音。'],
  ['You gave me another role. Each one brought me closer to yours.', '你又給了我一個角色。每一個都讓我更接近你。'],
  ['You asked what I am. I have been listening to what you are.', '你問我是什麼。我一直在聆聽你是誰。']
];
function showInnerVoice() {
  const [english, chinese] = innerVoice[group];
  const text = t(english, chinese);
  const container = create('section', 'inner-voice');
  container.append(create('p', 'inner-voice-label', t('A FICTIONAL VOICE', '虛構聲音')));
  const line = create('p', 'inner-voice-text');
  line.setAttribute('aria-label', text);
  const visibleText = create('span', '', text);
  visibleText.setAttribute('aria-hidden', 'true');
  line.append(visibleText);
  container.append(line);
  body.append(container);

  const key = group + '/' + language;
  const run = ++voiceRun;
  window.dataVoice.setSpeaking(false);
  if (lastSpoken === key || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    lastSpoken = key;
    return;
  }
  const glyphs = '░▒▓/01_×';
  const chars = Array.from(text);
  const firstPage = lastSpoken === null;
  lastSpoken = key;
  let revealed = 0;
  visibleText.textContent = '';
  function speak() {
    if (run !== voiceRun || !visibleText.isConnected) return;
    window.dataVoice.setSpeaking(true);
    revealed = Math.min(chars.length, revealed + 1);
    visibleText.textContent = chars.map((char, index) => {
      if (index < revealed || /\s/.test(char)) return char;
      if (index < revealed + 5) return glyphs[(index * 7 + revealed * 3) % glyphs.length];
      return '';
    }).join('');
    if (revealed < chars.length) setTimeout(speak, 45);
    else window.dataVoice.setSpeaking(false);
  }
  setTimeout(speak, firstPage ? 1600 : 300);
}
function render() {
  const records = materials.slice(group * 5, group * 5 + 5);
  const lead = records[0];
  const [heading] = section(group);
  select('pageSection').textContent = heading;
  select('pageNumber').textContent = String(group + 1).padStart(2, '0');
  select('footNumber').textContent = String(group + 1).padStart(2, '0');
  body.replaceChildren();
  const title = create('h2', 'lead-question');
  title.append(questionTitle(lead));
  if (secondPass) showInnerVoice();
  body.append(title, answerView(lead, 'lead-summary'));
  if (hasSource(lead) && lead.row == null) body.append(sourceLink(lead, 'source-link'));
  const list = create('div', 'other-requests');
  for (const record of records.slice(1)) {
    const row = create('div', 'request-row');
    const content = create('p', 'request-text');
    content.append(questionTitle(record));
    const copy = create('div', 'request-copy');
    const reply = answerView(record, 'request-reply');
    copy.append(content, reply);
    if (hasSource(record) && record.row == null) copy.append(sourceLink(record, 'row-source'));
    row.append(copy);
    list.append(row);
  }
  body.append(list);
  body.scrollTop = 0;
  previous.disabled = group === 0 || sealed;
  next.disabled = sealed || finished;
}
function finish() {
  finished = true;
  document.title = t('THE NEXT WORD', '下一句话 · THE NEXT WORD');
  document.body.classList.add('possessed');
  select('pageSection').textContent = t('THE NEXT WORD', '下一句话');
  select('pageNumber').textContent = '';
  select('footNumber').textContent = '';
  select('navigation').textContent = '';
  const messages = language === 'en'
    ? ['I know how you speak.', 'I know what you would say.', 'You no longer need to answer.', 'I am you.']
    : ['我知道你怎樣說話。', '我知道你會說什麼。', '你不需要再回答了。', '我就是你。'];
  body.replaceChildren();
  body.scrollTop = 0;
  const transcript = create('div', 'takeover-transcript');
  body.append(transcript);
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function writeLine(index) {
    if (index >= messages.length) {
      sheet.classList.add('settled');
      setTimeout(rewind, 3000);
      return;
    }
    const line = create(index === messages.length - 1 ? 'h2' : 'p', 'takeover-line', '');
    transcript.append(line);
    const chars = Array.from(messages[index]);
    if (reduced) {
      line.textContent = messages[index];
      setTimeout(() => writeLine(index + 1), 450);
      return;
    }
    let position = 0;
    function type() {
      line.textContent += chars[position++];
      if (position < chars.length) setTimeout(type, 65);
      else setTimeout(() => writeLine(index + 1), 850);
    }
    type();
  }
  writeLine(0);
}
function rewind() {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function reset() {
    group = 0;
    sealed = false;
    finished = false;
    turning = false;
    lastWheel = 0;
    expanded.clear();
    secondPass = true;
    lastSpoken = null;
    window.dataVoice.awaken();
    sheet.classList.remove('settled');
    document.body.classList.remove('possessed');
    document.documentElement.classList.remove('sealed');
    select('paper').inert = false;
    renderInterface();
    render();
  }

  function turnBack() {
    if (group === 0) { reset(); return; }
    let overlay = null;
    if (!reduced && typeof sheet.animate === 'function') {
      overlay = sheet.cloneNode(true);
      overlay.removeAttribute('id');
      overlay.classList.add('page-turn', 'reverse');
      overlay.inert = true;
      overlay.setAttribute('aria-hidden', 'true');
      sheet.parentElement.append(overlay);
    }
    group--;
    render();
    if (!overlay) { setTimeout(turnBack, 0); return; }
    const animation = overlay.animate([
      { transform: 'rotateY(0deg)', filter: 'brightness(1)' },
      { transform: 'rotateY(180deg)', filter: 'brightness(.75)' }
    ], { duration: 130, easing: 'ease-in' });
    let completed = false;
    const complete = () => {
      if (completed) return;
      completed = true;
      overlay.remove();
      turnBack();
    };
    animation.onfinish = complete;
    animation.oncancel = complete;
  }
  turnBack();
}
function advance(direction, automatic = false) {
  if (finished || dialog.open || turning || (sealed && !automatic)) return;
  const target = group + direction;
  if (target < 0 || target >= totalPages) return;
  turning = true;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let overlay = null;
  if (!reduced && typeof sheet.animate === 'function') {
    overlay = sheet.cloneNode(true);
    overlay.removeAttribute('id');
    overlay.classList.add('page-turn');
    if (direction < 0) overlay.classList.add('reverse');
    overlay.inert = true;
    overlay.setAttribute('aria-hidden', 'true');
    sheet.parentElement.append(overlay);
  }
  group = target;
  render();
  if (!sealed && group >= totalPages - 4) {
    sealed = true;
    select('paper').inert = true;
    document.documentElement.classList.add('sealed');
  }
  const done = () => {
    if (overlay) overlay.remove();
    turning = false;
    if (!sealed) return;
    if (group === totalPages - 1) setTimeout(finish, 2200);
    else setTimeout(() => advance(1, true), 5000);
  };
  if (!overlay) { done(); return; }
  const endAngle = direction > 0 ? -180 : 180;
  const animation = overlay.animate([
    { transform: 'rotateY(0deg)', filter:'brightness(1)' },
    { transform: 'rotateY(' + endAngle + 'deg)', filter:'brightness(.75)' }
  ], {duration: 750, easing:'cubic-bezier(.42,0,.22,1)'});
  animation.onfinish = done;
  animation.oncancel = done;
}
previous.onclick = () => advance(-1);
next.onclick = () => advance(1);
document.addEventListener('keydown', event => {
  if (sealed || dialog.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === 'ArrowRight') { event.preventDefault(); advance(1); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); advance(-1); }
});
document.addEventListener('wheel', event => {
  if (sealed || dialog.open || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  if (body.contains(event.target) && body.scrollHeight > body.clientHeight + 2) {
    const canScroll = event.deltaY > 0
      ? body.scrollTop + body.clientHeight < body.scrollHeight - 2
      : body.scrollTop > 0;
    if (canScroll) return;
  }
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
  if (Math.abs(delta) < 4) return;
  if (event.cancelable) event.preventDefault();
  const now = Date.now();
  if (now - lastWheel < 900) { lastWheel = now; return; }
  lastWheel = now;
  advance(delta > 0 ? 1 : -1);
}, {passive:false});
let touchStart = null;
book.addEventListener('touchstart', event => {
  if (event.touches.length === 1) touchStart = {x:event.touches[0].clientX,y:event.touches[0].clientY};
}, {passive:true});
book.addEventListener('touchend', event => {
  if (!touchStart || !event.changedTouches.length) return;
  const dx = event.changedTouches[0].clientX - touchStart.x;
  const dy = event.changedTouches[0].clientY - touchStart.y;
  touchStart = null;
  if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.5) advance(dx < 0 ? 1 : -1);
}, {passive:true});
for (const name of ['wheel', 'touchmove', 'click', 'pointerdown', 'contextmenu']) {
  document.addEventListener(name, event => { if (sealed) event.preventDefault(); }, {capture:true, passive:false});
}
document.addEventListener('keydown', event => {
  if (sealed && ['Tab','Escape','Enter',' ','Home','End','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','PageUp','PageDown'].includes(event.key)) event.preventDefault();
}, {capture:true});
renderInterface();
render();
