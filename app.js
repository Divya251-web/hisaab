const KEY = "hisaab-data";
const $ = id => document.getElementById(id);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const rupees = paise => "₹" + (paise / 100).toFixed(2);
const newGroup = name => ({ id: newId(), name, people: [], expenses: [] });

let data = load();
let editingId = null;

// ---------- storage ----------
function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved && saved.groups.length) return saved;
  } catch (e) { /* nothing saved yet, or unreadable */ }
  const first = newGroup("My group");
  return { groups: [first], current: first.id };
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); }
  catch (e) { alert("Could not save in this browser."); }
}

const group = () => data.groups.find(g => g.id === data.current);
const nameOf = id => group().people.find(p => p.id === id).name;

// ---------- drawing the screen ----------
// Makes an element using textContent, so typed text is never run as HTML.
function el(tag, text, onClick) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (onClick) {
    node.type = "button";
    node.onclick = onClick;
  }
  return node;
}

function render() {
  const g = group();

  $("groupSelect").replaceChildren(...data.groups.map(x => new Option(x.name, x.id)));
  $("groupSelect").value = g.id;

  $("peopleList").replaceChildren(...g.people.map(p => {
    const li = el("li", p.name);
    const remove = el("button", "✕", () => removePerson(p.id));
    remove.setAttribute("aria-label", "Remove " + p.name);
    li.append(remove);
    return li;
  }));

  $("paidBy").replaceChildren(...g.people.map(p => new Option(p.name, p.id)));
  $("sharedBy").replaceChildren(...g.people.map(p => {
    const label = document.createElement("label");
    const box = document.createElement("input");
    box.type = "checkbox";
    box.value = p.id;
    box.checked = true;
    label.append(box, " " + p.name);
    return label;
  }));

  $("expenseList").replaceChildren(...g.expenses.map(e => {
    const li = document.createElement("li");
    li.append(
      el("span", `${e.desc}: ${rupees(e.amount)} paid by ${nameOf(e.paidBy)}, split ${e.sharedBy.length} ways`),
      el("button", "Edit", () => startEdit(e)),
      el("button", "Delete", () => deleteExpense(e.id))
    );
    return li;
  }));
  if (!g.expenses.length) $("expenseList").append(el("li", "No expenses yet."));

  const payments = settleUp(getBalances(g.people, g.expenses));
  $("settleList").replaceChildren(...payments.map(p =>
    el("li", `${nameOf(p.from)} pays ${nameOf(p.to)} ${rupees(p.amount)}`)
  ));
  if (!payments.length) $("settleList").append(el("li", "All settled."));
}

// ---------- actions ----------
function resetForm() {
  editingId = null;
  $("expenseForm").reset();
  $("error").textContent = "";
  $("formTitle").textContent = "Add expense";
  $("saveExpense").textContent = "Add expense";
  $("cancelEdit").hidden = true;
}

function update() {
  save();
  resetForm();
  render();
}

function removePerson(id) {
  const g = group();
  if (g.expenses.some(e => e.paidBy === id || e.sharedBy.includes(id))) {
    alert("This person is part of an expense. Edit or delete it first.");
    return;
  }
  g.people = g.people.filter(p => p.id !== id);
  update();
}

function startEdit(expense) {
  editingId = expense.id;
  $("desc").value = expense.desc;
  $("amount").value = expense.amount / 100;
  $("paidBy").value = expense.paidBy;
  $("sharedBy").querySelectorAll("input").forEach(box => {
    box.checked = expense.sharedBy.includes(box.value);
  });
  $("formTitle").textContent = "Edit expense";
  $("saveExpense").textContent = "Save changes";
  $("cancelEdit").hidden = false;
  $("expenseForm").scrollIntoView({ behavior: "smooth" });
}

function deleteExpense(id) {
  if (!confirm("Delete this expense?")) return;
  group().expenses = group().expenses.filter(e => e.id !== id);
  update();
}

$("expenseForm").onsubmit = event => {
  event.preventDefault();
  const desc = $("desc").value.trim();
  const amount = Math.round(Number($("amount").value) * 100);
  const sharedBy = [...$("sharedBy").querySelectorAll("input:checked")].map(b => b.value);

  if (!group().people.length) return ($("error").textContent = "Add people first.");
  if (!desc || !(amount > 0)) return ($("error").textContent = "Enter a description and a valid amount.");
  if (!sharedBy.length) return ($("error").textContent = "Select at least one person to split with.");

  const expense = { id: editingId || newId(), desc, amount, paidBy: $("paidBy").value, sharedBy };
  const list = group().expenses;
  const index = list.findIndex(e => e.id === editingId);
  if (index >= 0) list[index] = expense;
  else list.push(expense);
  update();
};

$("personForm").onsubmit = event => {
  event.preventDefault();
  const name = $("personName").value.trim();
  if (!name) return;
  if (group().people.some(p => p.name.toLowerCase() === name.toLowerCase())) {
    alert("That name is already in the group.");
    return;
  }
  group().people.push({ id: newId(), name });
  $("personForm").reset();
  update();
};

$("groupForm").onsubmit = event => {
  event.preventDefault();
  const name = $("groupName").value.trim();
  if (!name) return;
  const g = newGroup(name);
  data.groups.push(g);
  data.current = g.id;
  $("groupForm").reset();
  update();
};

$("groupSelect").onchange = event => {
  data.current = event.target.value;
  update();
};

$("deleteGroup").onclick = () => {
  if (!confirm(`Delete "${group().name}" and all its expenses?`)) return;
  data.groups = data.groups.filter(g => g.id !== data.current);
  if (!data.groups.length) data.groups.push(newGroup("My group"));
  data.current = data.groups[0].id;
  update();
};

$("cancelEdit").onclick = () => { resetForm(); render(); };

render();
