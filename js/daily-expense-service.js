// Signed-in users use their private Firebase branch; guests use local storage.
window.DailyExpenseService = {
  getStorageContext() {
    const user = window.firebaseAuth && window.firebaseAuth.currentUser;
    if (user && user.uid && !user.uid.startsWith('guest_')) {
      if (!window.firebaseDB) {
        throw new Error('Firebase is unavailable for this signed-in account.');
      }
      return { userId: user.uid, database: window.firebaseDB };
    }

    let guestId = localStorage.getItem('guestUserId');
    if (!guestId) {
      guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem('guestUserId', guestId);
    }
    return { userId: guestId, database: null };
  },

  getCategoryRef(database, userId) {
    return database.ref(`users/${userId}/dailyCategories`);
  },

  getExpenseRef(database, userId) {
    return database.ref(`users/${userId}/dailyExpenses`);
  },

  getLocalCategoriesKey(userId) {
    return `expenseCategories_${userId}`;
  },

  getLocalExpensesKey(userId) {
    return `dailyExpenses_${userId}`;
  },

  normalizeCategories(value) {
    if (!value) return [];
    if (Array.isArray(value)) {
      return value
        .map((category, index) => typeof category === 'string'
          ? { id: String(index), name: category }
          : category && typeof category.name === 'string'
            ? { id: String(category.id || index), name: category.name }
            : null)
        .filter(Boolean);
    }
    return Object.entries(value)
      .filter(([, name]) => typeof name === 'string')
      .map(([id, name]) => ({ id, name }));
  },

  async getCategories() {
    const { userId, database } = this.getStorageContext();
    if (database) {
      const snapshot = await this.getCategoryRef(database, userId).once('value');
      return this.normalizeCategories(snapshot.val());
    }

    const stored = localStorage.getItem(this.getLocalCategoriesKey(userId));
    if (!stored) return [];
    const categories = JSON.parse(stored);
    if (!Array.isArray(categories)) {
      throw new Error('Saved categories have an invalid format.');
    }
    return this.normalizeCategories(categories);
  },

  async addCategory(name) {
    const categoryName = name.trim();
    if (!categoryName) throw new Error('Enter a category name.');

    const categories = await this.getCategories();
    if (categories.some(category => category.name.toLocaleLowerCase() === categoryName.toLocaleLowerCase())) {
      throw new Error('That category already exists.');
    }

    const { userId, database } = this.getStorageContext();
    if (database) {
      const categoryRef = this.getCategoryRef(database, userId).push();
      await categoryRef.set(categoryName);
    } else {
      categories.push({
        id: `category-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: categoryName
      });
      localStorage.setItem(this.getLocalCategoriesKey(userId), JSON.stringify(categories));
    }
    return this.getCategories();
  },

  async removeCategory(id) {
    const { userId, database } = this.getStorageContext();
    if (database) {
      await this.getCategoryRef(database, userId).child(id).remove();
      return this.getCategories();
    }

    const categories = (await this.getCategories()).filter(category => category.id !== id);
    localStorage.setItem(this.getLocalCategoriesKey(userId), JSON.stringify(categories));
    return categories;
  },

  normalizeExpenses(value) {
    if (!value) return [];
    const entries = Array.isArray(value) ? value.map((expense, index) => [String(index), expense]) : Object.entries(value);
    return entries
      .filter(([, expense]) =>
        expense &&
        typeof expense.id === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(expense.date) &&
        typeof expense.category === 'string' &&
        expense.category.trim() &&
        Number.isFinite(Number(expense.amount)) &&
        Number(expense.amount) > 0
      )
      .map(([id, expense]) => ({ ...expense, id }));
  },

  async getExpenses() {
    const { userId, database } = this.getStorageContext();
    if (database) {
      const snapshot = await this.getExpenseRef(database, userId).once('value');
      return this.normalizeExpenses(snapshot.val());
    }

    const stored = localStorage.getItem(this.getLocalExpensesKey(userId));
    if (!stored) return [];
    const expenses = JSON.parse(stored);
    if (!Array.isArray(expenses)) {
      throw new Error('Saved expenses have an invalid format.');
    }
    return this.normalizeExpenses(expenses);
  },

  async saveExpense(expense) {
    if (
      !expense ||
      typeof expense.id !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(expense.date) ||
      typeof expense.category !== 'string' ||
      !expense.category.trim() ||
      !Number.isFinite(Number(expense.amount)) ||
      Number(expense.amount) <= 0
    ) {
      throw new Error('Enter a valid date, category, and amount greater than zero.');
    }

    const { userId, database } = this.getStorageContext();
    if (database) {
      await this.getExpenseRef(database, userId).child(expense.id).set(expense);
      return this.getExpenses();
    }

    const expenses = await this.getExpenses();
    expenses.push(expense);
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  async removeExpense(id) {
    const { userId, database } = this.getStorageContext();
    if (database) {
      await this.getExpenseRef(database, userId).child(id).remove();
      return this.getExpenses();
    }

    const expenses = (await this.getExpenses()).filter(expense => expense.id !== id);
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  async clearMonth(month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new Error('Select a valid month to clear.');
    }

    const { userId, database } = this.getStorageContext();
    if (database) {
      const ref = this.getExpenseRef(database, userId);
      const snapshot = await ref.once('value');
      const deletions = [];
      snapshot.forEach(child => {
        const expense = child.val();
        if (expense && typeof expense.date === 'string' && expense.date.startsWith(month)) {
          deletions.push(child.ref.remove());
        }
      });
      await Promise.all(deletions);
      return this.getExpenses();
    }

    const expenses = (await this.getExpenses()).filter(expense => !expense.date.startsWith(month));
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  async clearAll() {
    const { userId, database } = this.getStorageContext();
    if (database) {
      const categories = this.getCategoryRef(database, userId).remove();
      const expenses = this.getExpenseRef(database, userId).remove();
      await Promise.all([categories, expenses]);
      return true;
    }

    localStorage.removeItem(this.getLocalCategoriesKey(userId));
    localStorage.removeItem(this.getLocalExpensesKey(userId));
    return true;
  }
};
