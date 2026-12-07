// College-specific 2D banner. No text: each college gets a brand-colour motif.
const GREEN = '#06120D';
const GREEN_2 = '#0B2A1E';
const GOLD = '#E2AE3E';
const GOLD_2 = '#BE8C15';
const CREAM = '#FCF4E4';

export function createCollegeBanner(container, collegeCode = 'CCM', options = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  container.appendChild(canvas);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0;
  let w = 1, h = 1, dpr = 1;
  const code = String(collegeCode || '').toUpperCase();
  let t0 = performance.now();

  function resize() {
    w = Math.max(1, container.clientWidth);
    h = Math.max(1, container.clientHeight);
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (reduced) draw(0);
  }

  const ro = new ResizeObserver(resize);
  ro.observe(container);
  resize();

  function wave(x, y, amp, freq, speed, offset = 0) {
    ctx.beginPath();
    for (let i = 0; i <= 30; i++) {
      const px = (i / 30) * w;
      const py = y + Math.sin((px / w) * Math.PI * 2 * freq + offset + speed) * amp;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }

  function ccm(time) {
    const cols = 18, rows = 4;
    const nodes = [];
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = 30 + (c / (cols - 1)) * (w - 60);
        const y = 14 + (r / (rows - 1)) * (h - 28);
        nodes.push([x, y]);
        ctx.fillStyle = `rgba(252,244,228,${0.18 + 0.22 * ((c + r) % 3 === 0 ? 1 : 0)})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(226,174,62,.5)';
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        if (c < cols - 1 && (i + r) % 3 === 0) {
          const a = nodes[i], b = nodes[i + 1];
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
        if (r < rows - 1 && i % 2 === 0) {
          const a = nodes[i], b = nodes[i + cols];
          ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
        }
      }
    }
    const sweep = (time * 0.00011) % 1;
    const sx = 30 + sweep * (w - 60);
    const g = ctx.createLinearGradient(sx - 90, 0, sx + 90, 0);
    g.addColorStop(0, 'rgba(226,174,62,0)');
    g.addColorStop(0.5, 'rgba(226,174,62,.7)');
    g.addColorStop(1, 'rgba(226,174,62,0)');
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(sx, 8); ctx.lineTo(sx, h - 8); ctx.stroke();
  }

  function cep(time) {
    const cx = w * 0.64, cy = h * 0.5;
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      const rx = 70 + i * 42, ry = 17 + i * 9;
      ctx.strokeStyle = i === 2 ? 'rgba(226,174,62,.7)' : 'rgba(252,244,228,.18)';
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, Math.sin(time * 0.0002 + i) * .12, 0, Math.PI * 2); ctx.stroke();
      const a = time * 0.0005 * (i % 2 ? -1 : 1) + i * 1.8;
      const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
      ctx.fillStyle = GOLD;
      ctx.beginPath(); ctx.arc(px, py, i === 2 ? 3 : 2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(226,174,62,.25)';
    ctx.beginPath(); ctx.moveTo(0, h * .5); ctx.lineTo(w, h * .5); ctx.stroke();
    for (let x = 20; x < w; x += 46) {
      ctx.fillStyle = 'rgba(252,244,228,.18)';
      ctx.fillRect(x, 12, 1, 5);
      ctx.fillRect(x, h - 17, 1, 5);
    }
  }

  function hex(cx, cy, r, rot = 0) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + i * Math.PI / 3;
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
  }

  function cch(time) {
    const step = 34;
    const rows = 3, cols = Math.ceil(w / step) + 1;
    ctx.lineWidth = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * step + (r % 2 ? step / 2 : 0);
        const y = h / 2 + (r - 1) * 22;
        const pulse = 0.5 + 0.5 * Math.sin(time * 0.001 + c * .4 + r);
        ctx.strokeStyle = `rgba(226,174,62,${.18 + pulse * .28})`;
        hex(x, y, 8 + pulse * 1.5, Math.PI / 6);
        ctx.stroke();
        if (c % 4 === 0) {
          ctx.fillStyle = `rgba(252,244,228,${.25 + pulse * .5})`;
          ctx.beginPath(); ctx.arc(x, y, 1.6, 0, Math.PI * 2); ctx.fill();
        }
      }
    }
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(226,174,62,0)'); g.addColorStop(.5, 'rgba(226,174,62,.15)'); g.addColorStop(1, 'rgba(226,174,62,0)');
    ctx.fillStyle = g; ctx.fillRect(0, h - 8, w, 2);
  }

  function cdb(time) {
    ctx.lineWidth = 1;
    const base = h - 12;
    for (let i = 0; i < 7; i++) {
      const x = 36 + i * ((w - 72) / 6);
      const hh = 22 + (i % 3) * 9;
      const lift = Math.sin(time * .0008 + i) * 2;
      ctx.strokeStyle = i % 2 ? 'rgba(226,174,62,.55)' : 'rgba(252,244,228,.22)';
      ctx.beginPath(); ctx.moveTo(x - 10, base); ctx.lineTo(x - 10, base - hh - lift); ctx.lineTo(x + 10, base - hh - lift); ctx.lineTo(x + 10, base); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, base - hh - lift, 10, Math.PI, 0); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(252,244,228,.14)';
    ctx.beginPath(); ctx.moveTo(14, base); ctx.lineTo(w - 14, base); ctx.stroke();
    ctx.fillStyle = 'rgba(226,174,62,.12)';
    ctx.fillRect(0, 0, w, h);
  }

  function kbs(time) {
    const n = 16;
    const gap = (w - 90) / n;
    for (let i = 0; i < n; i++) {
      const v = .2 + .65 * Math.abs(Math.sin(time * .0006 + i * .6));
      const bh = v * (h - 30);
      const x = 30 + i * gap;
      ctx.fillStyle = i % 4 === 0 ? GOLD : 'rgba(252,244,228,.18)';
      ctx.fillRect(x, h - 12 - bh, gap * .55, bh);
      if (i < n - 1) {
        const v2 = .2 + .65 * Math.abs(Math.sin(time * .0006 + (i + 1) * .6));
        ctx.strokeStyle = 'rgba(226,174,62,.35)';
        ctx.beginPath();
        ctx.moveTo(x + gap * .28, h - 12 - bh);
        ctx.lineTo(x + gap * .28 + gap, h - 12 - v2 * (h - 30));
        ctx.stroke();
      }
    }
    ctx.strokeStyle = 'rgba(252,244,228,.12)';
    ctx.beginPath(); ctx.moveTo(20, h - 12); ctx.lineTo(w - 20, h - 12); ctx.stroke();
  }

  function cpg(time) {
    ctx.lineWidth = 1;
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      ctx.strokeStyle = r === 2 ? 'rgba(226,174,62,.6)' : `rgba(252,244,228,${.12 + r * .04})`;
      wave(0, 16 + r * ((h - 32) / (rows - 1)), 5 + r * 2, 1.1, time * .0004 + r * .5);
    }
    const x = ((time * .00005) % 1.2 - .1) * w;
    ctx.fillStyle = GOLD;
    ctx.beginPath(); ctx.arc(x, h * .5, 2.5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(226,174,62,.3)';
    ctx.beginPath(); ctx.moveTo(x, 8); ctx.lineTo(x, h - 8); ctx.stroke();
  }

  function generic(time) {
    ctx.lineWidth = 1;
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = `rgba(226,174,62,${.12 + i * .07})`;
      ctx.beginPath(); ctx.arc(w * .7, h * .5, 18 + i * 13 + Math.sin(time * .0004 + i) * 2, 0, Math.PI * 2); ctx.stroke();
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, w, h);
    const bg = ctx.createLinearGradient(0, 0, w, 0);
    bg.addColorStop(0, GREEN);
    bg.addColorStop(.55, GREEN_2);
    bg.addColorStop(1, GREEN);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(226,174,62,.1)';
    for (let x = 0; x < w; x += 34) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x - h * .5, h); ctx.stroke();
    }
    ctx.save();
    if (code === 'CCM') ccm(time);
    else if (code === 'CEP') cep(time);
    else if (code === 'CCH') cch(time);
    else if (code === 'CDB') cdb(time);
    else if (code === 'KBS') kbs(time);
    else if (code === 'CPG') cpg(time);
    else generic(time);
    ctx.restore();
    const edge = ctx.createLinearGradient(0, 0, w, 0);
    edge.addColorStop(0, 'rgba(226,174,62,0)'); edge.addColorStop(.5, 'rgba(226,174,62,.45)'); edge.addColorStop(1, 'rgba(226,174,62,0)');
    ctx.fillStyle = edge; ctx.fillRect(0, h - 1.5, w, 1.5);
    ctx.fillStyle = 'rgba(226,174,62,.35)'; ctx.fillRect(0, 0, w, 1);
  }

  function loop(now) {
    draw(now - t0);
    raf = requestAnimationFrame(loop);
  }
  if (!reduced) raf = requestAnimationFrame(loop);
  else draw(0);

  return {
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); canvas.remove(); },
  };
}
