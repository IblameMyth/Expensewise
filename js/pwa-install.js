let deferredInstallPrompt = null;

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

window.addEventListener('appinstalled', () => {
  const installButton = document.getElementById('installAppButton');
  if (installButton) installButton.hidden = true;
});

document.addEventListener('DOMContentLoaded', () => {
  const installButton = document.getElementById('installAppButton');
  if (!installButton) return;

  const isInstalled = window.matchMedia('(display-mode: standalone)').matches ||
    navigator.standalone === true;
  if (isInstalled) {
    installButton.hidden = true;
  }

  installButton.addEventListener('click', async () => {
    if (!deferredInstallPrompt) {
      const isAppleMobile = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      const instructions = isAppleMobile
        ? 'To install ExpenseWise, tap Share in Safari, then choose Add to Home Screen.'
        : 'To install ExpenseWise, open your browser menu and choose Install ExpenseWise or Add to Home screen.';
      window.alert(instructions);
      return;
    }

    const prompt = deferredInstallPrompt;
    deferredInstallPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      if (choice.outcome === 'accepted') installButton.hidden = true;
    } catch (error) {
      console.error('Unable to open the app install prompt:', error);
      window.alert('The install prompt could not be opened. Use your browser menu to install ExpenseWise.');
    }
  });
});

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/service-worker.js')
      .catch(error => console.error('Unable to register the app service worker:', error));
  });
}
