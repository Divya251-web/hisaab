// Money is stored in paise (whole numbers) to avoid decimal rounding errors.

// Net balance of each person: positive = should receive, negative = should pay.
function getBalances(people, expenses) {
  const balance = {};
  people.forEach(p => (balance[p.id] = 0));

  expenses.forEach(e => {
    balance[e.paidBy] += e.amount;
    const share = Math.floor(e.amount / e.sharedBy.length);
    let extra = e.amount % e.sharedBy.length; // leftover paise
    e.sharedBy.forEach(id => {
      balance[id] -= share + (extra > 0 ? 1 : 0);
      extra--;
    });
  });
  return balance;
}

// Within one set, repeatedly let a debtor pay a creditor.
// A set of n people needs at most n - 1 payments.
function payWithin(entries) {
  const debtors = entries.filter(x => x.amount < 0).map(x => ({ id: x.id, amount: -x.amount }));
  const creditors = entries.filter(x => x.amount > 0).map(x => ({ ...x }));
  const payments = [];
  let d = 0, c = 0;

  while (d < debtors.length && c < creditors.length) {
    const amount = Math.min(debtors[d].amount, creditors[c].amount);
    payments.push({ from: debtors[d].id, to: creditors[c].id, amount });
    debtors[d].amount -= amount;
    creditors[c].amount -= amount;
    if (debtors[d].amount === 0) d++;
    if (creditors[c].amount === 0) c++;
  }
  return payments;
}

// Fewest payments = split people into as many zero-total subgroups as possible.
// Each subgroup of size k then needs only k - 1 payments.
function settleUp(balance) {
  const entries = Object.entries(balance)
    .filter(([, amount]) => amount !== 0)
    .map(([id, amount]) => ({ id, amount }));
  const n = entries.length;

  // The exact search doubles with every person, so large groups use the simple method.
  if (n > 15) return payWithin(entries);

  // A "mask" is a number whose bits say which people are in a set.
  const size = 1 << n;
  const sum = new Array(size).fill(0);
  const best = new Array(size).fill(0); // max zero-total subgroups inside the mask
  const removed = new Array(size).fill(0);

  for (let mask = 1; mask < size; mask++) {
    for (let i = 0; i < n; i++) {
      if (!(mask & (1 << i))) continue;
      const rest = mask ^ (1 << i);
      sum[mask] = sum[rest] + entries[i].amount;
      if (removed[mask] === 0 || best[rest] > best[mask]) {
        best[mask] = best[rest];
        removed[mask] = 1 << i;
      }
    }
    if (sum[mask] === 0) best[mask]++;
  }

  // Walk back from the full set, cutting a subgroup at each zero total.
  const payments = [];
  let mask = size - 1;
  let group = [];
  while (mask) {
    const bit = removed[mask];
    group.push(entries[Math.log2(bit)]);
    mask ^= bit;
    if (sum[mask] === 0) {
      payments.push(...payWithin(group));
      group = [];
    }
  }
  return payments;
}

if (typeof module !== "undefined") module.exports = { getBalances, settleUp };
