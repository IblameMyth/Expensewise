(() => {
  const main = document.getElementById('main-content');
  const navigation = document.querySelector('.mobile-app-nav');
  const title = document.getElementById('mobile-page-title');
  const titles = {
    overview: 'Daily expenses',
    add: 'Add expense',
    history: 'Expense history',
    categories: 'Manage categories',
    budget: 'Monthly budget'
  };

  if (!main || !navigation) return;

  navigation.addEventListener('click', event => {
    const button = event.target.closest('button[data-mobile-tab]');
    if (!button) return;

    main.dataset.mobileTab = button.dataset.mobileTab;
    if (title) title.textContent = titles[button.dataset.mobileTab];
    navigation.querySelectorAll('button[data-mobile-tab]').forEach(tab => {
      tab.setAttribute('aria-pressed', String(tab === button));
    });
    window.scrollTo(0, 0);
  });
})();
