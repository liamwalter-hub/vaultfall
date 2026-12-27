// Loads the game, reports problems on screen, and keeps an offline copy up to date.
const go = document.querySelector('#go');
import('./main.js').catch((e) => {
  console.error(e);
  go.disabled = false;
  go.textContent = "Couldn't load. Tap to try again";
  go.onclick = () => location.reload();
});

if ('serviceWorker' in navigator && window.isSecureContext) {
  const button = document.querySelector('#update');
  let asked = false;
  const offer = (worker) => {
    button.hidden = false;
    button.onclick = () => {
      asked = true;
      worker.postMessage('use-new-version');
    };
  };
  navigator.serviceWorker
    .register('sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
      const watch = (worker) =>
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) offer(worker);
        });
      watch(reg.installing);
      reg.addEventListener('updatefound', () => watch(reg.installing));
      const check = () => document.hidden || reg.update().catch(() => {}); // fails quietly when offline
      check();
      document.addEventListener('visibilitychange', check);
    })
    .catch((e) => console.warn('Offline play is not available:', e));
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (asked) location.reload();
  });
}
