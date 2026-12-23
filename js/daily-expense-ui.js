function formatMonth(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function showDailyExpenseMessage(message, isError) {
  const messageElement = document.getElementById('dailyExpenseMessage');
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.style.color = isError ? '#fca5a5' : 'var(--muted)';
}

function showCategoryMessage(message, isError) {
  const messageElement = document.getElementById('categoryMessage');
  if (!messageElement) return;
  messageElement.textContent = message;
  messageElement.style.color = isError ? '#fca5a5' : 'var(--muted)';
}

async function refreshExpenseCategories() {
  const categorySelect = document.getElementById('expenseCategory');
  const categories = await window.DailyExpenseService.getCategories();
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

async function refreshMonthlyExpenses(month) {
  const expenses = (await window.DailyExpenseService.getExpenses())
    .filter(expense => /^\d{4}-\d{2}$/.test(month) && expense.date.startsWith(month))
    .sort((a, b) => b.date.localeCompare(a.date));
  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  document.getElementById('monthExpenseTotal').textContent = total.toFixed(2);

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

async function refreshCompletedMonthSummary() {
  const now = new Date();
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = formatMonth(lastMonthDate);
  const total = (await window.DailyExpenseService.getExpenses())
    .filter(expense => expense.date.startsWith(lastMonth))
    .reduce((sum, expense) => sum + Number(expense.amount), 0);
  document.getElementById('completedMonthSummary').textContent =
    `Last completed month (${lastMonth}): ₹${total.toFixed(2)}`;
}

document.addEventListener('DOMContentLoaded', async () => {
  const expenseForm = document.getElementById('dailyExpenseForm');
  if (!expenseForm) return;

  try {
    if (typeof window.initFirebaseAuth === 'function') {
      await window.initFirebaseAuth();
    }
  } catch (error) {
    console.error('Unable to initialize the current user:', error);
    showDailyExpenseMessage('Unable to initialize your account. Please reload and try again.', true);
    return;
  }

  const now = new Date();
  const today = `${formatMonth(now)}-${String(now.getDate()).padStart(2, '0')}`;
  const dateInput = document.getElementById('expenseDate');
  const monthInput = document.getElementById('expenseMonth');
  dateInput.value = today;
  monthInput.value = formatMonth(now);

  try {
    await refreshExpenseCategories();
    await refreshMonthlyExpenses(monthInput.value);
    await refreshCompletedMonthSummary();
  } catch (error) {
    showDailyExpenseMessage(error.message, true);
  }

  monthInput.addEventListener('change', async () => {
    try {
      await refreshMonthlyExpenses(monthInput.value);
    } catch (error) {
      showDailyExpenseMessage(error.message, true);
    }
  });

  const categoryManager = document.getElementById('categoryManager');
  const toggleCategoryManager = document.getElementById('toggleCategoryManager');
  if (categoryManager && toggleCategoryManager) {
    toggleCategoryManager.addEventListener('click', () => {
      categoryManager.hidden = !categoryManager.hidden;
      toggleCategoryManager.setAttribute('aria-expanded', String(!categoryManager.hidden));
      if (!categoryManager.hidden) document.getElementById('categoryName').focus();
    });
  }

  const categoryForm = document.getElementById('categoryForm');
  if (categoryForm) {
    categoryForm.addEventListener('submit', async event => {
      event.preventDefault();
      const input = document.getElementById('categoryName');
      try {
        await window.DailyExpenseService.addCategory(input.value);
        input.value = '';
        await refreshExpenseCategories();
        showCategoryMessage('Category added.', false);
      } catch (error) {
        if (error.message === 'That category already exists.') {
          try {
            await refreshExpenseCategories();
          } catch (refreshError) {
            console.error('Unable to refresh categories after a duplicate:', refreshError);
            showCategoryMessage('This category already exists, but the category list could not be refreshed.', true);
            return;
          }
        }
        showCategoryMessage(error.message || 'Unable to add this category.', true);
      }
    });
  }

  const categoryList = document.getElementById('categoryList');
  if (categoryList) {
    categoryList.addEventListener('click', async event => {
      const button = event.target.closest('.remove-category');
      if (!button) return;
      try {
        await window.DailyExpenseService.removeCategory(button.dataset.categoryId);
        await refreshExpenseCategories();
        showCategoryMessage('Category removed. Previously saved expenses remain in history.', false);
      } catch (error) {
        showCategoryMessage(error.message || 'Unable to remove this category.', true);
      }
    });
  }

  expenseForm.addEventListener('submit', async event => {
    event.preventDefault();
    try {
      const amount = Number(document.getElementById('expenseAmount').value);
      const category = document.getElementById('expenseCategory').value;
      const date = dateInput.value;
      const categories = await window.DailyExpenseService.getCategories();
      if (!category || !categories.some(savedCategory => savedCategory.name === category)) {
        showDailyExpenseMessage('Please choose one of your saved categories.', true);
        return;
      }
      if (!date || !Number.isFinite(amount) || amount <= 0) {
        showDailyExpenseMessage('Enter a valid date and an amount greater than zero.', true);
        return;
      }

      await window.DailyExpenseService.saveExpense({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        date,
        category,
        amount
      });
      expenseForm.reset();
      dateInput.value = today;
      monthInput.value = date.slice(0, 7);
      showDailyExpenseMessage('Expense added.', false);
      await refreshMonthlyExpenses(monthInput.value);
      await refreshCompletedMonthSummary();
    } catch (error) {
      showDailyExpenseMessage(error.message || 'Could not save this expense.', true);
    }
  });

  document.getElementById('dailyExpenseRows').addEventListener('click', async event => {
    const button = event.target.closest('.delete-daily-expense');
    if (!button || !window.confirm('Delete this expense?')) return;

    try {
      await window.DailyExpenseService.removeExpense(button.dataset.expenseId);
      await refreshMonthlyExpenses(monthInput.value);
      await refreshCompletedMonthSummary();
      showDailyExpenseMessage('Expense deleted.', false);
    } catch (error) {
      showDailyExpenseMessage(error.message || 'Could not delete this expense.', true);
    }
  });

  window.addEventListener('daily-expenses-updated', async () => {
    try {
      await refreshExpenseCategories();
      await refreshMonthlyExpenses(monthInput.value);
      await refreshCompletedMonthSummary();
    } catch (error) {
      showDailyExpenseMessage(error.message || 'Unable to refresh expense data.', true);
    }
  });
});
