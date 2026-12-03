/*
 * FCQ shared page behaviour: header menu, theme and dark mode, number roll,
 * reveal on scroll, and the short curtain shown when moving between pages.
 * Each page script declares `class Component extends FcqPage` and defines
 * pageVals() (the values its template reads), plus optional pageDidMount(),
 * pageDidUpdate() and pageWillUnmount().
 */
class FcqPage extends DCLogic {
  fcqMenu(e, open) {
    if (typeof document === 'undefined') return;
    const el = e && e.target && e.target.closest ? e.target : null;
    let dlg = null;
    if (open) {
      const root = el ? el.closest('#top') : null;
      dlg = (root || document).querySelector('dialog.menu');
    } else {
      dlg = (el && el.closest('dialog')) || document.querySelector('dialog.menu[open]');
    }
    if (!dlg) return;
    if (open && !dlg.open) { if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', ''); }
    if (!open && dlg.open) { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }
  }
  fcqReveal() {
    if (typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') return;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const root = this.fcqEl || (typeof document !== 'undefined' ? document.getElementById('top') : null);
    if (!root || !root.querySelectorAll) return;
    if (!root.querySelector('.reveal, .reveal-kids')) return;
    const vh = window.innerHeight || 0;
    const rect = root.getBoundingClientRect ? root.getBoundingClientRect() : null;
    if (!vh || !rect || rect.height <= vh * 1.15) return;
    if (this.fcqIO) this.fcqIO.disconnect();
    this.fcqRootEl = root;
    this.fcqSeen = typeof WeakSet !== 'undefined' ? new WeakSet() : null;
    root.setAttribute('data-io', 'on');
    this.fcqIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-in');
        if (this.fcqIO) this.fcqIO.unobserve(en.target);
        this.fcqFlowReveal(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0 });
    this.fcqScan();
  }
  fcqScan() {
    if (!this.fcqIO || !this.fcqRootEl) return;
    const els = this.fcqRootEl.querySelectorAll('.reveal:not(.is-in), .reveal-kids:not(.is-in)');
    els.forEach((el) => {
      if (this.fcqSeen) { if (this.fcqSeen.has(el)) return; this.fcqSeen.add(el); }
      this.fcqIO.observe(el);
    });
  }
  componentDidUpdate() {
    this.fcqScan();
    this.fcqFlow();
    if (this.pageDidUpdate) this.pageDidUpdate();
  }
  componentDidMount() {
    this.fcqReveal();
    this.fcqFlow();
    if (typeof window !== 'undefined' && window.addEventListener) {
      this.fcqStoreFn = (e) => {
        if (!e) return;
        if (e.key === 'fcq-theme' && this.fcqThemeOk(e.newValue)) this.setState({ fcqTheme: e.newValue });
        if (e.key === 'fcq-mode' && this.fcqModeOk(e.newValue)) this.setState({ fcqMode: e.newValue });
      };
      window.addEventListener('storage', this.fcqStoreFn);
    }
    this.fcqPtMount();
    if (this.pageDidMount) this.pageDidMount();
  }
  fcqThemeOk(k) {
    return k === 'green' || k === 'blue' || k === 'violet' || k === 'pink' || k === 'orange';
  }
  fcqThemeRead() {
    try { return typeof localStorage !== 'undefined' ? (localStorage.getItem('fcq-theme') || '') : ''; } catch (e) { return ''; }
  }
  fcqSetTheme(key) {
    if (!this.fcqThemeOk(key)) return;
    this.setState({ fcqTheme: key });
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('fcq-theme', key); } catch (e) {}
  }
  fcqModeOk(m) {
    return m === 'light' || m === 'dark';
  }
  fcqModeRead() {
    try { return typeof localStorage !== 'undefined' ? (localStorage.getItem('fcq-mode') || '') : ''; } catch (e) { return ''; }
  }
  fcqSetMode(m) {
    if (!this.fcqModeOk(m)) return;
    this.setState({ fcqMode: m });
    try { if (typeof localStorage !== 'undefined') localStorage.setItem('fcq-mode', m); } catch (e) {}
  }
  fcqNum(value, o) {
    o = o || {};
    const dec = o.dec || 0;
    const fmt = (x) => {
      const s = Math.abs(x).toFixed(dec).split('.');
      const w = o.group === false ? s[0] : s[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
      return (x < 0 ? '-' : '') + (s.length > 1 ? w + '.' + s[1] : w);
    };
    const isD = (c) => c >= '0' && c <= '9';
    const str = fmt(value);
    const hasFrom = typeof o.from === 'number' && isFinite(o.from);
    const fch = hasFrom ? fmt(o.from).split('') : [];
    const ch = str.split('');
    const off = fch.length - ch.length;
    const cols = [];
    for (let i = ch.length; i < (o.width || 0); i++) cols.push({ cls: 'nf-c nf-e', d: '', f: '', ch: '' });
    ch.forEach((c, i) => {
      const f = fch[i + off];
      cols.push({ cls: isD(c) ? 'nf-c nf-d' : 'nf-c nf-s', d: isD(c) ? c : '', f: isD(c) ? (f !== undefined && isD(f) ? f : (hasFrom ? '0' : c)) : '', ch: c });
    });
    const pre = o.pre || '';
    const suf = o.suf || '';
    return { id: o.id || 'nf', v: String(value), from: hasFrom ? String(o.from) : '', delay: String(o.delay || 0), dur: String(o.dur || 0), cont: o.cont ? 'on' : '', pre: pre, suf: suf, label: o.label || (pre + str + suf), cols: cols };
  }
  fcqStill() {
    return this.fcqReduced() || typeof Element === 'undefined' || !Element.prototype.animate;
  }
  fcqGated(box) {
    if (this.fcqHoldNow()) return true;
    if (!this.fcqIO || !box.closest) return false;
    const host = box.closest('.reveal, .reveal-kids');
    return !!host && !host.classList.contains('is-in');
  }
  fcqFlow() {
    const root = this.fcqEl;
    if (!root || !root.querySelectorAll) return;
    if (!this.fcqNf) this.fcqNf = {};
    const still = this.fcqStill();
    root.querySelectorAll('.nf[data-nf]').forEach((box) => {
      const id = box.getAttribute('data-nf');
      const cols = Array.prototype.slice.call(box.querySelectorAll('.nf-c'));
      const ds = cols.map((c) => c.getAttribute('data-d') || '');
      const v = parseFloat(box.getAttribute('data-v'));
      let rec = this.fcqNf[id];
      if (!rec) {
        rec = this.fcqNf[id] = { v: v, ds: ds, anims: [], pending: !still && (box.getAttribute('data-from') || '') !== '' };
        if (rec.pending && !this.fcqGated(box)) { rec.pending = false; this.fcqIntro(box, rec); }
        return;
      }
      const old = rec.ds;
      const trend = isNaN(v) || isNaN(rec.v) || v === rec.v ? 0 : (v > rec.v ? 1 : -1);
      rec.v = v;
      rec.ds = ds;
      if (ds.length === old.length && ds.every((d, i) => d === old[i])) return;
      rec.pending = false;
      if (still) { this.fcqStop(rec); return; }
      this.fcqRoll(cols, old, ds, trend, box.getAttribute('data-cont') === 'on', parseFloat(box.getAttribute('data-dur')) || 650, 0, rec);
    });
  }
  fcqFlowReveal(el) {
    if (!this.fcqNf || !el || !el.querySelectorAll) return;
    el.querySelectorAll('.nf[data-nf]').forEach((box) => {
      const rec = this.fcqNf[box.getAttribute('data-nf')];
      if (rec && rec.pending && !this.fcqGated(box)) { rec.pending = false; this.fcqIntro(box, rec); }
    });
  }
  fcqIntro(box, rec) {
    const cols = Array.prototype.slice.call(box.querySelectorAll('.nf-c'));
    const ds = cols.map((c) => c.getAttribute('data-d') || '');
    const fs = cols.map((c) => c.getAttribute('data-f') || '');
    const v = parseFloat(box.getAttribute('data-v'));
    const f = parseFloat(box.getAttribute('data-from'));
    const trend = isNaN(v) || isNaN(f) || v >= f ? 1 : -1;
    this.fcqRoll(cols, fs, ds, trend, true, 1100, parseFloat(box.getAttribute('data-delay')) || 0, rec);
  }
  fcqRoll(cols, old, ds, trend, cont, dur, delay, rec) {
    const shift = ds.length - old.length;
    for (let i = 0; i < ds.length; i++) {
      const col = cols[i];
      const d = ds[i];
      const j = i - shift;
      const o = j >= 0 && j < old.length ? old[j] : '';
      if (!col || !col.classList || !col.classList.contains('nf-d') || d === '') { this.fcqCancel(rec, i); continue; }
      if (o === '') { this.fcqCancel(rec, i); this.fcqGrow(col, dur); continue; }
      const a = Number(o);
      const b = Number(d);
      const dir = trend || (b >= a ? 1 : -1);
      const diff = dir > 0 ? (b - a + 10) % 10 : (a - b + 10) % 10;
      let steps = diff;
      if (cont) {
        const np = parseInt(ds.slice(0, i + 1).join('') || '0', 10);
        const op = j >= 0 ? parseInt(old.slice(0, j + 1).join('') || '0', 10) : 0;
        const tr = Math.abs(np - op);
        steps = tr >= diff + 10 ? diff + 10 : Math.max(diff, tr);
      }
      if (!steps) continue;
      this.fcqSpin(col, rec, i, a, b, steps, dir, dur, delay);
    }
  }
  fcqSpin(col, rec, i, a, b, steps, dir, dur, delay) {
    const r = col.querySelector ? col.querySelector('.nf-r') : null;
    if (!r || !r.animate) return;
    let q = 20 + a;
    let t = null;
    const prev = rec.anims[i];
    if (prev && prev.el === r && prev.anim && prev.anim.playState === 'running' && typeof getComputedStyle !== 'undefined') {
      const m = getComputedStyle(r).transform || '';
      const h = r.offsetHeight / 50;
      if (m.indexOf('matrix') === 0 && h) {
        const nums = m.slice(m.indexOf('(') + 1, m.lastIndexOf(')')).split(',');
        const ty = parseFloat(nums.length === 16 ? nums[13] : nums[5]);
        if (!isNaN(ty)) {
          q = ((-ty / h - 20) % 10 + 10) % 10 + 20;
          t = 20 + b;
          if (dir > 0) { while (t < q - 0.01) t += 10; } else { while (t > q + 0.01) t -= 10; }
        }
      }
    }
    this.fcqCancel(rec, i);
    if (t === null) t = q + dir * steps;
    if (Math.abs(t - q) < 0.01) return;
    const tf = (x) => 'translateY(' + (-x * 2).toFixed(3) + '%)';
    const anim = r.animate([{ transform: tf(q) }, { transform: tf(t) }], { duration: dur, delay: delay || 0, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' });
    rec.anims[i] = { el: r, anim: anim };
    anim.onfinish = () => { if (rec.anims[i] && rec.anims[i].anim === anim) rec.anims[i] = null; };
  }
  fcqCancel(rec, i) {
    const prev = rec.anims[i];
    if (!prev) return;
    try { prev.anim.cancel(); } catch (e) {}
    rec.anims[i] = null;
  }
  fcqStop(rec) {
    for (let i = 0; i < rec.anims.length; i++) this.fcqCancel(rec, i);
  }
  fcqGrow(col, dur) {
    if (!col.animate || typeof getComputedStyle === 'undefined') return;
    const w = getComputedStyle(col).width || '';
    if (w.indexOf('px') < 0) return;
    col.animate([{ width: '0px', opacity: 0 }, { width: w, opacity: 1 }], { duration: dur, easing: 'cubic-bezier(.22,1,.36,1)' });
  }
  componentWillUnmount() {
    if (this.fcqIO) { this.fcqIO.disconnect(); this.fcqIO = null; }
    if (this.fcqStoreFn && typeof window !== 'undefined' && window.removeEventListener) window.removeEventListener('storage', this.fcqStoreFn);
    this.fcqStoreFn = null;
    this.fcqPtStop();
    if (this.pageWillUnmount) this.pageWillUnmount();
  }
  fcqReduced() {
    return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  fcqPointer(e) {
    if (!e || e.pointerType === 'touch') return;
    const el = e.target && e.target.closest ? e.target.closest('.spot, .stage, .iso') : null;
    if (this.fcqHot && this.fcqHot !== el) this.fcqCool(this.fcqHot);
    this.fcqHot = el;
    if (el && el.getBoundingClientRect) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
        const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
        el.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        el.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
        if (!this.fcqReduced()) {
          el.style.setProperty('--mx', (x * 2 - 1).toFixed(3));
          el.style.setProperty('--my', (y * 2 - 1).toFixed(3));
        }
        if (el.getAttribute('data-hot') !== 'on') el.setAttribute('data-hot', 'on');
      }
    }
    if (this.pagePointer) this.pagePointer(e);
  }
  fcqCool(el) {
    if (!el || !el.style) return;
    el.style.setProperty('--mx', '0');
    el.style.setProperty('--my', '0');
    el.removeAttribute('data-hot');
  }
  fcqPointerLeave() {
    if (this.fcqHot) this.fcqCool(this.fcqHot);
    this.fcqHot = null;
    if (this.pageLeave) this.pageLeave();
  }
  renderVals() {
    if (!this.fcqRootRef) this.fcqRootRef = (el) => { this.fcqEl = el; };
    if (!this.fcqTapFn) this.fcqTapFn = (e) => this.fcqTap(e);
    if (!this.fcqMoveFn) {
      this.fcqMoveFn = (e) => this.fcqPointer(e);
      this.fcqLeaveFn = () => this.fcqPointerLeave();
      this.fcqFocusInFn = (e) => { if (this.pageFocus) this.pageFocus(e); };
      this.fcqFocusOutFn = (e) => { if (this.pageBlur) this.pageBlur(e); };
    }
    const v = this.pageVals();
    const fst0 = this.state || {};
    v.fcqRoot = this.fcqRootRef;
    v.fcqMove = this.fcqMoveFn;
    v.fcqLeave = this.fcqLeaveFn;
    v.fcqFocusIn = this.fcqFocusInFn;
    v.fcqFocusOut = this.fcqFocusOutFn;
    v.fcqTap = this.fcqTapFn;
    const ptState = fst0.fcqPt || '';
    v.ptShow = this.fcqPtPlan() && ptState !== 'done';
    v.ptPhase = ptState === 'out' ? 'out' : 'in';
    v.fcqHold = this.fcqHoldNow() ? 'on' : '';
    if (this.fcqTheme0 === undefined) this.fcqTheme0 = this.fcqThemeRead();
    const fst = this.state || {};
    let theme = fst.fcqTheme || this.fcqTheme0 || 'green';
    if (!this.fcqThemeOk(theme)) theme = 'green';
    v.fcqTheme = theme;
    if (this.fcqMode0 === undefined) this.fcqMode0 = this.fcqModeRead();
    let mode = fst.fcqMode || this.fcqMode0 || 'light';
    if (!this.fcqModeOk(mode)) mode = 'light';
    v.fcqMode = mode;
    v.modeLight = mode === 'light' ? 'true' : 'false';
    v.modeDark = mode === 'dark' ? 'true' : 'false';
    v.pickLight = () => this.fcqSetMode('light');
    v.pickDark = () => this.fcqSetMode('dark');
    v.themes = [['green', '초록'], ['blue', '파랑'], ['violet', '보라'], ['pink', '분홍'], ['orange', '주황']].map((t) => ({ label: t[1], cls: 'pal-sw pal-' + t[0], pressed: t[0] === theme ? 'true' : 'false', pick: () => this.fcqSetTheme(t[0]) }));
    v.palShow = !!fst.fcqPal;
    v.palOpen = fst.fcqPal ? 'true' : 'false';
    v.togglePal = () => this.setState({ fcqPal: !(this.state || {}).fcqPal });
    v.closePal = () => this.setState({ fcqPal: false });
    v.palKey = (e) => {
      if (!e || e.key !== 'Escape') return;
      if (e.stopPropagation) e.stopPropagation();
      this.setState({ fcqPal: false });
      const b = this.fcqEl && this.fcqEl.querySelector ? this.fcqEl.querySelector('.pal-btn') : null;
      if (b && b.focus) b.focus();
    };
    v.openMenu = (e) => { if ((this.state || {}).fcqPal) this.setState({ fcqPal: false }); this.fcqMenu(e, true); };
    v.closeMenu = (e) => this.fcqMenu(e, false);
    return v;
  }
  // ---- moving between FCQ pages: a short liquid curtain on the page you arrive at ----
  fcqTap(e) {
    const a = e && e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    const h = a.getAttribute('href') || '';
    if (!/^[\w-]+\.html(?:#.*)?$/.test(h)) return;
    try { if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('fcq-nav', String(Date.now())); } catch (err) {}
  }
  fcqNavArrived() {
    if (this.fcqNav0 !== undefined) return this.fcqNav0;
    let t = 0;
    try { t = typeof sessionStorage !== 'undefined' ? Number(sessionStorage.getItem('fcq-nav') || 0) : 0; } catch (e) { t = 0; }
    const age = Date.now() - t;
    this.fcqNav0 = t > 0 && age >= 0 && age < 4000;
    return this.fcqNav0;
  }
  fcqPtPlan() {
    if (this.fcqPt0 !== undefined) return this.fcqPt0;
    this.fcqPt0 = typeof window !== 'undefined' && !this.fcqReduced() && !this.fcqStill() && this.fcqNavArrived();
    return this.fcqPt0;
  }
  fcqPtMount() {
    if (!this.fcqPtPlan()) return;
    this.fcqPtT = setTimeout(() => {
      this.fcqPtGo = true;
      this.setState({ fcqPt: 'out' });
      this.fcqRelease();
      this.fcqPtT = setTimeout(() => { this.fcqPtT = 0; this.setState({ fcqPt: 'done' }); }, 820);
    }, 160);
  }
  fcqPtStop() {
    if (this.fcqPtT) clearTimeout(this.fcqPtT);
    this.fcqPtT = 0;
  }
  // true while a curtain or an intro still covers the page: entrance animations wait for it
  fcqHoldNow() {
    if (this.fcqPtPlan() && !this.fcqPtGo) return true;
    return !!(this.pageHold && this.pageHold());
  }
  fcqRelease() {
    if (this.fcqHoldNow()) return;
    if (this.fcqEl) this.fcqFlowReveal(this.fcqEl);
  }
}
window.FcqPage = FcqPage;
