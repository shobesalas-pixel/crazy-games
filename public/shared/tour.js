/**
 * Crazy Games — Interactive First-Time App Tour (Spotlight Walkthrough).
 * Lightweight, zero-dependency, works offline on Android / iOS / Web.
 */

import { t } from './i18n.js';

const TOUR_KEY = 'cg_tour_done_v1';

export const TOUR_STEPS = [
  { selector: '.games-grid', titleKey: 'tour_1_t', bodyKey: 'tour_1_b' },
  { selector: '#playVsBotBtn', titleKey: 'tour_2_t', bodyKey: 'tour_2_b' },
  { selector: '.transport-grid', titleKey: 'tour_3_t', bodyKey: 'tour_3_b' },
  { selector: '#settingsBtn', titleKey: 'tour_5_t', bodyKey: 'tour_5_b' },
];

let activeOverlay = null;
let activeIdx = 0;

export function hasSeenTour() {
  try {
    return localStorage.getItem(TOUR_KEY) === '1';
  } catch {
    return false;
  }
}

export function markTourSeen() {
  try {
    localStorage.setItem(TOUR_KEY, '1');
  } catch {}
}

export function stopAppTour() {
  if (activeOverlay) {
    activeOverlay.remove();
    activeOverlay = null;
  }
  document.querySelectorAll('.tour-highlight').forEach((el) => el.classList.remove('tour-highlight'));
}

export function startAppTour(onDone) {
  stopAppTour();
  activeIdx = 0;

  const renderStep = () => {
    document.querySelectorAll('.tour-highlight').forEach((el) => el.classList.remove('tour-highlight'));
    const step = TOUR_STEPS[activeIdx];
    const target = document.querySelector(step.selector);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      target.classList.add('tour-highlight');
    }

    if (!activeOverlay) {
      activeOverlay = document.createElement('div');
      activeOverlay.className = 'tour-backdrop';
      document.body.appendChild(activeOverlay);
    }

    const isFirst = activeIdx === 0;
    const isLast = activeIdx === TOUR_STEPS.length - 1;

    activeOverlay.innerHTML = `
      <div class="tour-card">
        <div class="tour-head">
          <span class="badge badge-sky">Tour ${activeIdx + 1}/${TOUR_STEPS.length}</span>
          <button type="button" class="btn btn-sm btn-ghost" id="tourSkip">${t('skip')}</button>
        </div>
        <h3 style="margin:6px 0 4px;font-size:17px;">${t(step.titleKey)}</h3>
        <p style="margin:0;font-size:13px;color:#cbd5e1;line-height:1.5;">${t(step.bodyKey)}</p>
        <div class="tour-dots">
          ${TOUR_STEPS.map((_, i) => `<span class="tour-dot ${i === activeIdx ? 'active' : ''}"></span>`).join('')}
        </div>
        <div class="form-row">
          <button type="button" class="btn btn-sm btn-ghost" id="tourPrev" ${isFirst ? 'disabled' : ''}>${t('tour_back')}</button>
          <button type="button" class="btn btn-sm btn-primary" id="tourNext" style="flex:1;">${isLast ? t('tour_done') : t('tour_next')}</button>
        </div>
      </div>
    `;

    activeOverlay.querySelector('#tourSkip')?.addEventListener('click', finish);
    activeOverlay.querySelector('#tourPrev')?.addEventListener('click', () => {
      if (activeIdx > 0) { activeIdx -= 1; renderStep(); }
    });
    activeOverlay.querySelector('#tourNext')?.addEventListener('click', () => {
      if (isLast) finish();
      else { activeIdx += 1; renderStep(); }
    });
  };

  const finish = () => {
    markTourSeen();
    stopAppTour();
    if (typeof onDone === 'function') onDone();
  };

  renderStep();
}
