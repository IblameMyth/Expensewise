function formatMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function showDailyExpenseMessage(message, isError) {
  const messageElement = document.getElementById('dailyExpenseMessage');
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.style.color = isError ? '#fca5a5' : 'var(--muted)';
}

function showCategoryMessage(message, isError, elementId = 'categoryMessage') {
  const messageElement = document.getElementById(elementId);
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.style.color = isError ? '#fca5a5' : 'var(--muted)';
}

function getDailyExpenseErrorMessage(error, fallback) {
  if (error && typeof error.code === 'string' && error.code.endsWith('permission-denied')) {
    return 'Firebase denied access. Please sign in again or ask the app owner to publish the Firestore rules.';
  }
  return error && error.message ? error.message : fallback;
}

let currentCategories = [];
let categoriesLoaded = false;
let categoryMutationVersion = 0;
let expenseMutationVersion = 0;

function isExplicitGuestMode() {
  if (typeof window.expenseWiseGuestMode === 'boolean') {
    return window.expenseWiseGuestMode;
  }
  return Boolean(window.sessionStorage &&
    window.sessionStorage.getItem('expenseWiseGuestMode') === 'true');
}

async function refreshExpenseCategories(loadedCategories) {
  const categorySelect = document.getElementById('expenseCategory');
  const categories = loadedCategories || await window.DailyExpenseService.getCategories();
  currentCategories = categories;
  categoriesLoaded = true;
  const selected = categorySelect ? categorySelect.value : '';
  if (categorySelect) {
    categorySelect.replaceChildren();

    const placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = categories.length ? 'Select a category' : 'Create a category first';
    categorySelect.appendChild(placeholder);

    categories.forEach(category => {
      const option = document.createElement('option');
      option.value = category.name;
      option.textContent = category.name;
      categorySelect.appendChild(option);
    });

    categorySelect.value = categories.some(category => category.name === selected) ? selected : '';
    categorySelect.disabled = categories.length === 0;
  }

  const categoryList = document.getElementById('categoryList');
  if (categoryList) {
    categoryList.replaceChildren();
    categories.forEach(category => {
      const item = document.createElement('div');
      item.className = 'category-item';
      const name = document.createElement('span');
      name.textContent = category.name;
      const removeButton = document.createElement('button');
      removeButton.type = 'button';
      removeButton.className = 'remove-category';
      removeButton.dataset.categoryId = category.id;
      removeButton.textContent = 'Remove';
      item.append(name, removeButton);
      categoryList.appendChild(item);
    });
  }

  const emptyMessage = document.getElementById('emptyCategoryMessage');
  if (emptyMessage) emptyMessage.hidden = categories.length > 0;
  return categories;
}

let currentBudget = 0;
let shownMonthTotal = 0;

function showBudgetMessage(message, isError) {
  showCategoryMessage(message, isError, 'budgetMessage');
}

function renderBudgetStatus() {
  const status = document.getElementById('budgetStatus');
  const card = document.querySelector('.monthly-total-card');
  const difference = Math.round((currentBudget - shownMonthTotal) * 100) / 100;
  const over = currentBudget > 0 && difference < 0;
  status.hidden = currentBudget <= 0;
  status.textContent = over
    ? `Over budget by ₹${(-difference).toFixed(2)}`
    : `₹${difference.toFixed(2)} left of ₹${currentBudget.toFixed(2)}`;
  card.classList.toggle('over-budget', over);
}

async function refreshBudget() {
  try {
    currentBudget = await window.DailyExpenseService.getBudget();
    document.getElementById('budgetAmount').value = currentBudget || '';
    renderBudgetStatus();
  } catch (error) {
    showBudgetMessage(getDailyExpenseErrorMessage(error, 'Unable to load your budget.'), true);
  }
}

async function refreshMonthlyExpenses(month, loadedExpenses) {
  const expenses = (loadedExpenses || await window.DailyExpenseService.getExpenses())
    .filter(expense => /^\d{4}-\d{2}$/.test(month) && expense.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  document.getElementById('monthExpenseTotal').textContent = total.toFixed(2);
  shownMonthTotal = total;
  renderBudgetStatus();

  const categoryTotals = new Map();
  expenses.forEach(expense => {
    categoryTotals.set(expense.category, (categoryTotals.get(expense.category) || 0) + Number(expense.amount));
  });

  const categoryContainer = document.getElementById('monthCategoryTotals');
  categoryContainer.replaceChildren();
  categoryTotals.forEach((amount, category) => {
    const item = document.createElement('p');
    item.textContent = `${category}: ₹${amount.toFixed(2)}`;
    categoryContainer.appendChild(item);
  });

  const rows = document.getElementById('dailyExpenseRows');
  rows.replaceChildren();
  expenses.forEach(expense => {
    const row = document.createElement('tr');
    [['Date', expense.date], ['Category', expense.category], ['Amount', `₹${Number(expense.amount).toFixed(2)}`]].forEach(([label, value]) => {
      const cell = document.createElement('td');
      cell.dataset.label = label;
      cell.textContent = value;
      row.appendChild(cell);
    });

    const actionCell = document.createElement('td');
    actionCell.dataset.label = 'Action';
    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'delete-daily-expense';
    deleteButton.dataset.expenseId = expense.id;
    deleteButton.textContent = 'Delete';
    actionCell.appendChild(deleteButton);
    row.appendChild(actionCell);
    rows.appendChild(row);
  });

  document.getElementById('emptyExpenseMessage').hidden = expenses.length > 0;
}

async function refreshCompletedMonthSummary(loadedExpenses) {
  const now = new Date();
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = formatMonth(lastMonthDate);
  const total = (loadedExpenses || await window.DailyExpenseService.getExpenses())
    .filter(expense => expense.date.startsWith(lastMonth))
    .reduce((sum, expense) => sum + Number(expense.amount), 0);
  document.getElementById('completedMonthSummary').textContent =
    `Last completed month (${lastMonth}): ₹${total.toFixed(2)}`;
}

document.addEventListener('DOMContentLoaded', () => {
  const expenseForm = document.getElementById('dailyExpenseForm');
  if (!expenseForm) return;

  const now = new Date();
  const today = `${formatMonth(now)}-${String(now.getDate()).padStart(2, '0')}`;
  const dateInput = document.getElementById('expenseDate');
  const monthInput = document.getElementById('expenseMonth');
  dateInput.value = today;
  monthInput.value = formatMonth(now);

  const categoryManager = document.getElementById('categoryManager');
  const toggleCategoryManager = document.getElementById('toggleCategoryManager');
  const allCategories = document.getElementById('allCategories');
  const toggleAllCategories = document.getElementById('toggleAllCategories');
  let initializationErrorMessage = 'Unable to load your expenses.';
  let resolveGuestMode;
  const guestModeSelectedPromise = new Promise(resolve => {
    resolveGuestMode = resolve;
  });

  if (isExplicitGuestMode()) resolveGuestMode(true);
  window.addEventListener('expensewise-guest-mode-selected', () => resolveGuestMode(true));

  const accountReadyPromise = (async () => {
    if (isExplicitGuestMode() || (window.firebaseAuth && window.firebaseAuth.currentUser)) return true;
    try {
      if (typeof window.initFirebaseAuth === 'function') {
        await Promise.race([window.initFirebaseAuth(), guestModeSelectedPromise]);
      }
      return true;
    } catch (error) {
      initializationErrorMessage = getDailyExpenseErrorMessage(error, 'Unable to initialize your account.');
      showDailyExpenseMessage(initializationErrorMessage, true);
      showCategoryMessage(initializationErrorMessage, true, 'categoryListMessage');
      return false;
    }
  })();

  if (categoryManager && toggleCategoryManager) {
    toggleCategoryManager.addEventListener('click', () => {
      categoryManager.hidden = !categoryManager.hidden;
      toggleCategoryManager.setAttribute('aria-expanded', String(!categoryManager.hidden));
      if (!categoryManager.hidden) document.getElementById('categoryName').focus();
    });
  }

  if (allCategories && toggleAllCategories) {
    toggleAllCategories.addEventListener('click', async () => {
      allCategories.hidden = !allCategories.hidden;
      toggleAllCategories.setAttribute('aria-expanded', String(!allCategories.hidden));
      if (allCategories.hidden || categoriesLoaded) return;

      showCategoryMessage('Loading categories...', false, 'categoryListMessage');
      if (!await accountReadyPromise) {
        showCategoryMessage(initializationErrorMessage, true, 'categoryListMessage');
        return;
      }
      try {
        const categoryVersion = categoryMutationVersion;
        const categories = await window.DailyExpenseService.getCategories();
        if (categoryVersion === categoryMutationVersion) {
          await refreshExpenseCategories(categories);
          showCategoryMessage('', false, 'categoryListMessage');
        }
      } catch (error) {
        showCategoryMessage(getDailyExpenseErrorMessage(error, 'Unable to load categories.'), true, 'categoryListMessage');
      }
    });
  }

  const budgetForm = document.getElementById('budgetForm');
  budgetForm.addEventListener('submit', async event => {
    event.preventDefault();
    const submitButton = budgetForm.querySelector('button[type="submit"]');
    const value = document.getElementById('budgetAmount').value;
    submitButton.disabled = true;
    showBudgetMessage('Saving budget...', false);
    try {
      if (!await accountReadyPromise) {
        showBudgetMessage(initializationErrorMessage, true);
        return;
      }
      await initialDataPromise;
      currentBudget = await window.DailyExpenseService.saveBudget(Number(value));
      renderBudgetStatus();
      showBudgetMessage(currentBudget ? 'Budget saved.' : 'Budget removed.', false);
    } catch (error) {
      showBudgetMessage(getDailyExpenseErrorMessage(error, 'Could not save your budget.'), true);
    } finally {
      submitButton.disabled = false;
    }
  });

  const categoryForm = document.getElementById('categoryForm');
  if (categoryForm) {
    categoryForm.addEventListener('submit', async event => {
      event.preventDefault();
      const input = document.getElementById('categoryName');
      const submitButton = categoryForm.querySelector('button[type="submit"]');
      submitButton.disabled = true;
      showCategoryMessage('Checking your saved categories...', false);
      try {
        if (!await accountReadyPromise) {
          showCategoryMessage(initializationErrorMessage, true);
          return;
        }
        const categories = await window.DailyExpenseService.addCategory(input.value);
        categoryMutationVersion += 1;
        input.value = '';
        await refreshExpenseCategories(categories);
        if (allCategories) allCategories.hidden = false;
        if (toggleAllCategories) toggleAllCategories.setAttribute('aria-expanded', 'true');
        showCategoryMessage('Category saved.', false);
        showCategoryMessage('Category saved.', false, 'categoryListMessage');
      } catch (error) {
        if (error.message === 'That category already exists.') {
          try {
            const categories = await window.DailyExpenseService.getCategories();
            await refreshExpenseCategories(categories);
          } catch (refreshError) {
            console.error('Unable to refresh categories after a duplicate:', refreshError);
            showCategoryMessage('This category already exists, but the category list could not be refreshed.', true);
            return;
          }
        }
        const message = getDailyExpenseErrorMessage(error, 'Unable to save this category.');
        showCategoryMessage(message, true);
        showCategoryMessage(message, true, 'categoryListMessage');
      } finally {
        submitButton.disabled = false;
      }
    });
  }

  const categoryList = document.getElementById('categoryList');
  if (categoryList) {
    categoryList.addEventListener('click', async event => {
      const button = event.target.closest('.remove-category');
      if (!button || button.disabled) return;
      button.disabled = true;
      showCategoryMessage('Removing category...', false, 'categoryListMessage');
      try {
        if (!await accountReadyPromise) {
          showCategoryMessage(initializationErrorMessage, true, 'categoryListMessage');
          return;
        }
        const categories = await window.DailyExpenseService.removeCategory(button.dataset.categoryId);
        categoryMutationVersion += 1;
        await refreshExpenseCategories(categories);
        showCategoryMessage('Category removed. Previously saved expenses remain in history.', false, 'categoryListMessage');
      } catch (error) {
        showCategoryMessage(getDailyExpenseErrorMessage(error, 'Unable to remove this category.'), true, 'categoryListMessage');
      } finally {
        button.disabled = false;
      }
    });
  }

  let savingExpense = false;
  expenseForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (savingExpense) return;
    savingExpense = true;
    const submitButton = expenseForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;
    showDailyExpenseMessage('Checking your saved categories...', false);
    try {
      if (!await accountReadyPromise) {
        showDailyExpenseMessage(initializationErrorMessage, true);
        return;
      }
      const amount = Number(document.getElementById('expenseAmount').value);
      const category = document.getElementById('expenseCategory').value;
      const date = dateInput.value;
      if (!categoriesLoaded) {
        const categories = await window.DailyExpenseService.getCategories();
        await refreshExpenseCategories(categories);
      }
      if (!category || !currentCategories.some(savedCategory => savedCategory.name === category)) {
        showDailyExpenseMessage('Please choose one of your saved categories.', true);
        return;
      }
      if (!date || !Number.isFinite(amount) || amount <= 0) {
        showDailyExpenseMessage('Enter a valid date and an amount greater than zero.', true);
        return;
      }

      showDailyExpenseMessage('Saving expense...', false);
      const expenses = await window.DailyExpenseService.saveExpense({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        date,
        category,
        amount
      });
      expenseMutationVersion += 1;
      expenseForm.reset();
      dateInput.value = today;
      monthInput.value = date.slice(0, 7);
      showDailyExpenseMessage('Expense added.', false);
      await refreshMonthlyExpenses(monthInput.value, expenses);
      await refreshCompletedMonthSummary(expenses);
    } catch (error) {
      showDailyExpenseMessage(getDailyExpenseErrorMessage(error, 'Could not save this expense.'), true);
    } finally {
      savingExpense = false;
      submitButton.disabled = false;
    }
  });

  document.getElementById('dailyExpenseRows').addEventListener('click', async event => {
    const button = event.target.closest('.delete-daily-expense');
    if (!button || button.disabled || !window.confirm('Delete this expense?')) return;
    button.disabled = true;

    try {
      if (!await accountReadyPromise) {
        showDailyExpenseMessage(initializationErrorMessage, true);
        return;
      }
      const expenses = await window.DailyExpenseService.removeExpense(button.dataset.expenseId);
      expenseMutationVersion += 1;
      await refreshMonthlyExpenses(monthInput.value, expenses);
      await refreshCompletedMonthSummary(expenses);
      showDailyExpenseMessage('Expense deleted.', false);
    } catch (error) {
      showDailyExpenseMessage(getDailyExpenseErrorMessage(error, 'Could not delete this expense.'), true);
    } finally {
      button.disabled = false;
    }
  });

  const initialDataPromise = (async () => {
    showDailyExpenseMessage('Loading your expenses...', false);
    showCategoryMessage('Loading your categories...', false, 'categoryListMessage');
    try {
      if (!await accountReadyPromise) return false;
      const categoryVersion = categoryMutationVersion;
      const expenseVersion = expenseMutationVersion;
      const [categories, expenses] = await Promise.all([
        window.DailyExpenseService.getCategories(),
        window.DailyExpenseService.getExpenses(),
        refreshBudget()
      ]);
      if (categoryVersion === categoryMutationVersion) {
        await refreshExpenseCategories(categories);
      }
      if (expenseVersion === expenseMutationVersion) {
        await refreshMonthlyExpenses(monthInput.value, expenses);
        await refreshCompletedMonthSummary(expenses);
        showDailyExpenseMessage('', false);
      }
      if (categoryVersion === categoryMutationVersion) {
        showCategoryMessage('', false, 'categoryListMessage');
      }
      return true;
    } catch (error) {
      console.error('Unable to initialize daily expenses:', error);
      initializationErrorMessage = getDailyExpenseErrorMessage(error, 'Unable to load your expenses.');
      showDailyExpenseMessage(initializationErrorMessage, true);
      showCategoryMessage(initializationErrorMessage, true, 'categoryListMessage');
      return false;
    }
  })();

  monthInput.addEventListener('change', async () => {
    try {
      if (!await initialDataPromise) return;
      const expenses = await window.DailyExpenseService.getExpenses();
      await refreshMonthlyExpenses(monthInput.value, expenses);
    } catch (error) {
      showDailyExpenseMessage(getDailyExpenseErrorMessage(error, 'Unable to refresh expenses.'), true);
    }
  });

  window.addEventListener('daily-expenses-updated', async () => {
    try {
      if (!await initialDataPromise) return;
      const [categories, expenses] = await Promise.all([
        window.DailyExpenseService.getCategories(),
        window.DailyExpenseService.getExpenses()
      ]);
      await refreshBudget();
      await refreshExpenseCategories(categories);
      await refreshMonthlyExpenses(monthInput.value, expenses);
      await refreshCompletedMonthSummary(expenses);
    } catch (error) {
      showDailyExpenseMessage(getDailyExpenseErrorMessage(error, 'Unable to refresh expense data.'), true);
    }
  });
});
