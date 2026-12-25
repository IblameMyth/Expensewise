(() => {
  const main = document.querySelector('main[data-mobile-view]');
  const navigation = document.querySelector('.welcome-mobile-nav');

  if (!main || !navigation) return;

  navigation.addEventListener('click', event => {
    const button = event.target.closest('button[data-home-view]');
    if (!button) return;

    main.dataset.mobileView = button.dataset.homeView;
    navigation.querySelectorAll('button[data-home-view]').forEach(tab => {
      tab.setAttribute('aria-pressed', String(tab === button));
    });
    window.scrollTo(0, 0);
  });
})();
