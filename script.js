const MIN_BALANCE = 500;
const STORAGE_KEY = "northstar-banking-accounts";

let accounts = loadAccounts();
let transactionAccountNumber = null;
let transactionType = null;

function loadAccounts() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveAccounts() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(accounts));
}

function formatMoney(amount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD"
  }).format(amount);
}

function getNextAccountNumber() {
  return accounts.reduce((max, account) => Math.max(max, account.accountNumber), 0) + 1;
}

function escapeHtml(value) {
  const element = document.createElement("span");
  element.textContent = value;
  return element.innerHTML;
}

function getInitials(firstName, lastName) {
  return `${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase();
}

function render() {
  const totalBalance = accounts.reduce((sum, account) => sum + account.balance, 0);
  document.getElementById("totalAccounts").textContent = accounts.length;
  document.getElementById("totalBalance").textContent = formatMoney(totalBalance);

  renderRecentAccounts();
  renderAccounts(document.getElementById("accountSearch").value);
}

function accountRow(account, includeActions = false) {
  const holder = `${account.firstName} ${account.lastName}`;
  const low = account.balance < MIN_BALANCE;
  const accountNumber = String(account.accountNumber).padStart(5, "0");

  return `
    <tr>
      <td><div class="account-cell"><strong>#${accountNumber}</strong><span>Savings account</span></div></td>
      <td><div class="holder"><div class="avatar">${getInitials(account.firstName, account.lastName)}</div><strong>${escapeHtml(holder)}</strong></div></td>
      <td class="balance">${formatMoney(account.balance)}</td>
      <td><span class="status ${low ? "low-status" : "active-status"}">${low ? "Low balance" : "Active"}</span></td>
      ${includeActions ? `
        <td>
          <div class="row-actions">
            <button class="action-button deposit" data-deposit="${account.accountNumber}">Deposit</button>
            <button class="action-button withdraw" data-withdraw="${account.accountNumber}">Withdraw</button>
            <button class="action-button close" data-close="${account.accountNumber}">Close</button>
          </div>
        </td>` : "<td></td>"}
    </tr>`;
}

function renderRecentAccounts() {
  const body = document.getElementById("recentAccountsBody");
  const recent = [...accounts].sort((a, b) => b.accountNumber - a.accountNumber).slice(0, 5);
  body.innerHTML = recent.length
    ? recent.map(account => accountRow(account)).join("")
    : `<tr class="empty-row"><td colspan="5">No accounts have been created yet.</td></tr>`;
}

function renderAccounts(search = "") {
  const body = document.getElementById("accountsBody");
  const query = search.trim().toLowerCase();
  const filtered = accounts.filter(account => {
    const holder = `${account.firstName} ${account.lastName}`.toLowerCase();
    return holder.includes(query) || String(account.accountNumber).includes(query);
  });

  body.innerHTML = filtered.length
    ? filtered.map(account => accountRow(account, true)).join("")
    : `<tr class="empty-row"><td colspan="5">No matching accounts found.</td></tr>`;
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => toast.classList.remove("show"), 2800);
}

function switchView(viewName) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));

  document.getElementById(`${viewName}View`).classList.add("active");
  document.querySelector(`[data-view="${viewName}"]`).classList.add("active");
  document.getElementById("pageTitle").textContent = viewName === "dashboard" ? "Dashboard" : "Accounts";
  document.querySelector(".sidebar").classList.remove("open");
}

function openAccountModal() {
  document.getElementById("openAccountForm").reset();
  document.querySelector('[name="balance"]').value = MIN_BALANCE;
  document.getElementById("accountModal").classList.add("open");
  document.querySelector('[name="firstName"]').focus();
}

function closeAccountModal() {
  document.getElementById("accountModal").classList.remove("open");
}

function openTransactionModal(accountNumber, type) {
  const account = accounts.find(item => item.accountNumber === accountNumber);
  if (!account) return;

  transactionAccountNumber = accountNumber;
  transactionType = type;
  const isDeposit = type === "deposit";
  document.getElementById("transactionModalTitle").textContent = isDeposit ? "Deposit funds" : "Withdraw funds";
  document.getElementById("transactionEyebrow").textContent = isDeposit ? "Add funds" : "Cash withdrawal";
  document.getElementById("transactionSubmit").textContent = isDeposit ? "Confirm deposit" : "Confirm withdrawal";
  document.getElementById("transactionError").textContent = "";
  document.getElementById("transactionAmount").value = "";
  document.getElementById("transactionAccount").innerHTML =
    `<div><strong>${escapeHtml(`${account.firstName} ${account.lastName}`)}</strong><span>#${String(account.accountNumber).padStart(5, "0")}</span></div><b>${formatMoney(account.balance)}</b>`;
  document.getElementById("transactionModal").classList.add("open");
  document.getElementById("transactionAmount").focus();
}

function closeTransactionModal() {
  document.getElementById("transactionModal").classList.remove("open");
  transactionAccountNumber = null;
  transactionType = null;
}

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.querySelectorAll("[data-view-link]").forEach(button => {
  button.addEventListener("click", () => switchView(button.dataset.viewLink));
});

document.getElementById("menuButton").addEventListener("click", () => {
  document.querySelector(".sidebar").classList.toggle("open");
});

document.getElementById("openAccountButton").addEventListener("click", openAccountModal);
document.querySelectorAll("[data-close-modal]").forEach(button => button.addEventListener("click", closeAccountModal));
document.querySelectorAll("[data-close-transaction]").forEach(button => button.addEventListener("click", closeTransactionModal));

document.getElementById("openAccountForm").addEventListener("submit", event => {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const firstName = form.get("firstName").trim();
  const lastName = form.get("lastName").trim();
  const balance = Number(form.get("balance"));

  if (!firstName || !lastName) return;
  if (!Number.isFinite(balance) || balance < 0) {
    showToast("Enter a valid initial balance.");
    return;
  }

  accounts.push({
    accountNumber: getNextAccountNumber(),
    firstName,
    lastName,
    balance: Math.round(balance * 100) / 100
  });
  saveAccounts();
  closeAccountModal();
  render();
  showToast("Account created successfully.");
});

document.getElementById("transactionForm").addEventListener("submit", event => {
  event.preventDefault();
  const amount = Number(document.getElementById("transactionAmount").value);
  const account = accounts.find(item => item.accountNumber === transactionAccountNumber);
  const error = document.getElementById("transactionError");

  if (!account || !Number.isFinite(amount) || amount <= 0) {
    error.textContent = "Enter a valid amount greater than $0.00.";
    return;
  }

  if (transactionType === "withdraw" && account.balance - amount < MIN_BALANCE) {
    error.textContent = `Withdrawal denied. A balance of ${formatMoney(MIN_BALANCE)} must remain.`;
    return;
  }

  account.balance = Math.round((account.balance + (transactionType === "deposit" ? amount : -amount)) * 100) / 100;
  saveAccounts();
  closeTransactionModal();
  render();
  showToast(transactionType === "deposit" ? "Deposit completed." : "Withdrawal completed.");
});

document.getElementById("accountSearch").addEventListener("input", event => renderAccounts(event.target.value));

document.getElementById("accountsBody").addEventListener("click", event => {
  const depositButton = event.target.closest("[data-deposit]");
  const withdrawButton = event.target.closest("[data-withdraw]");
  const closeButton = event.target.closest("[data-close]");

  if (depositButton) openTransactionModal(Number(depositButton.dataset.deposit), "deposit");
  if (withdrawButton) openTransactionModal(Number(withdrawButton.dataset.withdraw), "withdraw");
  if (closeButton) {
    const accountNumber = Number(closeButton.dataset.close);
    const account = accounts.find(item => item.accountNumber === accountNumber);
    if (account && window.confirm(`Close account #${String(accountNumber).padStart(5, "0")} for ${account.firstName} ${account.lastName}?`)) {
      accounts = accounts.filter(item => item.accountNumber !== accountNumber);
      saveAccounts();
      render();
      showToast("Account closed successfully.");
    }
  }
});

document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
  backdrop.addEventListener("click", event => {
    if (event.target === backdrop) {
      backdrop.classList.remove("open");
    }
  });
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeAccountModal();
    closeTransactionModal();
  }
});

render();
