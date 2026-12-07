const FEMALE = ['CCM', 'CCH', 'CDB', 'KBS', 'CEP', 'CPG'];
const MALE = ['CPG', 'CCH', 'CDB', 'KBS', 'CCM', 'CEP'];

export function createSeatOverlay(container, options = {}) {
  const profile = options.profile || {};
  const seat = profile.seat || {};
  const seatMap = options.seatMap || {};
  let lang = options.lang || 'ar';
  let built = false;

  function pinStyle() {
    const code = String(seat.zone || '');
    const [college, suffix] = code.split('-');
    const female = suffix?.startsWith('F');
    const degree = suffix?.endsWith('B') ? 'B' : 'G';
    const order = female ? FEMALE : MALE;
    const index = Math.max(0, order.indexOf(college));
    const stats = seatMap[code] || { rows: 1, seats: 1 };
    const maxSeat = Math.max(1, Number(stats.seats) || 1);
    let left, top;
    if (female) {
      left = 20 + (index + .5) * (60 / 6);
      top = degree === 'B' ? 20 : 26;
    } else {
      left = 18 + ((Number(seat.number || 1) - .5) / maxSeat) * 64;
      top = 31 + (index + .5) * (49 / 6) + (degree === 'B' ? -2.8 : 2.8);
    }
    return { left: `${left}%`, top: `${top}%` };
  }

  function render() {
    container.innerHTML = `
      <div class="plan">
        <img src="/static/img/sources/seating-plan.png" alt="" loading="lazy">
        <span class="pin" style="left:${pinStyle().left};top:${pinStyle().top}"></span>
      </div>
      <div class="cap">
        <span>${lang === 'ar' ? 'مقعدك' : 'Your seat'}</span>
        <b>${seat.zone || ''} · ${seat.row || ''}-${seat.number || ''}</b>
      </div>`;
    built = true;
  }

  render();

  return {
    setLang(next) {
      lang = next;
      if (built) render();
    },
    dispose() { container.innerHTML = ''; },
  };
}
