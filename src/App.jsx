import { useEffect, useState } from "react";
import axios from "axios";
import { motion, AnimatePresence } from "framer-motion";
import confetti from "canvas-confetti";
import {
  Wallet,
  Users,
  PlusCircle,
  CheckCircle2,
  Trash2,
  ArrowRight,
  Sparkles,
  Receipt,
  ChevronDown,
  ChevronUp,
  UserPlus,
  FolderPlus,
  Utensils,
  Car,
  Plane,
  Home,
  Fuel,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const CATEGORY_META = {
  food: { label: "Food", icon: Utensils, color: "bg-orange-100 text-orange-600" },
  dining: { label: "Dining", icon: Utensils, color: "bg-rose-100 text-rose-600" },
  travel: { label: "Travel", icon: Plane, color: "bg-sky-100 text-sky-600" },
  lodging: { label: "Lodging", icon: Home, color: "bg-purple-100 text-purple-600" },
  fuel: { label: "Fuel", icon: Fuel, color: "bg-amber-100 text-amber-600" },
};

function Avatar({ name, size = "md" }) {
  const initials = (name || "?")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  const colors = [
    "from-emerald-500 to-teal-600",
    "from-indigo-500 to-blue-600",
    "from-violet-500 to-purple-600",
    "from-amber-500 to-orange-600",
    "from-rose-500 to-pink-600",
  ];
  const colorIdx = (name?.charCodeAt(0) || 0) % colors.length;
  const dims = size === "sm" ? "w-7 h-7 text-xs" : "w-9 h-9 text-sm";

  return (
    <div
      className={`${dims} rounded-full bg-gradient-to-br ${colors[colorIdx]} text-white font-bold flex items-center justify-center shadow-sm shrink-0`}
    >
      {initials}
    </div>
  );
}

export default function App() {
  const [users, setUsers] = useState([]);
  const [groups, setGroups] = useState([]);
  const [selectedGroup, setSelectedGroup] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [simplifiedDebts, setSimplifiedDebts] = useState([]);
  const [expandedExpense, setExpandedExpense] = useState(null);
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  // Collapsible Quick-Setup Drawer (Add User / Group)
  const [showManageDrawer, setShowManageDrawer] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newGroupName, setNewGroupName] = useState("");

  // Expense form
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [category, setCategory] = useState("food");
  const [splitType, setSplitType] = useState("equal");
  const [splitInputs, setSplitInputs] = useState({});

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const userMap = Object.fromEntries(users.map((u) => [u.user_id, u.name]));

  const activeParticipants = selectedGroup
    ? (groups.find((g) => g.group_id === selectedGroup)?.members || []).map((m) => ({
        user_id: m.user_id,
        name: m.user__name,
      }))
    : users;

  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);
  const totalUnsettled = simplifiedDebts.reduce((sum, d) => sum + d.amount, 0);

  const refreshData = async (groupId = selectedGroup) => {
    const query = groupId ? `?group_id=${groupId}` : "";
    const [uRes, gRes, eRes, bRes] = await Promise.all([
      axios.get(`${API}/users/`),
      axios.get(`${API}/groups/`),
      axios.get(`${API}/expenses/${query}`),
      axios.get(`${API}/balances/${query}`),
    ]);
    setUsers(uRes.data);
    setGroups(gRes.data);
    setExpenses(eRes.data);
    setSimplifiedDebts(bRes.data.simplified_debts);
    if (!paidBy && uRes.data.length > 0) setPaidBy(uRes.data[0].user_id);
  };

  useEffect(() => {
    refreshData();
  }, [selectedGroup]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/users/`, { name: newUserName, email: newUserEmail });
    showToast(`Added ${newUserName}!`);
    setNewUserName("");
    setNewUserEmail("");
    refreshData();
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/groups/`, {
      group_name: newGroupName,
      member_ids: users.map((u) => u.user_id),
    });
    showToast(`Group "${newGroupName}" created!`);
    setNewGroupName("");
    refreshData();
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    setLoading(true);
    const split_details = {};
    activeParticipants.forEach((p) => {
      split_details[p.user_id] = splitType === "equal" ? 0 : parseFloat(splitInputs[p.user_id] || 0);
    });

    try {
      await axios.post(`${API}/expenses/`, {
        description,
        amount: parseFloat(amount),
        paid_by: paidBy,
        category,
        splittype: splitType,
        group_id: selectedGroup || null,
        split_details,
      });
      showToast(`Added "${description}" (₹${amount})`);
      setDescription("");
      setAmount("");
      setSplitInputs({});
      await refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Failed to add expense", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId, desc) => {
    await axios.delete(`${API}/expenses/${expenseId}/`);
    showToast(`Deleted "${desc}" & reversed balances`, "info");
    refreshData();
  };

  const handleSettle = async (debt) => {
    await axios.post(`${API}/settle/`, {
      paid_by: debt.from,
      paid_to: debt.to,
      amount: debt.amount,
      group_id: selectedGroup || null,
    });
    confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
    showToast(`${userMap[debt.from]} settled ₹${debt.amount} with ${userMap[debt.to]}!`);
    refreshData();
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-slate-800 pb-12">
      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-white font-medium flex items-center gap-2 ${
              toast.type === "error"
                ? "bg-rose-600"
                : toast.type === "info"
                ? "bg-slate-700"
                : "bg-emerald-600"
            }`}
          >
            <Sparkles className="w-4 h-4" />
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Glass Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-white/10 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-tr from-emerald-400 to-teal-500 rounded-xl shadow-lg shadow-emerald-500/30">
              <Wallet className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight">Splitwise Engine</h1>
              <p className="text-xs text-emerald-300/80">Double-Entry Ledger & Debt Simplifier</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => setShowManageDrawer(!showManageDrawer)}
              className="bg-white/10 hover:bg-white/20 text-white text-sm px-4 py-2 rounded-xl border border-white/15 flex items-center gap-2 transition"
            >
              <Users className="w-4 h-4 text-emerald-400" />
              Manage People & Groups
              {showManageDrawer ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </motion.button>

            <select
              className="bg-slate-900/90 text-white border border-white/20 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
            >
              <option value="">All Expenses (Global)</option>
              {groups.map((g) => (
                <option key={g.group_id} value={g.group_id}>
                  Group: {g.group_name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 mt-6 space-y-6">
        {/* Collapsible Drawer for Users & Groups */}
        <AnimatePresence>
          {showManageDrawer && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="grid md:grid-cols-2 gap-4 bg-white/95 backdrop-blur p-5 rounded-2xl shadow-xl">
                <form onSubmit={handleCreateUser} className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-emerald-600" /> Add New Person
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="border border-slate-200 p-2.5 rounded-xl w-1/3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Name"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      required
                    />
                    <input
                      className="border border-slate-200 p-2.5 rounded-xl w-1/2 text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                      placeholder="Email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      required
                    />
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      className="bg-slate-900 hover:bg-slate-800 text-white px-4 rounded-xl text-sm font-medium"
                    >
                      Add
                    </motion.button>
                  </div>
                </form>

                <form onSubmit={handleCreateGroup} className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <FolderPlus className="w-3.5 h-3.5 text-indigo-600" /> Create Group (Includes All Users)
                  </label>
                  <div className="flex gap-2">
                    <input
                      className="border border-slate-200 p-2.5 rounded-xl flex-1 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                      placeholder="e.g., Goa Trip, Flat 402..."
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      required
                    />
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 rounded-xl text-sm font-medium"
                    >
                      Create
                    </motion.button>
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Animated Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { label: "Total Group Spend", value: `₹${totalSpent.toFixed(2)}`, sub: `${expenses.length} recorded bills`, accent: "text-emerald-400" },
            { label: "Unsettled Balance", value: `₹${totalUnsettled.toFixed(2)}`, sub: `${simplifiedDebts.length} simplified transfers`, accent: "text-amber-400" },
            { label: "Active Members", value: activeParticipants.length, sub: users.map((u) => u.name).join(", ") || "No users yet", accent: "text-sky-400" },
          ].map((stat, idx) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.08 }}
              className="bg-white/10 backdrop-blur-md border border-white/10 p-5 rounded-2xl text-white"
            >
              <p className="text-xs uppercase tracking-wider text-slate-300">{stat.label}</p>
              <p className={`text-2xl font-extrabold mt-1 ${stat.accent}`}>{stat.value}</p>
              <p className="text-xs text-slate-400 mt-1 truncate">{stat.sub}</p>
            </motion.div>
          ))}
        </div>

        {/* Main Workspace */}
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left Column: Add Expense Card */}
          <motion.form
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            onSubmit={handleAddExpense}
            className="lg:col-span-5 bg-white p-6 rounded-2xl shadow-xl space-y-4 h-fit"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <PlusCircle className="w-5 h-5 text-emerald-600" />
              <h2 className="font-bold text-lg text-slate-800">Record New Expense</h2>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">What was it for?</label>
              <input
                className="mt-1 border border-slate-200 p-2.5 w-full rounded-xl focus:ring-2 focus:ring-emerald-500 outline-none transition"
                placeholder="e.g., Beach Shack Dinner"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-500">Total Amount (₹)</label>
              <input
                type="number"
                step="0.01"
                className="mt-1 border border-slate-200 p-2.5 w-full rounded-xl text-lg font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 outline-none transition"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-500">Paid By</label>
                <select
                  className="mt-1 border border-slate-200 p-2.5 w-full rounded-xl bg-slate-50 text-sm"
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                >
                  {activeParticipants.map((u) => (
                    <option key={u.user_id} value={u.user_id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-500">Category</label>
                <select
                  className="mt-1 border border-slate-200 p-2.5 w-full rounded-xl bg-slate-50 text-sm"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {Object.entries(CATEGORY_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Interactive Split Strategy Pill Selector */}
            <div>
              <label className="text-xs font-semibold text-slate-500 block mb-1.5">Split Method</label>
              <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl">
                {[
                  { id: "equal", label: "Equal" },
                  { id: "exact", label: "Exact (₹)" },
                  { id: "percent", label: "Percent (%)" },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setSplitType(tab.id)}
                    className={`py-2 text-xs font-bold rounded-lg transition ${
                      splitType === tab.id
                        ? "bg-white text-emerald-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Animated Custom Split Inputs */}
            <AnimatePresence>
              {splitType !== "equal" && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  className="space-y-2 border-t border-slate-100 pt-3 overflow-hidden"
                >
                  {activeParticipants.map((u) => (
                    <div key={u.user_id} className="flex justify-between items-center text-sm bg-slate-50 px-3 py-2 rounded-xl">
                      <div className="flex items-center gap-2">
                        <Avatar name={u.name} size="sm" />
                        <span className="font-medium">{u.name}</span>
                      </div>
                      <input
                        type="number"
                        step="0.01"
                        className="border border-slate-200 p-1.5 rounded-lg w-24 text-right bg-white"
                        placeholder={splitType === "percent" ? "0 %" : "₹ 0"}
                        value={splitInputs[u.user_id] || ""}
                        onChange={(e) => setSplitInputs({ ...splitInputs, [u.user_id]: e.target.value })}
                      />
                    </div>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              disabled={loading}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white py-3 rounded-xl w-full font-bold shadow-lg shadow-emerald-600/25 transition"
            >
              {loading ? "Saving..." : "Split & Save Expense"}
            </motion.button>
          </motion.form>

          {/* Right Column: Simplified Debts & Interactive Expense History */}
          <div className="lg:col-span-7 space-y-6">
            {/* Simplified Debts Card */}
            <div className="bg-white p-6 rounded-2xl shadow-xl">
              <div className="flex justify-between items-center mb-4">
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-amber-500" />
                  Simplified Debts
                </h2>
                <span className="text-xs bg-amber-100 text-amber-800 px-2.5 py-1 rounded-full font-semibold">
                  Min-Transaction Heap
                </span>
              </div>

              {simplifiedDebts.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-8 bg-emerald-50/60 rounded-xl border border-emerald-100"
                >
                  <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                  <p className="font-semibold text-emerald-900">All balances settled!</p>
                  <p className="text-xs text-emerald-600">Nobody owes anything right now.</p>
                </motion.div>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {simplifiedDebts.map((d) => (
                      <motion.div
                        key={`${d.from}-${d.to}`}
                        layout
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 40 }}
                        className="flex flex-wrap justify-between items-center gap-3 bg-gradient-to-r from-amber-50 to-orange-50/60 border border-amber-200/70 p-3.5 rounded-xl"
                      >
                        <div className="flex items-center gap-2.5">
                          <Avatar name={userMap[d.from]} size="sm" />
                          <span className="font-bold text-slate-800">{userMap[d.from]}</span>
                          <ArrowRight className="w-4 h-4 text-slate-400" />
                          <Avatar name={userMap[d.to]} size="sm" />
                          <span className="font-bold text-slate-800">{userMap[d.to]}</span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-emerald-700 font-extrabold text-base">₹{d.amount}</span>
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.93 }}
                            onClick={() => handleSettle(d)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg shadow-sm transition"
                          >
                            Settle Up
                          </motion.button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Expandable Recent Expenses Feed */}
            <div className="bg-white p-6 rounded-2xl shadow-xl">
              <h2 className="font-bold text-lg mb-4 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-indigo-600" />
                Recent Expenses
              </h2>

              {expenses.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-6">No expenses recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  <AnimatePresence>
                    {expenses.map((exp) => {
                      const cat = CATEGORY_META[exp.category] || CATEGORY_META.food;
                      const CatIcon = cat.icon;
                      const isExpanded = expandedExpense === exp.expense_id;

                      return (
                        <motion.div
                          key={exp.expense_id}
                          layout
                          initial={{ opacity: 0, y: 12 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95 }}
                          className="border border-slate-100 hover:border-slate-200 rounded-xl p-3.5 transition bg-slate-50/50"
                        >
                          <div
                            onClick={() => setExpandedExpense(isExpanded ? null : exp.expense_id)}
                            className="flex justify-between items-center cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <div className={`p-2.5 rounded-xl ${cat.color}`}>
                                <CatIcon className="w-4 h-4" />
                              </div>
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className="font-bold text-slate-800">{exp.description}</p>
                                  <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-200/80 text-slate-600 px-2 py-0.5 rounded-md">
                                    {exp.splittype}
                                  </span>
                                </div>
                                <p className="text-xs text-slate-500">
                                  Paid by <strong className="text-slate-700">{exp.paid_by_name}</strong> • Click to view split
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-4">
                              <span className="font-extrabold text-slate-900">₹{exp.amount}</span>
                              <motion.button
                                whileHover={{ scale: 1.15 }}
                                whileTap={{ scale: 0.9 }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteExpense(exp.expense_id, exp.description);
                                }}
                                className="text-slate-400 hover:text-rose-600 p-1 transition"
                                title="Delete & Reverse Expense"
                              >
                                <Trash2 className="w-4 h-4" />
                              </motion.button>
                            </div>
                          </div>

                          {/* Expandable Split Breakdown */}
                          <AnimatePresence>
                            {isExpanded && exp.splits && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: "auto" }}
                                exit={{ opacity: 0, height: 0 }}
                                className="mt-3 pt-3 border-t border-slate-200/70 grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-hidden"
                              >
                                {exp.splits.map((s) => (
                                  <div
                                    key={s.user_id}
                                    className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-100 text-xs"
                                  >
                                    <span className="font-medium text-slate-600">{s.user__name}</span>
                                    <span className="font-bold text-slate-800">₹{s.amount_owed}</span>
                                  </div>
                                ))}
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}