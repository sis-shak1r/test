// firebase-messaging-sw.js — วางไว้ที่โฟลเดอร์เดียวกับ index.html บน GitHub Pages
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: 'AIzaSyDympXGNEhI29Ruhy71pxeuwxlOcoueyag',
  authDomain: 'smart-islam-school.firebaseapp.com',
  projectId: 'smart-islam-school',
  storageBucket: 'smart-islam-school.firebasestorage.app',
  messagingSenderId: '24882421588',
  appId: '1:24882421588:web:8203a395a5ba46f8acf2c1'
});

const ICON = 'https://lh3.googleusercontent.com/d/1pOgallrhJJMuizO8HVw8oAQ992bNAHHe'; // โลโก้แอพ
const messaging = firebase.messaging();

async function loadBitmap(url) {
  try {
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) return null;
    return await createImageBitmap(await r.blob());
  } catch (e) { return null; }
}
function drawCircle(x, img, cx, cy, r) {
  x.save();
  x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.closePath(); x.clip();
  const s = Math.max(2 * r / img.width, 2 * r / img.height);
  const w = img.width * s, h = img.height * s;
  x.drawImage(img, cx - w / 2, cy - h / 2, w, h);
  x.restore();
}
// รูปเพื่อนเป็นวงกลม + โลโก้แอพห้อยมุมขวาล่าง (แบบ Facebook) — ถ้าทำไม่ได้จะคืน null แล้วใช้รูปเพื่อนตรง ๆ
async function composeIcon(pic) {
  try {
    if (!pic || typeof OffscreenCanvas === 'undefined') return null;
    const av = await loadBitmap(pic);
    if (!av) return null;
    const logo = await loadBitmap(ICON);
    const S = 192, c = new OffscreenCanvas(S, S), x = c.getContext('2d');
    drawCircle(x, av, S / 2, S / 2, S / 2 - 6);
    if (logo) {
      const bx = S - 42, by = S - 42;
      x.beginPath(); x.arc(bx, by, 40, 0, Math.PI * 2); x.fillStyle = '#ffffff'; x.fill();
      drawCircle(x, logo, bx, by, 34);
    }
    const blob = await c.convertToBlob({ type: 'image/png' });
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.onerror = () => res(null);
      fr.readAsDataURL(blob);
    });
  } catch (e) { return null; }
}

// ข้อความมาตอนแอพปิด/อยู่เบื้องหลัง (เซิร์ฟเวอร์ส่งแบบ data-only)
messaging.onBackgroundMessage(async (payload) => {
  const d = payload.data || {};
  const isChat = d.type === 'chat';
  let icon = ICON;
  if (d.icon) icon = (await composeIcon(d.icon)) || d.icon;
  const opts = {
    body: d.body || '',
    icon: icon,
    badge: ICON,
    tag: isChat ? 'c-' + d.roomId : 'n-' + (d.notificationId || Date.now()),
    renotify: true,
    data: { type: d.type || 'notification', id: d.notificationId || '', roomId: d.roomId || '', link: d.link || '' }
  };
  if (d.image) opts.image = d.image;
  return self.registration.showNotification(d.title || 'KSW Teacher', opts);
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  event.waitUntil((async () => {
    const wins = await clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of wins) {
      if ('focus' in c) {
        await c.focus();
        c.postMessage(d.type === 'chat' ? { type: 'open-chat', roomId: d.roomId } : { type: 'open-notification', id: d.id });
        return;
      }
    }
    const base = self.registration.scope;
    const url = d.type === 'chat'
      ? base + '?c=' + encodeURIComponent(d.roomId)
      : base + (d.id ? '?n=' + encodeURIComponent(d.id) : '');
    await clients.openWindow(url);
  })());
});
