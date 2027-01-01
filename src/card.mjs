// 보내기와 그림 만들기: 첫 화면의 약속과 시간 연말정산이 함께 쓴다
import { debt, esc, josa, minText, worth, EVEN, NONE } from './meet.mjs';

export async function send(url, text) {
  try { if (navigator.share) { await navigator.share({ title: 'SixPick 약속', text, url }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  try { await navigator.clipboard.writeText(`${text}\n${url}`); return 'copy'; } catch { prompt('이 주소를 복사해 친구에게 보내 주세요', url); return true; }
}
/** 시간 장부를 그림 한 장으로: 누가 얼마나 왔는지 막대로 그린다. 휴대폰에서는 바로 보내고, 아니면 내려받는다 */
export async function picture(title, who, hist, box, head = '시간 차용증') {
  const W = 1080, H = 460 + who.length * 170 + 170, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  const sum = who.map((_, i) => hist.reduce((x, h) => x + h.far[i], 0)), top = Math.max(...sum, 1), gap = top - Math.min(...sum), n = (d) => Math.round(d);
  const two = who.length === 2, owe = two && debt(who.map((p) => p.n), sum), even = gap < NONE || (gap <= EVEN && hist.length > 1); // 화면의 셈과 같은 기준
  const end = two ? (even ? '서로 빚 없음' : `${minText(gap)} 빚졌음`) : even ? '우리 지금 비겼어' : `${who[sum.indexOf(top)].n}, ${minText(gap)} 더 걸렸어`;
  if (two) title = even ? `${head === '시간 차용증' ? '시간 완납증' : head} · ${title}` : `${head} · ${owe.from}${josa(owe.from, '은', '는')} ${owe.to}에게`;
  const all = title + end + 'SixPick' + who.map((p) => p.n).join('') + hist.map((h) => h.n).join('');
  await Promise.all(["90px 'Black Han Sans'", "700 40px 'Noto Sans KR'"].map((f) => document.fonts.load(f, all).catch(() => {})));
  const text = (t, x, y, font, color = '#16181d', right = false, max = 900) => { g.font = font; g.fillStyle = color; g.textAlign = right ? 'right' : 'left'; g.fillText(t, x, y, max); };
  g.fillStyle = '#dfe5ea'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff'; g.fillRect(50, 50, W - 100, H - 170); g.lineWidth = 6; g.strokeStyle = '#16181d'; g.strokeRect(50, 50, W - 100, H - 170);
  text(title, 100, 150, "700 42px 'Noto Sans KR'", '#565c66', false, 880);
  text(end, 100, 270, "96px 'Black Han Sans'", '#16181d', false, two ? 660 : 880);
  who.forEach((p, i) => {
    const y = 370 + i * 170;
    text(p.n, 100, y, "700 42px 'Noto Sans KR'"); text(minText(sum[i]), W - 100, y, "700 42px 'Noto Sans KR'", '#16181d', true);
    let x = 100;
    hist.forEach((h, k) => {
      const w = (h.far[i] / top) * (W - 200), now = h.cup || k === hist.findLastIndex((x) => !x.cup);
      g.fillStyle = h.cup ? '#d3261c' : now ? '#16181d' : '#c6ced7'; g.fillRect(x, y + 24, Math.max(0, w - 5), 76);
      g.save(); g.beginPath(); g.rect(x, y + 24, Math.max(0, w - 12), 76); g.clip();
      text(w > 210 ? `${h.n} ${n(h.far[i])}` : w > 70 ? `${n(h.far[i])}` : '', x + 18, y + 76, "700 36px 'Noto Sans KR'", now ? '#fff' : '#16181d'); g.restore();
      x += w;
    });
  });
  // 도장
  if (two) {
    g.save(); g.translate(W - 190, 235); g.rotate(-0.2); g.strokeStyle = g.fillStyle = even ? '#d3261c' : '#16181d'; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.stroke();
    g.textAlign = 'center'; g.font = "54px 'Black Han Sans'"; if (even) { g.fillText('다', 0, -6); g.fillText('갚음', 0, 48); } else { g.fillText('빚', 0, -6); g.fillText('있음', 0, 48); } g.restore();
  }
  text(two ? (even ? '다음 약속도 가운데에서' : `갚는 방법: 다음엔 더 오기, 아니면 커피 ${worth(gap)}어치`) : '이번엔 누가 덜 올까?', 100, H - 170, "700 38px 'Noto Sans KR'", '#565c66');
  text('SixPick', 54, H - 45, "50px 'Black Han Sans'"); text(document.querySelector('link[rel=canonical]').href.replace(/^https?:\/\//, '').split('/').slice(0, 2).join('/'), W - 54, H - 48, "700 32px 'Noto Sans KR'", '#565c66', true);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png')), file = new File([blob], 'sixpick.png', { type: 'image/png' }), url = URL.createObjectURL(blob);
  box.innerHTML = `<img class="card" src="${url}" width="${W}" height="${H}" alt="${esc(`${title}. ${end}. ${who.map((p, i) => `${p.n} ${minText(sum[i])}`).join(', ')}`)}">`;
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); } catch { /* 보내지 않고 닫아도 그림은 남는다 */ } return; }
  Object.assign(document.createElement('a'), { href: url, download: 'sixpick.png' }).click();
  box.insertAdjacentHTML('afterbegin', '<p>그림을 내려받았어요.</p>');
}
