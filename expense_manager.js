// User data management - Use Firebase authenticated user
function getCurrentUser() {
  // Check if Firebase user is authenticated
  if (window.firebaseAuth && window.firebaseAuth.currentUser) {
    const fbUser = window.firebaseAuth.currentUser;
    return {
      username: fbUser.email ? fbUser.email.split('@')[0] : 'user',
      userId: fbUser.uid,
      fullName: fbUser.displayName || fbUser.email || 'ExpenseWise User',
      email: fbUser.email
    };
  }
  
  // Fallback for guest users
  const guestId = window.getCurrentUserId ? window.getCurrentUserId() : 'guest_user';
  return {
    username: 'guest',
    userId: guestId,
    fullName: 'Guest User'
  };
}

// Future expenses form handler (only if the form exists on this page)
const futureForm = document.getElementById('futureForm');
if (futureForm) {
futureForm.addEventListener('submit', function (e) {
  e.preventDefault();
  const nameInput = document.getElementById('expenseName');
  const name = nameInput.value;
  
  // Validate that the name contains only letters and spaces
  if (!/^[A-Za-z\s]+$/.test(name)) {
    console.log('Please enter only letters and spaces for the expense name');
    return;
  }
  
  const amount = parseFloat(document.getElementById('expenseAmount').value);
  const date = document.getElementById('expenseDate').value;
  
  // Create expense object
  const expense = {
    name: name,
    amount: amount,
    date: date
  };

  // Save to localStorage with user-specific key
  const user = getCurrentUser();
  const futureExpensesKey = `futureExpenses_${user.userId}`;
  let futureExpenses = JSON.parse(localStorage.getItem(futureExpensesKey) || '[]');
  futureExpenses.push(expense);
  localStorage.setItem(futureExpensesKey, JSON.stringify(futureExpenses));

  // Create list item
  const listItem = document.createElement('li');
  listItem.textContent = `${date} - ${name}: ₹${amount}`;
  document.getElementById('futureList').appendChild(listItem);

  this.reset();
});
}

// Clear all application data from both Firebase and localStorage
async function clearAllData() {
  if (!confirm('Are you sure you want to clear ALL your saved expense data? This cannot be undone.')) return;

  let totalDeleted = 0;
  let dailyDataError = null;

  if (window.DailyExpenseService) {
    try {
      await window.DailyExpenseService.clearAll();
    } catch (error) {
      dailyDataError = error;
      console.error('Unable to clear daily expense data:', error);
    }
  }
  
  // Clear from Firebase if available
  if (window.isFirebaseAvailable && window.isFirebaseAvailable()) {
    try {
      const userId = window.getCurrentUserId();
      const expenseTypes = ['household', 'travel', 'vacation', 'entertainment', 'emi', 'daily'];
      
      for (const type of expenseTypes) {
        const count = await window.ExpenseUtils.clearAll(type);
        totalDeleted += count;
      }
      
      console.log(`✓ Cleared ${totalDeleted} expenses from Firebase`);
    } catch (error) {
      console.error('Firebase clear error:', error);
    }
  }

  // Clear all expense-related localStorage keys
  const currentUserId = getCurrentUser().userId;
  const currentUserKeyPrefixes = [
    `expense_${currentUserId}_`,
    `expenseCategories_${currentUserId}`,
    `dailyExpenses_${currentUserId}`,
    `futureExpenses_${currentUserId}`,
    `monthlyBudget_${currentUserId}`,
    `EXPENSE_USER_${currentUserId}_`
  ];
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const hasUserToken = key && (
      key.includes(`_${currentUserId}_`) ||
      key.endsWith(`_${currentUserId}`)
    );
    if (key && (currentUserKeyPrefixes.some(prefix => key.startsWith(prefix)) || hasUserToken)) {
      keysToRemove.push(key);
    }
  }

  keysToRemove.forEach(key => {
    localStorage.removeItem(key);
  });

  const futureList = document.getElementById('futureList');
  if (futureList) futureList.innerHTML = '';

  if (typeof updateTable === 'function') {
    try { updateTable(); } catch (e) { /* ignore */ }
  }
  window.dispatchEvent(new CustomEvent('daily-expenses-updated'));
  if (dailyDataError) {
    window.alert('Some daily expenses or categories could not be cleared. Please try again.');
  }
  
  // All Expenses section removed

  console.log(`Successfully cleared ${totalDeleted + keysToRemove.length} saved records from cloud and local storage.`);
}

// Delete a specific expense entry
async function deleteExpense(expenseType, monthKey) {
  if (!confirm(`Delete ${expenseType} expense for ${monthKey}?`)) return;
  
  try {
    const deleted = await window.ExpenseUtils.delete(expenseType, monthKey);
    if (deleted) {
      console.log(`Deleted ${expenseType} expense for ${monthKey}`);
      // Refresh the display
      if (typeof buildCombinedTable === 'function') {
        buildCombinedTable();
      }
    } else {
      console.log('Failed to delete expense');
    }
  } catch (error) {
    console.error('Delete error:', error);
    console.log('Error deleting expense');
  }
}

// Delete all expenses for a specific month
async function deleteMonthData(monthKey) {
  if (!confirm(`Delete ALL expenses for ${monthKey}? This will remove Household, Travel, EMI, Entertainment, and Vacation data for this month.`)) return;
  
  try {
    const expenseTypes = ['household', 'travel', 'emi', 'entertainment', 'vacation'];
    let deletedCount = 0;
    
    for (const type of expenseTypes) {
      const deleted = await window.ExpenseUtils.delete(type, monthKey);
      if (deleted) deletedCount++;
    }
    
    console.log(`Deleted ${deletedCount} expense categories for ${monthKey}`);
    // Rebuild and refresh the display
    if (typeof buildCombinedTable === 'function') {
      buildCombinedTable();
    }
    
    // All Expenses section removed
  } catch (error) {
    console.error('Delete month error:', error);
    console.log('Error deleting month data');
  }
}

// Expose globally for inline onclick
window.clearAllData = clearAllData;
window.deleteExpense = deleteExpense;
window.deleteMonthData = deleteMonthData;

// Show/Hide Clear Monthly Data Options
function showClearMonthOptions() {
  const section = document.getElementById('clearMonthSection');
  if (section) {
    section.style.display = 'block';
    // Set to current month by default
    const monthSelector = document.getElementById('clearMonthSelector');
    if (monthSelector) {
      const today = new Date();
      const month = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0');
      monthSelector.value = month;
    }
  }
}

function hideClearMonthOptions() {
  const section = document.getElementById('clearMonthSection');
  if (section) {
    section.style.display = 'none';
  }
}

// Clear all data for a specific month
async function clearMonthlyData() {
  const monthSelector = document.getElementById('clearMonthSelector');
  const selectedMonth = monthSelector.value;
  
  if (!selectedMonth) {
    console.log('Please select a month to clear');
    return;
  }
  
  if (!window.DailyExpenseService) {
    window.alert('Expense storage is not available. Please reload and try again.');
    return;
  }

  try {
    const before = await window.DailyExpenseService.getExpenses();
    const after = await window.DailyExpenseService.clearMonth(selectedMonth);
    hideClearMonthOptions();
    window.dispatchEvent(new CustomEvent('daily-expenses-updated'));
    console.log(`✓ Cleared ${before.length - after.length} daily expense records for ${selectedMonth}`);
  } catch (error) {
    console.error('Unable to clear monthly expenses:', error);
    window.alert('Unable to clear monthly expenses. Please try again.');
  }
}

// Expose to global scope
window.showClearMonthOptions = showClearMonthOptions;
window.hideClearMonthOptions = hideClearMonthOptions;
window.clearMonthlyData = clearMonthlyData;

// All Expenses section removed - feature not needed


// Build a combined monthly expenses table across all categories (called on demand)
function buildCombinedTable() {
  // Make sure UI exists
  const wrapper = ensureAllExpensesWrapper();
  let container = document.getElementById('all-expenses-container');
  
  // Get current user ID for filtering
  const currentUser = getCurrentUser();
  if (!currentUser) {
    container.innerHTML = '<p>Please sign in to view expenses</p>';
    return;
  }
  const currentUserId = currentUser.userId;
  
  console.log('🔍 Building expense table for user:', currentUserId);
  console.log('📊 Scanning localStorage for expense keys...');

  // Category prefixes to look for in localStorage
  const categoryPrefixes = {
    household: 'householdExpenses_',
    travel: 'travelExpenses_',
    emi: 'emiExpenses_',
    entertainment: 'entertainmentExpenses_',
    vacation: 'vacationExpenses_'
  };

  // Aggregate map: { 'YYYY-MM': {household:0,travel:0,emi:0,entertainment:0,vacation:0} }
  const monthly = {};

  const ensureMonth = (m) => {
    if (!monthly[m]) {
      monthly[m] = { household: 0, travel: 0, emi: 0, entertainment: 0, vacation: 0 };
    }
    return monthly[m];
  };

  const safeNum = (v) => {
    const n = Number(v);
    return isNaN(n) ? 0 : n;
  };

  // Scan localStorage for ALL expense keys
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (!key) continue;

    const belongsToCurrentUser =
      key.includes(`_${currentUserId}_`) ||
      key.endsWith(`_${currentUserId}`);
    let isUserKey = false;
    let category = null;
    
    // Legacy category records without a user ID are not exposed across accounts.
    for (const c in categoryPrefixes) {
      const prefix = categoryPrefixes[c];
      if (key.startsWith(prefix) && belongsToCurrentUser) {
        category = c;
        isUserKey = true;
        break;
      }
    }
    
    // Also check for user-namespaced keys (new format from expense-utils.js)
    if (!isUserKey && belongsToCurrentUser) {
      // Check for keys like: USER_email_uid_EXPENSES_HOUSEHOLD_2026-01
      if (key.includes('_EXPENSES_')) {
        if (key.includes('_HOUSEHOLD_')) category = 'household';
        else if (key.includes('_TRAVEL_')) category = 'travel';
        else if (key.includes('_EMI_')) category = 'emi';
        else if (key.includes('_ENTERTAINMENT_')) category = 'entertainment';
        else if (key.includes('_VACATION_')) category = 'vacation';
        
        if (category) isUserKey = true;
      }
    }
    
    if (!category) continue;

    // Log found expense
    console.log(`✓ Found ${category} expense:`, key);

    // Parse data
    let data;
    try { data = JSON.parse(localStorage.getItem(key) || 'null'); } catch { data = null; }
    if (!data) continue;

    // Determine month key (supports legacy daily keys and new monthly keys)
    let monthKey = '';
    if (typeof data.date === 'string' && data.date.length >= 7) {
      monthKey = data.date.substring(0,7);
    } else {
      // Try to extract from key suffix
      const match = key.match(/(\d{4}-\d{2})/);
      if (match) {
        monthKey = match[1];
      }
    }
    if (!/^[0-9]{4}-[0-9]{2}$/.test(monthKey)) continue;

    const bucket = ensureMonth(monthKey);

    // Sum category totals by their fields
    switch (category) {
      case 'household': {
        const total = safeNum(data.groceries) + safeNum(data.householdSupplies) + safeNum(data.personal) + safeNum(data.total);
        bucket.household += total; break;
      }
      case 'travel': {
        const total = safeNum(data.auto) + safeNum(data.bus) + safeNum(data.metro) + safeNum(data.petrol) + safeNum(data.total);
        bucket.travel += total; break;
      }
      case 'emi': {
        const total = safeNum(data.home) + safeNum(data.car) + safeNum(data.edu) + safeNum(data.personal) + safeNum(data.total);
        bucket.emi += total; break;
      }
      case 'entertainment': {
        const total = safeNum(data.movies) + safeNum(data.parties) + safeNum(data.gatherings) + safeNum(data.total);
        bucket.entertainment += total; break;
      }
      case 'vacation': {
        const total = safeNum(data.tickets) + safeNum(data.hostel) + safeNum(data.food) + safeNum(data.traveling) + safeNum(data.total);
        bucket.vacation += total; break;
      }
    }
  }

  // Build table DOM into existing container

  // Create table markup
  const table = document.createElement('table');
  table.className = 'expense-table';

  const thead = document.createElement('thead');
  thead.innerHTML = `
    <tr>
      <th>Month</th>
      <th>Household</th>
      <th>Travel</th>
      <th>EMI</th>
      <th>Entertainment</th>
      <th>Vacation</th>
      <th>Grand Total</th>
    </tr>
  `;
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  const months = Object.keys(monthly).sort().reverse(); // newest first

  let grandAll = { household:0, travel:0, emi:0, entertainment:0, vacation:0 };
  const rupee = (n) => `₹${n}`;

  for (const m of months) {
    const row = document.createElement('tr');
    const f = Math.round(monthly[m].household);
    const t = Math.round(monthly[m].travel);
    const e = Math.round(monthly[m].emi);
    const en = Math.round(monthly[m].entertainment);
    const v = Math.round(monthly[m].vacation);
    const total = f + t + e + en + v;

    grandAll.household += f; grandAll.travel += t; grandAll.emi += e; grandAll.entertainment += en; grandAll.vacation += v;

    row.innerHTML = `
      <td>${m}</td>
      <td>${rupee(f)}</td>
      <td>${rupee(t)}</td>
      <td>${rupee(e)}</td>
      <td>${rupee(en)}</td>
      <td>${rupee(v)}</td>
      <td>${rupee(total)}</td>
    `;
    tbody.appendChild(row);
  }

  table.appendChild(tbody);

  // Footer totals across all months
  const tfoot = document.createElement('tfoot');
  const allTotal = grandAll.household + grandAll.travel + grandAll.emi + grandAll.entertainment + grandAll.vacation;
  tfoot.innerHTML = `
    <tr>
      <td>All-time Total</td>
      <td>${rupee(grandAll.household)}</td>
      <td>${rupee(grandAll.travel)}</td>
      <td>${rupee(grandAll.emi)}</td>
      <td>${rupee(grandAll.entertainment)}</td>
      <td>${rupee(grandAll.vacation)}</td>
      <td>${rupee(allTotal)}</td>
      <td></td>
    </tr>
  `;
  table.appendChild(tfoot);

  // Render
  container.innerHTML = '';
  
  // Show summary
  const monthCount = Object.keys(monthly).length;
  console.log(`📈 Aggregated ${monthCount} months of data`);
  console.log('Monthly totals:', monthly);
  
  if (monthCount === 0) {
    container.innerHTML = '<p style="padding:20px; text-align:center; color:var(--muted);">No expense data found yet. Add expenses from Food, Travel, EMI, Entertainment, or Vacation pages!</p>';
    container.style.display = '';
    return;
  }
  
  container.appendChild(table);
  container.style.display = '';
}

// All Expenses section removed - feature no longer needed

// Automatic Features - Authentication removed
document.addEventListener('DOMContentLoaded', async function() {
    console.log('=== EXPENSE MANAGER INITIALIZATION ===');
    
    // Initialize Firebase and check auth state
    if (window.initFirebaseAuth) {
      const user = await window.initFirebaseAuth();
      if (!user) {
        // No user signed in, show auth container
        document.getElementById('auth-container').style.display = 'flex';
        document.getElementById('main-content').style.display = 'none';
      } else {
        // User is signed in
        document.getElementById('auth-container').style.display = 'none';
        document.getElementById('main-content').style.display = 'block';
      }
    }
});

// Continue as guest (skip login)
function continueAsGuest() {
  document.getElementById('auth-container').style.display = 'none';
  document.getElementById('main-content').style.display = 'block';
  console.log('✓ Continuing as guest');
}

// Theme toggle functionality
function toggleTheme() {
  const currentTheme = document.documentElement.getAttribute('data-theme');
  const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
  
  document.documentElement.setAttribute('data-theme', newTheme);
  localStorage.setItem('theme', newTheme);
  
  const toggleBtn = document.querySelector('.theme-toggle');
  if (toggleBtn) {
    toggleBtn.textContent = newTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
    toggleBtn.setAttribute('aria-pressed', newTheme === 'dark' ? 'true' : 'false');
  }
}

// Hamburger menu toggle functionality
function toggleHamburgerMenu() {
  const button = document.querySelector('.hamburger-button');
  const dropdown = document.getElementById('hamburgerDropdown');
  
  button.classList.toggle('active');
  dropdown.classList.toggle('show');
}

// Expose functions to global scope for inline event handlers
window.continueAsGuest = continueAsGuest;
window.toggleTheme = toggleTheme;
window.toggleHamburgerMenu = toggleHamburgerMenu;

// User menu toggle functionality
function toggleUserMenu() {
  const dropdown = document.getElementById('userMenuDropdown');
  dropdown.classList.toggle('show');
}

// Close user menu when clicking outside
document.addEventListener('click', function(event) {
  const userMenuContainer = document.querySelector('.user-menu-container');
  const dropdown = document.getElementById('userMenuDropdown');
  
  if (userMenuContainer && dropdown && !userMenuContainer.contains(event.target)) {
    dropdown.classList.remove('show');
  }
});

// Expose toggleUserMenu globally
window.toggleUserMenu = toggleUserMenu;
// Load saved theme
const savedTheme = localStorage.getItem('theme') || 'light';
document.documentElement.setAttribute('data-theme', savedTheme);
const toggleBtn = document.querySelector('.theme-toggle');
if (toggleBtn) {
  toggleBtn.textContent = savedTheme === 'dark' ? '☀️ Light Mode' : '🌙 Dark Mode';
  toggleBtn.setAttribute('aria-pressed', savedTheme === 'dark' ? 'true' : 'false');
}
