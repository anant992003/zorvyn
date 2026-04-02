
const STORAGE_KEY = 'zorvyn_finance_data';


const generateMockData = () => {
    const categories = {
        income: ['Salary', 'Freelance', 'Investments'],
        expense: ['Food & Dining', 'Shopping', 'Transport', 'Utilities', 'Entertainment', 'Other']
    };

    const transactions = [];
    let currentDate = new Date();

    for (let i = 0; i < 15; i++) {
        const isIncome = Math.random() > 0.7;
        const type = isIncome ? 'income' : 'expense';
        const categorySet = categories[type];
        const category = categorySet[Math.floor(Math.random() * categorySet.length)];

        const amount = isIncome
            ? (Math.floor(Math.random() * 4000) + 1000)
            : (Math.floor(Math.random() * 200) + 10);

        const randomDaysAgo = Math.floor(Math.random() * 30);
        const date = new Date(currentDate);
        date.setDate(date.getDate() - randomDaysAgo);

        transactions.push({
            id: `tx_${Math.random().toString(36).substr(2, 9)}`,
            title: isIncome ? `${category} Payment` : `Spent on ${category}`,
            amount: amount,
            category: category,
            type: type,
            date: date.toISOString().split('T')[0]
        });
    }


    return transactions.sort((a, b) => new Date(b.date) - new Date(a.date));
};

let txData = JSON.parse(localStorage.getItem(STORAGE_KEY));
if (!txData || txData.length === 0) {
    txData = generateMockData();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(txData));
}

let activeRole = 'viewer';
let filterType = 'all';
let searchQuery = '';
let sortType = 'date-desc';

let currentTheme = localStorage.getItem('zorvyn_theme') || 'dark';
document.documentElement.className = currentTheme;


let balanceChartInstance = null;
let spendingChartInstance = null;



const elements = {
    roleToggle: document.getElementById('role-toggle'),
    adminActionBar: document.getElementById('admin-action-bar'),
    addTxBtn: document.getElementById('add-transaction-btn'),
    themeToggle: document.getElementById('theme-toggle'),
    themeIcon: document.getElementById('theme-icon'),
    exportCsv: document.getElementById('export-csv'),
    exportJson: document.getElementById('export-json'),

    totalBalance: document.getElementById('total-balance'),
    totalIncome: document.getElementById('total-income'),
    totalExpenses: document.getElementById('total-expenses'),

    txList: document.getElementById('transaction-list'),
    emptyState: document.getElementById('empty-state'),

    filterType: document.getElementById('filter-type'),
    searchTx: document.getElementById('search-tx'),
    sortTx: document.getElementById('sort-tx'),

    modal: document.getElementById('transaction-modal'),
    closeModal: document.getElementById('close-modal'),
    cancelModal: document.getElementById('cancel-modal'),
    form: document.getElementById('transaction-form'),


    txId: document.getElementById('tx-id'),
    txTitle: document.getElementById('tx-title'),
    txAmount: document.getElementById('tx-amount'),
    txCategory: document.getElementById('tx-category'),
    txDate: document.getElementById('tx-date'),
    typeRadios: document.querySelectorAll('input[name="tx-type"]'),

    topInsight: document.getElementById('top-insight')
};


const formatCurrency = (val) => {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(val);
};

const formatDate = (dateStr) => {
    const options = { month: 'short', day: 'numeric', year: 'numeric' };
    return new Date(dateStr).toLocaleDateString('en-US', options);
};


const calculateSummaries = () => {
    let income = 0;
    let expense = 0;

    txData.forEach(tx => {
        if (tx.type === 'income') income += tx.amount;
        else expense += tx.amount;
    });

    const balance = income - expense;

    elements.totalBalance.textContent = formatCurrency(balance);
    elements.totalIncome.textContent = formatCurrency(income);
    elements.totalExpenses.textContent = formatCurrency(expense);
};

const renderTransactions = () => {

    let filtered = txData.filter(tx => {
        const matchesType = filterType === 'all' || tx.type === filterType;
        const matchesSearch = tx.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
            tx.category.toLowerCase().includes(searchQuery.toLowerCase());
        return matchesType && matchesSearch;
    });


    filtered.sort((a, b) => {
        if (sortType === 'date-desc') return new Date(b.date) - new Date(a.date);
        if (sortType === 'date-asc') return new Date(a.date) - new Date(b.date);
        if (sortType === 'amount-desc') return b.amount - a.amount;
        if (sortType === 'amount-asc') return a.amount - b.amount;
        return 0;
    });

    elements.txList.innerHTML = '';

    if (filtered.length === 0) {
        elements.emptyState.classList.remove('hidden');
    } else {
        elements.emptyState.classList.add('hidden');

        filtered.forEach(tx => {
            const tr = document.createElement('tr');

            const isIncome = tx.type === 'income';
            const iconClass = isIncome ? 'fa-arrow-down' : 'fa-arrow-up';
            const iconColor = isIncome ? 'color: var(--success);' : 'color: var(--danger);';
            const amountPrefix = isIncome ? '+' : '-';

            let adminActions = '';
            if (activeRole === 'admin') {
                adminActions = `
                    <td class="admin-col">
                        <button class="btn-icon edit" onclick="openEditModal('${tx.id}')"><i class="fa-solid fa-pen"></i></button>
                        <button class="btn-icon delete" onclick="deleteTransaction('${tx.id}')"><i class="fa-solid fa-trash"></i></button>
                    </td>
                `;
            }

            tr.innerHTML = `
                <td>
                    <div class="tx-info">
                        <div class="tx-icon" style="${iconColor}"><i class="fa-solid ${iconClass}"></i></div>
                        <span class="tx-title">${tx.title}</span>
                    </div>
                </td>
                <td><span class="badge">${tx.category}</span></td>
                <td class="tx-date">${formatDate(tx.date)}</td>
                <td class="tx-amount ${tx.type}">${amountPrefix}${formatCurrency(tx.amount)}</td>
                ${adminActions}
            `;
            elements.txList.appendChild(tr);
        });
    }

    const adminHeaders = document.querySelectorAll('th.admin-col');
    adminHeaders.forEach(th => {
        if (activeRole === 'admin') th.classList.remove('hidden');
        else th.classList.add('hidden');
    });
};

const updateInsights = () => {

    const expensesByCategory = {};
    txData.filter(tx => tx.type === 'expense').forEach(tx => {
        expensesByCategory[tx.category] = (expensesByCategory[tx.category] || 0) + tx.amount;
    });

    let highestCat = '';
    let highestAmount = 0;

    for (const [cat, amt] of Object.entries(expensesByCategory)) {
        if (amt > highestAmount) {
            highestAmount = amt;
            highestCat = cat;
        }
    }

    if (highestCat) {
        elements.topInsight.innerHTML = `
            <h4>Top Spending Area</h4>
            <p>${highestCat} (${formatCurrency(highestAmount)})</p>
            <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Watch your spending in this category!</p>
        `;
    } else {
        elements.topInsight.innerHTML = `
            <h4>Top Spending Area</h4>
            <p>No expenses yet.</p>
        `;
    }
};


const initializeCharts = () => {
    const primaryStr = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#6366f1';
    const successStr = getComputedStyle(document.documentElement).getPropertyValue('--success').trim() || '#10b981';
    const dangerStr = getComputedStyle(document.documentElement).getPropertyValue('--danger').trim() || '#f43f5e';
    const textColor = getComputedStyle(document.documentElement).getPropertyValue('--text-secondary').trim() || '#a1a1aa';
    const gridColor = getComputedStyle(document.documentElement).getPropertyValue('--border-color').trim() || 'rgba(63, 63, 70, 0.4)';


    const ctxBalance = document.getElementById('balanceChart').getContext('2d');

    const balanceMap = {};
    let runningBalance = 0;

    const sortedForChart = [...txData].sort((a, b) => new Date(a.date) - new Date(b.date));

    sortedForChart.forEach(tx => {
        if (tx.type === 'income') runningBalance += tx.amount;
        else runningBalance -= tx.amount;

        balanceMap[tx.date] = runningBalance;
    });

    const labels = Object.keys(balanceMap).slice(-7);
    const dataPoints = labels.map(l => balanceMap[l]);

    if (balanceChartInstance) balanceChartInstance.destroy();

    balanceChartInstance = new Chart(ctxBalance, {
        type: 'line',
        data: {
            labels: labels.map(l => formatDate(l)),
            datasets: [{
                label: 'Balance',
                data: dataPoints,
                borderColor: primaryStr,
                borderWidth: 3,
                tension: 0.4,
                pointBackgroundColor: primaryStr,
                fill: true,
                backgroundColor: 'rgba(99, 102, 241, 0.1)'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor }
                },
                x: {
                    grid: { display: false },
                    ticks: { color: textColor }
                }
            }
        }
    });


    const ctxSpending = document.getElementById('spendingChart').getContext('2d');

    const expensesByCategory = {};
    txData.filter(tx => tx.type === 'expense').forEach(tx => {
        expensesByCategory[tx.category] = (expensesByCategory[tx.category] || 0) + tx.amount;
    });

    const spLabels = Object.keys(expensesByCategory);
    const spData = Object.values(expensesByCategory);

    const softColors = [
        dangerStr,
        '#f59e0b',
        '#8b5cf6',
        '#3b82f6',
        '#ec4899',
        '#14b8a6'
    ];

    if (spendingChartInstance) spendingChartInstance.destroy();

    spendingChartInstance = new Chart(ctxSpending, {
        type: 'doughnut',
        data: {
            labels: spLabels.length > 0 ? spLabels : ['No Data'],
            datasets: [{
                data: spData.length > 0 ? spData : [1],
                backgroundColor: spData.length > 0 ? softColors : [gridColor],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: window.innerWidth < 768 ? 'bottom' : 'right',
                    labels: { color: textColor, padding: 15, font: { family: 'Outfit', size: 12 } }
                }
            },
            cutout: '75%'
        }
    });
};


const updateRoleUI = () => {
    if (activeRole === 'admin') {
        elements.adminActionBar.classList.remove('hidden');
    } else {
        elements.adminActionBar.classList.add('hidden');
    }
    renderTransactions();
};

elements.roleToggle.addEventListener('change', (e) => {
    activeRole = e.target.value;
    updateRoleUI();
});

elements.filterType.addEventListener('change', (e) => {
    filterType = e.target.value;
    renderTransactions();
});

elements.sortTx.addEventListener('change', (e) => {
    sortType = e.target.value;
    renderTransactions();
});

elements.searchTx.addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderTransactions();
});


const updateThemeIcon = () => {
    if (elements.themeToggle) {
        elements.themeToggle.checked = (currentTheme === 'light');
    }
};

elements.themeToggle.addEventListener('change', (e) => {
    currentTheme = e.target.checked ? 'light' : 'dark';
    document.documentElement.className = currentTheme;
    localStorage.setItem('zorvyn_theme', currentTheme);
    updateThemeIcon();
    
    setTimeout(initializeCharts, 50);
});

updateThemeIcon();

const downloadFile = (content, filename, contentType) => {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
};

elements.exportJson.addEventListener('click', () => {
    const jsonStr = JSON.stringify(txData, null, 2);
    downloadFile(jsonStr, 'zorvyn_transactions.json', 'application/json');
});

elements.exportCsv.addEventListener('click', () => {
    if (txData.length === 0) return alert('No data to export');
    const headers = ['id', 'title', 'amount', 'category', 'type', 'date'];
    const csvRows = [];
    csvRows.push(headers.join(','));

    txData.forEach(tx => {
        const values = headers.map(header => {
            let val = tx[header];
            if (typeof val === 'string' && val.includes(',')) {
                val = `"${val}"`;
            }
            return val;
        });
        csvRows.push(values.join(','));
    });

    downloadFile(csvRows.join('\n'), 'zorvyn_transactions.csv', 'text/csv');
});


const openModal = () => elements.modal.classList.remove('hidden');
const closeModal = () => {
    elements.modal.classList.add('hidden');
    elements.form.reset();
    elements.txId.value = '';
    updateCategoryOptions('income');
};

elements.addTxBtn.addEventListener('click', () => {
    document.getElementById('modal-title').textContent = 'New Transaction';
    openModal();
});
elements.closeModal.addEventListener('click', closeModal);
elements.cancelModal.addEventListener('click', closeModal);

const updateCategoryOptions = (type) => {
    const cats = type === 'income'
        ? ['Salary', 'Freelance', 'Investments', 'Other']
        : ['Food & Dining', 'Shopping', 'Transport', 'Utilities', 'Entertainment', 'Other'];

    elements.txCategory.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
};

elements.typeRadios.forEach(radio => {
    radio.addEventListener('change', (e) => {
        updateCategoryOptions(e.target.value);
    });
});

elements.form.addEventListener('submit', (e) => {
    e.preventDefault();

    const id = elements.txId.value;
    const type = document.querySelector('input[name="tx-type"]:checked').value;
    const title = elements.txTitle.value;
    const amount = parseFloat(elements.txAmount.value);
    const category = elements.txCategory.value;
    const date = elements.txDate.value;

    if (id) {
        const index = txData.findIndex(t => t.id === id);
        if (index !== -1) {
            txData[index] = { id, title, amount, category, type, date };
        }
    } else {
        txData.push({
            id: `tx_${Math.random().toString(36).substr(2, 9)}`,
            title, amount, category, type, date
        });
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(txData));

    closeModal();
    refreshAll();
});

window.openEditModal = (id) => {
    const tx = txData.find(t => t.id === id);
    if (!tx) return;

    document.getElementById('modal-title').textContent = 'Edit Transaction';

    elements.txId.value = tx.id;
    elements.txTitle.value = tx.title;
    elements.txAmount.value = tx.amount;
    elements.txDate.value = tx.date;


    document.getElementById(`type-${tx.type}`).checked = true;
    updateCategoryOptions(tx.type);


    elements.txCategory.value = tx.category;

    openModal();
};

window.deleteTransaction = (id) => {
    if (confirm('Are you sure you want to delete this transaction?')) {
        txData = txData.filter(t => t.id !== id);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(txData));
        refreshAll();
    }
};

const refreshAll = () => {
    calculateSummaries();
    renderTransactions();
    updateInsights();
    initializeCharts();
};

refreshAll();
updateRoleUI();
updateCategoryOptions('income'); 
