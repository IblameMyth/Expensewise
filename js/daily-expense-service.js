// Signed-in users use their private Firestore collections; guests use local storage.
window.DailyExpenseService = {
  getStorageContext() {
    const guestMode = typeof window.expenseWiseGuestMode === 'boolean'
      ? window.expenseWiseGuestMode
      : window.sessionStorage && window.sessionStorage.getItem('expenseWiseGuestMode') === 'true';
    const user = guestMode ? null : window.firebaseAuth && window.firebaseAuth.currentUser;
    if (user && user.uid && !user.uid.startsWith('guest_')) {
      if (!window.firebaseFirestore) {
        throw new Error('Firestore is unavailable for this signed-in account.');
      }
      return { userId: user.uid, firestore: window.firebaseFirestore };
    }

    let guestId = localStorage.getItem('guestUserId');
    if (!guestId) {
      guestId = `guest_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
      localStorage.setItem('guestUserId', guestId);
    }
    return { userId: guestId, firestore: null };
  },

  getCategoryCollection(firestore, userId) {
    return firestore.collection('users').doc(userId).collection('dailyCategories');
  },

  getExpenseCollection(firestore, userId) {
    return firestore.collection('users').doc(userId).collection('dailyExpenses');
  },

  async deleteInBatches(query, firestore) {
    while (true) {
      const snapshot = await query.limit(500).get();
      if (snapshot.empty) return;

      const batch = firestore.batch();
      snapshot.docs.forEach(document => batch.delete(document.ref));
      await batch.commit();
      if (snapshot.size < 500) return;
    }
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
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      const snapshot = await this.getCategoryCollection(firestore, userId).get();
      return this.normalizeCategories(snapshot.docs.map(document => ({
        id: document.id,
        name: document.data().name
      })));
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

    const { userId, firestore } = this.getStorageContext();
    let addedCategory;
    if (firestore) {
      const categoryRef = this.getCategoryCollection(firestore, userId).doc();
      await categoryRef.set({ name: categoryName });
      addedCategory = { id: categoryRef.id, name: categoryName };
    } else {
      addedCategory = {
        id: `category-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        name: categoryName
      };
      categories.push(addedCategory);
      localStorage.setItem(this.getLocalCategoriesKey(userId), JSON.stringify(categories));
    }
    return firestore ? [...categories, addedCategory] : categories;
  },

  async removeCategory(id) {
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      await this.getCategoryCollection(firestore, userId).doc(id).delete();
      return this.getCategories();
    }

    const categories = (await this.getCategories()).filter(category => category.id !== id);
    localStorage.setItem(this.getLocalCategoriesKey(userId), JSON.stringify(categories));
    return categories;
  },

  normalizeExpenses(value) {
    if (!value) return [];
    const entries = Array.isArray(value)
      ? value.map((expense, index) => [typeof expense.id === 'string' ? expense.id : String(index), expense])
      : Object.entries(value);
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
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      const snapshot = await this.getExpenseCollection(firestore, userId).get();
      return this.normalizeExpenses(snapshot.docs.map(document => ({
        ...document.data(),
        id: document.id
      })));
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

    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      await this.getExpenseCollection(firestore, userId).doc(expense.id).set({
        date: expense.date,
        category: expense.category,
        amount: Number(expense.amount)
      });
      return this.getExpenses();
    }

    const expenses = await this.getExpenses();
    expenses.push(expense);
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  async removeExpense(id) {
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      await this.getExpenseCollection(firestore, userId).doc(id).delete();
      return this.getExpenses();
    }

    const expenses = (await this.getExpenses()).filter(expense => expense.id !== id);
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  getBudgetDocument(firestore, userId) {
    return firestore.collection('users').doc(userId).collection('settings').doc('budget');
  },

  // One monthly budget, applied to every month. 0 means no budget.
  async getBudget() {
    const { userId, firestore } = this.getStorageContext();
    const value = firestore
      ? (await this.getBudgetDocument(firestore, userId).get()).data()?.monthlyAmount
      : localStorage.getItem(`monthlyBudget_${userId}`);
    return Number(value) > 0 ? Number(value) : 0;
  },

  async saveBudget(amount) {
    if (!Number.isFinite(amount) || amount < 0) throw new Error('Enter a valid budget amount.');
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      const document = this.getBudgetDocument(firestore, userId);
      if (amount > 0) await document.set({ monthlyAmount: amount });
      else await document.delete();
    } else if (amount > 0) {
      localStorage.setItem(`monthlyBudget_${userId}`, String(amount));
    } else {
      localStorage.removeItem(`monthlyBudget_${userId}`);
    }
    return amount;
  },

  async clearMonth(month) {
    if (!/^\d{4}-\d{2}$/.test(month)) {
      throw new Error('Select a valid month to clear.');
    }

    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      const [year, monthNumber] = month.split('-').map(Number);
      if (monthNumber < 1 || monthNumber > 12) {
        throw new Error('Select a valid month to clear.');
      }
      const nextYear = monthNumber === 12 ? year + 1 : year;
      const nextMonthNumber = monthNumber === 12 ? 1 : monthNumber + 1;
      const nextMonth = `${String(nextYear).padStart(4, '0')}-${String(nextMonthNumber).padStart(2, '0')}-01`;
      const query = this.getExpenseCollection(firestore, userId)
        .where('date', '>=', `${month}-01`)
        .where('date', '<', nextMonth);
      await this.deleteInBatches(query, firestore);
      return this.getExpenses();
    }

    const expenses = (await this.getExpenses()).filter(expense => !expense.date.startsWith(month));
    localStorage.setItem(this.getLocalExpensesKey(userId), JSON.stringify(expenses));
    return expenses;
  },

  async clearAll() {
    const { userId, firestore } = this.getStorageContext();
    if (firestore) {
      const categories = this.getCategoryCollection(firestore, userId);
      const expenses = this.getExpenseCollection(firestore, userId);
      await Promise.all([
        this.deleteInBatches(categories, firestore),
        this.deleteInBatches(expenses, firestore),
        this.saveBudget(0).catch(error => console.warn('Unable to clear the budget:', error))
      ]);
      return true;
    }

    localStorage.removeItem(this.getLocalCategoriesKey(userId));
    localStorage.removeItem(this.getLocalExpensesKey(userId));
    localStorage.removeItem(`monthlyBudget_${userId}`);
    return true;
  }
};
