// 동네마다 손해 성적표: 이 쪽을 친구에게 보낸다
import { send } from './card.mjs';

const b = document.querySelector('#tell');
b.addEventListener('click', async () => {
  const r = await send(location.origin + location.pathname, b.dataset.text);
  if (r === 'copy') document.querySelector('#msg').textContent = '복사했어요. 카톡에 붙여 넣으세요.';
});
