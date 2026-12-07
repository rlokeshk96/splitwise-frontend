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
  Pencil,
  ArrowRight,
  Sparkles,
  Receipt,
  ChevronDown,
  ChevronUp,
  UserPlus,
  FolderPlus,
  Utensils,
  Plane,
  Home,
  Fuel,
  X,
  Banknote,
  Loader2,
  UserCheck,
} from "lucide-react";

const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api";

const CATEGORY_META = {
  food: { label: "Food", icon: Utensils, color: "bg-orange-100 text-orange-600" },
  dining: { label: "Dining", icon: Utensils, color: "bg-rose-100 text-rose-600" },
  travel: { label: "Travel", icon: Plane, color: "bg-sky-100 text-sky-600" },
  lodging: { label: "Lodging", icon: Home, color: "bg-purple-100 text-purple-600" },
  fuel: { label: "Fuel", icon: Fuel, color: "bg-amber-100 text-amber-600" },
};

const formatINR = (val) =>
  Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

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
  const dims = size === "sm" ? "w-7 h-7 text-xs" : "w-8 h-8 sm:w-9 sm:h-9 text-xs sm:text-sm";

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
  const [currentUserId, setCurrentUserId] = useState("");
  const [expenses, setExpenses] = useState([]);
  const [settlements, setSettlements] = useState([]);
  const [simplifiedDebts, setSimplifiedDebts] = useState([]);
  const [netBalances, setNetBalances] = useState({});

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [expandedExpense, setExpandedExpense] = useState(null);
  const [activityTab, setActivityTab] = useState("expenses");
  const [toast, setToast] = useState(null);
  const [loading, setLoading] = useState(false);

  // Manage People & Groups Drawer
  const [showManageDrawer, setShowManageDrawer] = useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newGroupName, setNewGroupName] = useState("");
  const [selectedGroupMembers, setSelectedGroupMembers] = useState({});
  const [memberToAdd, setMemberToAdd] = useState("");

  // Expense Form (Create & Edit)
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [paidBy, setPaidBy] = useState("");
  const [category, setCategory] = useState("food");
  const [splitType, setSplitType] = useState("equal");
  const [includedUsers, setIncludedUsers] = useState({});
  const [splitInputs, setSplitInputs] = useState({});

  // Partial Settlement Modal
  const [settleModalDebt, setSettleModalDebt] = useState(null);
  const [settleAmount, setSettleAmount] = useState("");

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3200);
  };

  const userMap = Object.fromEntries(users.map((u) => [u.user_id, u.name]));

  const currentGroupObj = groups.find((g) => g.group_id === selectedGroup);
  const activeParticipants = selectedGroup
    ? (currentGroupObj?.members || []).map((m) => ({
        user_id: m.user_id,
        name: m.user__name,
      }))
    : users;

  const nonGroupUsers = selectedGroup
    ? users.filter((u) => !activeParticipants.some((p) => p.user_id === u.user_id))
    : [];

  const refreshData = async (groupId = selectedGroup) => {
    const query = groupId ? `?group_id=${groupId}` : "";
    try {
      const [uRes, gRes, eRes, bRes, sRes] = await Promise.all([
        axios.get(`${API}/users/`),
        axios.get(`${API}/groups/`),
        axios.get(`${API}/expenses/${query}`),
        axios.get(`${API}/balances/${query}`),
        axios.get(`${API}/settle/${query}`),
      ]);
      setUsers(uRes.data);
      setGroups(gRes.data);
      setExpenses(eRes.data);
      setSimplifiedDebts(bRes.data.simplified_debts);
      setNetBalances(bRes.data.net_balances || {});
      setSettlements(sRes.data);

      if (uRes.data.length > 0) {
        if (!currentUserId) setCurrentUserId(uRes.data[0].user_id);
        if (!paidBy) setPaidBy(uRes.data[0].user_id);
        if (Object.keys(selectedGroupMembers).length === 0) {
          setSelectedGroupMembers(Object.fromEntries(uRes.data.map((u) => [u.user_id, true])));
        }
      }
    } finally {
      setIsInitialLoading(false);
    }
  };

  useEffect(() => {
    refreshData();
  }, [selectedGroup]);

  useEffect(() => {
    if (!editingExpenseId && activeParticipants.length > 0) {
      setIncludedUsers(Object.fromEntries(activeParticipants.map((p) => [p.user_id, true])));
      if (!activeParticipants.some((p) => p.user_id === paidBy)) {
        setPaidBy(activeParticipants[0].user_id);
      }
    }
  }, [selectedGroup, users.length, groups.length]);

  // Live Split Validation Math
  const numericAmount = parseFloat(amount) || 0;
  const checkedParticipants = activeParticipants.filter((p) => includedUsers[p.user_id]);
  const assignedTotal = checkedParticipants.reduce(
    (sum, p) => sum + (parseFloat(splitInputs[p.user_id]) || 0),
    0
  );

  const isMathValid =
    checkedParticipants.length > 0 &&
    numericAmount > 0 &&
    (splitType === "equal" ||
      (splitType === "exact" && Math.abs(assignedTotal - numericAmount) < 0.01) ||
      (splitType === "percent" && Math.abs(assignedTotal - 100) < 0.01));

  const myNet = netBalances[currentUserId] || 0;
  const totalSpent = expenses.reduce((sum, e) => sum + e.amount, 0);

  const resetExpenseForm = () => {
    setEditingExpenseId(null);
    setDescription("");
    setAmount("");
    setSplitInputs({});
    setSplitType("equal");
    setIncludedUsers(Object.fromEntries(activeParticipants.map((p) => [p.user_id, true])));
  };

  const startEditExpense = (exp) => {
    setEditingExpenseId(exp.expense_id);
    setDescription(exp.description);
    setAmount(String(exp.amount));
    setPaidBy(exp.paid_by);
    setCategory(exp.category);
    setSplitType(exp.splittype);

    const inc = {};
    const inp = {};
    activeParticipants.forEach((p) => {
      const found = exp.splits.find((s) => s.user_id === p.user_id);
      inc[p.user_id] = Boolean(found);
      if (found) {
        inp[p.user_id] =
          exp.splittype === "percent"
            ? String(Math.round((found.amount_owed / exp.amount) * 10000) / 100)
            : String(found.amount_owed);
      }
    });
    setIncludedUsers(inc);
    setSplitInputs(inp);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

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
    const member_ids = Object.entries(selectedGroupMembers)
      .filter(([, isSelected]) => isSelected)
      .map(([uid]) => uid);
    try {
      await axios.post(`${API}/groups/`, { group_name: newGroupName, member_ids });
      showToast(`Group "${newGroupName}" created with ${member_ids.length} members!`);
      setNewGroupName("");
      refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Failed to create group", "error");
    }
  };

  const handleAddMemberToGroup = async () => {
    if (!memberToAdd || !selectedGroup) return;
    try {
      await axios.post(`${API}/groups/${selectedGroup}/members/`, { user_id: memberToAdd });
      showToast(`Added ${userMap[memberToAdd]} to group!`);
      setMemberToAdd("");
      refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Failed to add member", "error");
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (!isMathValid) return;
    setLoading(true);

    const split_details = {};
    checkedParticipants.forEach((p) => {
      split_details[p.user_id] = splitType === "equal" ? 0 : parseFloat(splitInputs[p.user_id] || 0);
    });

    try {
      if (editingExpenseId) {
        await axios.put(`${API}/expenses/${editingExpenseId}/`, {
          actor_id: currentUserId,
          description,
          amount: numericAmount,
          category,
          splittype: splitType,
          split_details,
        });
        showToast(`Updated "${description}"!`);
      } else {
        await axios.post(`${API}/expenses/`, {
          description,
          amount: numericAmount,
          paid_by: paidBy,
          category,
          splittype: splitType,
          group_id: selectedGroup || null,
          split_details,
        });
        showToast(`Added "${description}" (₹${formatINR(numericAmount)})`);
      }
      resetExpenseForm();
      await refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Failed to save expense", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteExpense = async (expenseId, desc) => {
    try {
      await axios.delete(`${API}/expenses/${expenseId}/?actor_id=${currentUserId}`);
      showToast(`Deleted "${desc}" & reversed balances`, "info");
      if (editingExpenseId === expenseId) resetExpenseForm();
      refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Only the payer can delete this expense", "error");
    }
  };

  const openSettleModal = (debt) => {
    setSettleModalDebt(debt);
    setSettleAmount(String(debt.amount));
  };

  const handleConfirmSettle = async (e) => {
    e.preventDefault();
    if (!settleModalDebt) return;
    try {
      await axios.post(`${API}/settle/`, {
        paid_by: settleModalDebt.from,
        paid_to: settleModalDebt.to,
        amount: parseFloat(settleAmount),
        group_id: selectedGroup || null,
      });
      confetti({ particleCount: 55, spread: 60, origin: { y: 0.7 } });
      showToast(
        `${userMap[settleModalDebt.from]} paid ₹${formatINR(settleAmount)} to ${userMap[settleModalDebt.to]}!`
      );
      setSettleModalDebt(null);
      refreshData();
    } catch (err) {
      showToast(err.response?.data?.error || "Settlement failed", "error");
    }
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 text-slate-800 pb-10">
      {/* Floating Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -30, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-4 left-3 right-3 sm:left-auto sm:right-5 z-50 px-4 py-3 rounded-xl shadow-2xl text-white text-sm font-medium flex items-center gap-2 ${
              toast.type === "error"
                ? "bg-rose-600"
                : toast.type === "info"
                ? "bg-slate-700"
                : "bg-emerald-600"
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="truncate">{toast.msg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive Partial Settlement Modal */}
      <AnimatePresence>
        {settleModalDebt && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          >
            <motion.form
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              onSubmit={handleConfirmSettle}
              className="bg-white rounded-t-2xl sm:rounded-2xl p-5 sm:p-6 max-w-md w-full shadow-2xl space-y-4"
            >
              <div className="flex justify-between items-center border-b pb-3">
                <h3 className="font-bold text-lg flex items-center gap-2">
                  <Banknote className="w-5 h-5 text-emerald-600" /> Record Settlement
                </h3>
                <button
                  type="button"
                  onClick={() => setSettleModalDebt(null)}
                  className="text-slate-400 hover:text-slate-700 p-1"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center justify-center gap-2.5 bg-slate-50 p-3 rounded-xl flex-wrap">
                <Avatar name={userMap[settleModalDebt.from]} size="sm" />
                <span className="font-bold capitalize text-sm sm:text-base">{userMap[settleModalDebt.from]}</span>
                <ArrowRight className="w-4 h-4 text-emerald-600" />
                <Avatar name={userMap[settleModalDebt.to]} size="sm" />
                <span className="font-bold capitalize text-sm sm:text-base">{userMap[settleModalDebt.to]}</span>
              </div>

              <div>
                <div className="flex justify-between text-xs text-slate-500 mb-1">
                  <span>Payment Amount (₹)</span>
                  <span>Max owed: ₹{formatINR(settleModalDebt.amount)}</span>
                </div>
                <input
                  type="number"
                  step="0.01"
                  max={settleModalDebt.amount}
                  min="0.01"
                  className="border border-slate-300 p-3 w-full rounded-xl text-base sm:text-lg font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 outline-none"
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  required
                />
              </div>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSettleModalDebt(null)}
                  className="w-full sm:w-auto px-4 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-2.5 rounded-xl text-sm font-bold shadow">
                  Confirm Payment
                </button>
              </div>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Responsive Top Glass Header */}
      <header className="sticky top-0 z-30 backdrop-blur-md bg-slate-900/75 border-b border-white/10">
        <div className="max-w-6xl mx-auto px-3 sm:px-6 py-3 flex flex-col md:flex-row md:justify-between md:items-center gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 bg-gradient-to-tr from-emerald-400 to-teal-500 rounded-xl shadow-lg shadow-emerald-500/30">
                <Wallet className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-base sm:text-lg font-bold text-white tracking-tight">Splitwise Engine</h1>
                <p className="text-[11px] text-emerald-300/80 hidden sm:block">
                  Double-Entry Ledger & Debt Simplifier
                </p>
              </div>
            </div>

            {/* Mobile-only People & Groups quick toggle */}
            <button
              onClick={() => setShowManageDrawer(!showManageDrawer)}
              className="md:hidden bg-white/10 hover:bg-white/20 text-white text-xs font-medium px-3 py-2 rounded-xl border border-white/15 flex items-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              Manage
              {showManageDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Responsive Controls Bar */}
          <div className="grid grid-cols-2 md:flex items-center gap-2 w-full md:w-auto">
            {/* Active "Viewing As" User Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-900/90 border border-white/20 rounded-xl px-2.5 py-2 text-xs text-white">
              <UserCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="text-slate-400 hidden sm:inline">As:</span>
              <select
                className="bg-transparent font-bold capitalize focus:outline-none text-white w-full truncate text-base sm:text-xs"
                value={currentUserId}
                onChange={(e) => {
                  setCurrentUserId(e.target.value);
                  setPaidBy(e.target.value);
                }}
              >
                {users.map((u) => (
                  <option key={u.user_id} value={u.user_id} className="bg-slate-900 capitalize">
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Desktop People & Groups toggle */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => setShowManageDrawer(!showManageDrawer)}
              className="hidden md:flex bg-white/10 hover:bg-white/20 text-white text-xs font-medium px-3.5 py-2 rounded-xl border border-white/15 items-center gap-1.5 transition"
            >
              <Users className="w-3.5 h-3.5 text-emerald-400" />
              People & Groups
              {showManageDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </motion.button>

            {/* Group Selector */}
            <select
              className="bg-slate-900/90 text-white border border-white/20 rounded-xl px-2.5 sm:px-3.5 py-2 text-base sm:text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-400 w-full md:w-auto truncate"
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

      <main className="max-w-6xl mx-auto px-3 sm:px-6 mt-4 sm:mt-5 space-y-4 sm:space-y-5">
        {/* Render Cold-Start Loading Banner */}
        {isInitialLoading && (
          <div className="bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 px-3.5 py-3 rounded-xl flex items-center gap-3 text-xs sm:text-sm">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-400 shrink-0" />
            <span>Waking up backend server & loading your Neon ledger (~30s on first visit)...</span>
          </div>
        )}

        {/* Collapsible Responsive Drawer for Users & Selective Group Creation */}
        <AnimatePresence>
          {showManageDrawer && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white/95 backdrop-blur p-4 rounded-2xl shadow-xl">
                <form onSubmit={handleCreateUser} className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <UserPlus className="w-3.5 h-3.5 text-emerald-600" /> Add New Person
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className="border border-slate-200 p-2.5 rounded-xl w-full sm:w-1/3 text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="Name"
                      value={newUserName}
                      onChange={(e) => setNewUserName(e.target.value)}
                      required
                    />
                    <input
                      type="email"
                      className="border border-slate-200 p-2.5 rounded-xl w-full sm:w-1/2 text-base sm:text-sm outline-none focus:ring-2 focus:ring-emerald-500"
                      placeholder="Email"
                      value={newUserEmail}
                      onChange={(e) => setNewUserEmail(e.target.value)}
                      required
                    />
                    <button className="w-full sm:w-auto bg-slate-900 hover:bg-slate-800 text-white px-4 py-2.5 rounded-xl text-sm font-medium">
                      Add
                    </button>
                  </div>
                </form>

                <form onSubmit={handleCreateGroup} className="space-y-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <FolderPlus className="w-3.5 h-3.5 text-indigo-600" /> Create Group (Select Members)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      className="border border-slate-200 p-2.5 rounded-xl flex-1 text-base sm:text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                      placeholder="e.g., Goa Trip, Office Lunch..."
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      required
                    />
                    <button className="w-full sm:w-auto bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-sm font-medium">
                      Create
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {users.map((u) => (
                      <label
                        key={u.user_id}
                        className="flex items-center gap-1.5 text-xs bg-slate-100 px-2.5 py-1.5 rounded-lg cursor-pointer capitalize"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(selectedGroupMembers[u.user_id])}
                          onChange={(e) =>
                            setSelectedGroupMembers({ ...selectedGroupMembers, [u.user_id]: e.target.checked })
                          }
                        />
                        {u.name}
                      </label>
                    ))}
                  </div>
                </form>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Responsive Group Member Bar */}
        {selectedGroup && (
          <div className="bg-white/10 backdrop-blur border border-white/15 px-3.5 py-2.5 rounded-xl flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2.5 text-xs text-white">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-slate-300 font-semibold">Members:</span>
              {activeParticipants.map((p) => (
                <span key={p.user_id} className="bg-white/15 px-2.5 py-0.5 rounded-full capitalize font-medium">
                  {p.name}
                </span>
              ))}
            </div>
            {nonGroupUsers.length > 0 && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <select
                  className="bg-slate-900 border border-white/20 rounded-lg px-2.5 py-1.5 text-white capitalize flex-1 sm:flex-initial text-base sm:text-xs"
                  value={memberToAdd}
                  onChange={(e) => setMemberToAdd(e.target.value)}
                >
                  <option value="">+ Add person...</option>
                  {nonGroupUsers.map((u) => (
                    <option key={u.user_id} value={u.user_id} className="capitalize">
                      {u.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAddMemberToGroup}
                  className="bg-emerald-600 hover:bg-emerald-500 px-3.5 py-1.5 rounded-lg font-bold shrink-0"
                >
                  Add
                </button>
              </div>
            )}
          </div>
        )}

        {/* Personalized Summary KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
          <div className="bg-white/10 backdrop-blur-md border border-white/10 p-3.5 sm:p-4 rounded-2xl text-white">
            <p className="text-[11px] sm:text-xs uppercase tracking-wider text-slate-300 capitalize">
              {userMap[currentUserId] ? `${userMap[currentUserId]}'s Net Balance` : "Your Net Balance"}
            </p>
            <p className={`text-xl sm:text-2xl font-extrabold mt-0.5 ${myNet >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
              {myNet >= 0 ? `+₹${formatINR(myNet)}` : `-₹${formatINR(Math.abs(myNet))}`}
            </p>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">
              {myNet > 0 ? "You are owed overall" : myNet < 0 ? "You owe overall" : "All settled up"}
            </p>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/10 p-3.5 sm:p-4 rounded-2xl text-white">
            <p className="text-[11px] sm:text-xs uppercase tracking-wider text-slate-300">Total Group Spend</p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 text-amber-400">₹{formatINR(totalSpent)}</p>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5">{expenses.length} active bills</p>
          </div>

          <div className="bg-white/10 backdrop-blur-md border border-white/10 p-3.5 sm:p-4 rounded-2xl text-white">
            <p className="text-[11px] sm:text-xs uppercase tracking-wider text-slate-300">Active Participants</p>
            <p className="text-xl sm:text-2xl font-extrabold mt-0.5 text-sky-400">{activeParticipants.length}</p>
            <p className="text-[11px] sm:text-xs text-slate-400 mt-0.5 truncate capitalize">
              {activeParticipants.map((u) => u.name).join(", ") || "No users yet"}
            </p>
          </div>
        </div>

        {/* Main Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Responsive Add / Edit Expense Card */}
          <form
            onSubmit={handleSaveExpense}
            className="lg:col-span-5 bg-white p-4 rounded-2xl shadow-xl space-y-3 h-fit"
          >
            <div className="flex justify-between items-center border-b border-slate-100 pb-2">
              <div className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-emerald-600" />
                <h2 className="font-bold text-base text-slate-800">
                  {editingExpenseId ? "Edit Expense" : "Record New Expense"}
                </h2>
              </div>
              {editingExpenseId && (
                <button type="button" onClick={resetExpenseForm} className="text-xs text-rose-600 hover:underline">
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
              <div className="sm:col-span-3">
                <label className="text-[11px] font-semibold text-slate-500">Description</label>
                <input
                  className="mt-0.5 border border-slate-200 p-2.5 sm:p-2 w-full rounded-xl text-base sm:text-sm focus:ring-2 focus:ring-emerald-500 outline-none"
                  placeholder="e.g., Beach Dinner"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-[11px] font-semibold text-slate-500">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  className="mt-0.5 border border-slate-200 p-2.5 sm:p-2 w-full rounded-xl text-base sm:text-sm font-bold text-emerald-700 focus:ring-2 focus:ring-emerald-500 outline-none"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Paid By</label>
                <select
                  disabled={Boolean(editingExpenseId)}
                  className="mt-0.5 border border-slate-200 p-2.5 sm:p-2 w-full rounded-xl bg-slate-50 text-base sm:text-xs capitalize"
                  value={paidBy}
                  onChange={(e) => setPaidBy(e.target.value)}
                >
                  {activeParticipants.map((u) => (
                    <option key={u.user_id} value={u.user_id} className="capitalize">
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-500">Category</label>
                <select
                  className="mt-0.5 border border-slate-200 p-2.5 sm:p-2 w-full rounded-xl bg-slate-50 text-base sm:text-xs"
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

            {/* Split Strategy Switcher */}
            <div>
              <label className="text-[11px] font-semibold text-slate-500 block mb-1">Split Method</label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-xl">
                {[
                  { id: "equal", label: "Equal" },
                  { id: "exact", label: "Exact (₹)" },
                  { id: "percent", label: "Percent (%)" },
                ].map((tab) => (
                  <button
                    type="button"
                    key={tab.id}
                    onClick={() => setSplitType(tab.id)}
                    className={`py-2 sm:py-1.5 text-xs font-bold rounded-lg transition ${
                      splitType === tab.id ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Selective Participant Checkboxes & Custom Inputs */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <span className="text-[11px] font-semibold text-slate-500">
                  Split Between ({checkedParticipants.length} selected)
                </span>
                {splitType === "equal" && checkedParticipants.length > 0 && numericAmount > 0 && (
                  <span className="text-[11px] font-bold text-emerald-600">
                    ₹{formatINR(numericAmount / checkedParticipants.length)} / person
                  </span>
                )}
              </div>

              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {activeParticipants.map((u) => {
                  const isChecked = Boolean(includedUsers[u.user_id]);
                  return (
                    <div
                      key={u.user_id}
                      className={`flex justify-between items-center text-xs px-2.5 py-2 sm:py-1.5 rounded-xl border transition ${
                        isChecked ? "bg-slate-50 border-slate-200" : "bg-white border-slate-100 opacity-55"
                      }`}
                    >
                      <label className="flex items-center gap-2 cursor-pointer flex-1 capitalize">
                        <input
                          type="checkbox"
                          className="w-4 h-4 accent-emerald-600"
                          checked={isChecked}
                          onChange={(e) => setIncludedUsers({ ...includedUsers, [u.user_id]: e.target.checked })}
                        />
                        <Avatar name={u.name} size="sm" />
                        <span className="font-medium text-sm sm:text-xs">{u.name}</span>
                      </label>

                      {splitType !== "equal" && isChecked && (
                        <input
                          type="number"
                          step="0.01"
                          className="border border-slate-300 p-1.5 sm:p-1 rounded-lg w-24 sm:w-20 text-right bg-white font-semibold text-base sm:text-xs"
                          placeholder={splitType === "percent" ? "0 %" : "₹ 0"}
                          value={splitInputs[u.user_id] || ""}
                          onChange={(e) => setSplitInputs({ ...splitInputs, [u.user_id]: e.target.value })}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Live Math Validation Pill for Exact / Percent */}
            {splitType !== "equal" && (
              <div
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg text-center ${
                  isMathValid ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
                }`}
              >
                {splitType === "exact"
                  ? isMathValid
                    ? `✓ Balanced (₹${formatINR(assignedTotal)} / ₹${formatINR(numericAmount)})`
                    : `Remaining to assign: ₹${formatINR(numericAmount - assignedTotal)}`
                  : isMathValid
                  ? "✓ Balanced (100% / 100%)"
                  : `Total assigned: ${assignedTotal.toFixed(1)}% / 100%`}
              </div>
            )}

            <button
              disabled={loading || !isMathValid}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-45 disabled:cursor-not-allowed text-white py-3 sm:py-2.5 rounded-xl w-full text-sm font-bold shadow-lg shadow-emerald-600/20 transition"
            >
              {loading ? "Saving..." : editingExpenseId ? "Update Expense" : "Split & Save Expense"}
            </button>
          </form>

          {/* Right Column: Simplified Debts & Activity Feed */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-5">
            {/* Simplified Debts Card */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-xl">
              <div className="flex justify-between items-center mb-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  Simplified Debts
                </h2>
                <span className="text-[11px] bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full font-semibold">
                  Min-Transaction Heap
                </span>
              </div>

              {simplifiedDebts.length === 0 ? (
                <div className="text-center py-6 bg-emerald-50/60 rounded-xl border border-emerald-100">
                  <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-1" />
                  <p className="font-semibold text-sm text-emerald-900">All balances settled!</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <AnimatePresence>
                    {simplifiedDebts.map((d) => (
                      <motion.div
                        key={`${d.from}-${d.to}`}
                        layout
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 30 }}
                        className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2.5 bg-gradient-to-r from-amber-50 to-orange-50/60 border border-amber-200/70 p-3 rounded-xl"
                      >
                        <div className="flex items-center gap-2 capitalize text-sm">
                          <Avatar name={userMap[d.from]} size="sm" />
                          <span className="font-bold text-slate-800">{userMap[d.from]}</span>
                          <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
                          <Avatar name={userMap[d.to]} size="sm" />
                          <span className="font-bold text-slate-800">{userMap[d.to]}</span>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3 border-t sm:border-t-0 pt-2 sm:pt-0 border-amber-200/50">
                          <span className="text-emerald-700 font-extrabold text-sm">₹{formatINR(d.amount)}</span>
                          <button
                            onClick={() => openSettleModal(d)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 sm:py-1.5 rounded-lg shadow-sm transition"
                          >
                            Settle Up
                          </button>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              )}
            </div>

            {/* Unified Activity Feed */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl shadow-xl">
              <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-indigo-600" />
                  Activity Ledger
                </h2>

                <div className="flex gap-1 bg-slate-100 p-1 rounded-xl text-xs">
                  <button
                    onClick={() => setActivityTab("expenses")}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      activityTab === "expenses" ? "bg-white text-slate-900 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    Expenses ({expenses.length})
                  </button>
                  <button
                    onClick={() => setActivityTab("settlements")}
                    className={`px-3 py-1 rounded-lg font-bold transition ${
                      activityTab === "settlements" ? "bg-white text-emerald-700 shadow-sm" : "text-slate-500"
                    }`}
                  >
                    Settlements ({settlements.length})
                  </button>
                </div>
              </div>

              {activityTab === "expenses" ? (
                expenses.length === 0 ? (
                  <p className="text-slate-400 text-sm text-center py-6">No expenses recorded yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {expenses.map((exp) => {
                      const cat = CATEGORY_META[exp.category] || CATEGORY_META.food;
                      const CatIcon = cat.icon;
                      const isExpanded = expandedExpense === exp.expense_id;
                      const canModify = String(exp.paid_by) === String(currentUserId);

                      return (
                        <div
                          key={exp.expense_id}
                          className="border border-slate-100 hover:border-slate-200 rounded-xl p-3 transition bg-slate-50/50"
                        >
                          <div
                            onClick={() => setExpandedExpense(isExpanded ? null : exp.expense_id)}
                            className="flex justify-between items-center gap-2 cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className={`p-2 rounded-xl shrink-0 ${cat.color}`}>
                                <CatIcon className="w-4 h-4" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <p className="font-bold text-sm text-slate-800 truncate">{exp.description}</p>
                                  <span className="text-[10px] font-bold uppercase bg-slate-200/80 text-slate-600 px-1.5 py-0.5 rounded">
                                    {exp.splittype}
                                  </span>
                                  {exp.version > 0 && (
                                    <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-1.5 py-0.5 rounded">
                                      v{exp.version + 1}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-slate-500 capitalize truncate">
                                  Paid by <strong className="text-slate-700">{exp.paid_by_name}</strong>
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                              <span className="font-extrabold text-sm text-slate-900">₹{formatINR(exp.amount)}</span>
                              {canModify && (
                                <div className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
                                  <button
                                    onClick={() => startEditExpense(exp)}
                                    className="text-slate-400 hover:text-indigo-600 p-1.5 transition"
                                    title="Edit Expense"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteExpense(exp.expense_id, exp.description)}
                                    className="text-slate-400 hover:text-rose-600 p-1.5 transition"
                                    title="Delete & Reverse Expense"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {isExpanded && exp.splits && (
                            <div className="mt-2.5 pt-2.5 border-t border-slate-200/70 grid grid-cols-1 sm:grid-cols-3 gap-2">
                              {exp.splits.map((s) => (
                                <div
                                  key={s.user_id}
                                  className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-slate-100 text-xs capitalize"
                                >
                                  <span className="font-medium text-slate-600">{s.user__name}</span>
                                  <span className="font-bold text-slate-800">₹{formatINR(s.amount_owed)}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )
              ) : settlements.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-6">No settlements recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {settlements.map((s) => (
                    <div
                      key={s.settlement_id}
                      className="flex justify-between items-center gap-2 bg-emerald-50/60 border border-emerald-100 px-3.5 py-2.5 rounded-xl text-xs"
                    >
                      <div className="flex items-center gap-2 capitalize min-w-0">
                        <Banknote className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span className="truncate">
                          <strong>{s.paid_by_name}</strong> paid <strong>{s.paid_to_name}</strong>
                        </span>
                      </div>
                      <span className="font-extrabold text-emerald-700 shrink-0">₹{formatINR(s.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
