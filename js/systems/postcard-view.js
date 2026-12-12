import '../../css/postcard-trail.css';
import { postcardArt } from './postcard-art.js';

// Only a detail is shown on the front. Accessible clues describe the same detail,
// not the answer. A failed illustration leaves the postal motif + text playable.
const DETAILS = {
  dgjs: ['17% 91%', '金色手鈴 · Little golden bells'],
  fruit: ['28% 74%', '一箱鮮果 · A crate of fruit'],
  park: ['68% 62%', '粉紅色的羽毛 · Pink feathers'],
  clock: ['50% 45%', '紅磚與指針 · Brickwork and hands'],
  ferry: ['47% 56%', '綠白色的甲板 · Green and white decks'],
  junk: ['52% 40%', '紅色的帆 · Red sails'],
  tram: ['48% 64%', '綠色車身 · A green carriage'],
  wheel: ['32% 32%', '紅色車廂 · A red cabin'],
  bank: ['50% 53%', '十字鋼架 · Crossing beams'],
};

export function mountAlbum({ doc, stage, status, trail, back, onReward, onReplay, onCorrect, points }) {
  const el = (tag, text = '', className = '') => {
    const node = doc.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const button = (text, action, className = 'pc-button') => {
    const b = el('button', text, className);
    b.type = 'button';
    b.dataset.postcardAction = action;
    return b;
  };
  const panel = el('section', '', 'pc-trail');
  const heading = el('h3');
  heading.tabIndex = -1;
  heading.setAttribute('aria-describedby', 'postcard-description');
  const description = el('p');
  description.id = 'postcard-description';
  const feedback = el('p', '', 'pc-feedback');
  feedback.setAttribute('role', 'status');
  feedback.setAttribute('aria-atomic', 'true');
  stage.replaceChildren(panel, back);
  const focus = () => {
    const scroll = stage.closest('[data-dialog-scroll]');
    if (scroll) scroll.scrollTop = 0;
    heading.focus({ preventScroll: true });
  };
  const name = card => card.zh + ' · ' + card.en;
  const picture = (card, kind) => {
    const frame = el('span', '', 'pc-picture pc-' + kind);
    const img = el('img');
    const [origin, detail] = DETAILS[card.id];
    img.alt = kind === 'detail' ? detail : name(card);
    img.width = 480;
    img.height = 320;
    img.decoding = 'async';
    if (kind === 'detail') img.style.transformOrigin = origin;
    img.addEventListener('error', () => {
      img.remove();
      frame.classList.add('pc-missing');
      frame.append(el('span', kind === 'detail' ? detail : name(card)));
    }, { once: true });
    img.src = postcardArt(card.id);
    frame.append(img);
    if (kind === 'reveal') {
      const stamp = el('span', '香 港', 'pc-stamp');
      stamp.append(el('b', '★'), el('span', 'HONG KONG'));
      stamp.setAttribute('aria-hidden', 'true');
      frame.append(stamp);
    }
    return frame;
  };
  function question() {
    const { area, target, choices } = trail.stop;
    heading.textContent = trail.round + '/' + trail.total + ' · ' + area;
    description.textContent = target.clue;
    const note = el('div', '', 'pc-note');
    note.append(heading, description);
    const face = el('div', '', 'pc-face');
    face.append(picture(target, 'detail'), note);
    const list = el('div', '', 'pc-choices');
    list.setAttribute('role', 'group');
    list.setAttribute('aria-labelledby', 'postcard-description');
    for (const choice of choices) {
      const b = button(name(choice), 'guess');
      b.dataset.postcardChoice = choice.id;
      list.append(b);
    }
    feedback.textContent = '';
    panel.dataset.view = 'question';
    panel.replaceChildren(face, list, button('💡 看提示 · Read a hint', 'hint'), feedback);
    status.textContent = '郵印 · Stamps ' + trail.stamps.length + '/' + trail.total;
    focus();
  }
  function stamp() {
    const { target } = trail.stop;
    heading.textContent = name(target);
    description.textContent = target.fact;
    const note = el('div', '', 'pc-note');
    const next = button(trail.round === trail.total ? '領取獎勵 · Collect reward' : '下一張 · Next postcard', 'next', 'pc-primary');
    note.append(heading, description, next);
    panel.dataset.view = 'stamp';
    panel.replaceChildren(picture(target, 'reveal'), note);
    status.textContent = '已蓋印 · Stamped: ' + trail.round + '/' + trail.total;
    focus();
  }
  function album(selected, first = false) {
    const cards = trail.stamps;
    heading.textContent = '我的明信片 · My postcards';
    description.textContent = name(cards[selected]);
    const note = el('div', '', 'pc-note');
    const thumbs = el('div', '', 'pc-thumbs');
    for (const [i, card] of cards.entries()) {
      const b = button('', 'view', 'pc-thumb');
      b.dataset.index = String(i);
      b.setAttribute('aria-pressed', String(i === selected));
      b.append(picture(card, 'thumb-picture'));
      thumbs.append(b);
    }
    note.append(heading, thumbs, description, button('新路線 · Play again', 'replay', 'pc-primary'));
    panel.dataset.view = 'album';
    panel.replaceChildren(picture(cards[selected], 'reveal'), note);
    if (first) focus();
    else thumbs.children[selected].focus({ preventScroll: true });
  }
  function click(event) {
    const b = event.target.closest('button');
    if (!b || b.disabled || !panel.contains(b)) return;
    switch (b.dataset.postcardAction) {
      case 'hint':
        feedback.textContent = '💡 ' + trail.stop.target.hint;
        feedback.scrollIntoView({ block: 'nearest' });
        break;
      case 'guess': {
        const result = trail.guess(b.dataset.postcardChoice);
        if (result === 'correct') { onCorrect(); stamp(); }
        if (result === 'retry') {
          b.disabled = true;
          feedback.textContent = '再試試 · Try again. ' + trail.stop.target.hint;
          panel.querySelector('[data-postcard-choice]:not(:disabled)')?.focus();
          feedback.scrollIntoView({ block: 'nearest' });
        }
        break;
      }
      case 'next': {
        const result = trail.advance();
        if (result === 'next') question();
        if (result === 'complete') {
          album(0, true);
          status.textContent = '旅程獎勵 · Trail reward: +' + points;
          onReward(points);
        }
        break;
      }
      case 'view': album(Number(b.dataset.index)); break;
      case 'replay': onReplay(); break;
    }
  }
  panel.addEventListener('click', click);
  question();
  return () => panel.removeEventListener('click', click);
}
