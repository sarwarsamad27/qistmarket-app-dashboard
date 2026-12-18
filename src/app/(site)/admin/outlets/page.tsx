"use client";

import { useEffect, useMemo, useState } from "react";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import {
  Store,
  Plus,
  Search,
  Warehouse,
  PackageCheck,
  Wallet,
  Pencil,
  Users2,
  X,
  Trash2,
  Boxes,
  CalendarCheck,
  ChartNoAxesCombined,
  ReceiptText,
  RotateCcw,
  MapPin,
  type LucideIcon,
} from "lucide-react";
import Breadcrumb from "@/components/Breadcrumbs/Breadcrumb";
import PageHeader from "@/components/Accounts/PageHeader";
import EmptyState from "@/components/Accounts/EmptyState";
import { TableSkeleton } from "@/components/Accounts/Skeleton";
import StatCard, { PKR } from "@/components/Accounts/StatCard";
import { roleLabel } from "@/lib/roleLabels";
import { apiErrorMessage } from "@/lib/apiErrors";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL;
const authHeaders = () => ({
  Authorization: `Bearer ${Cookies.get("auth_token")}`,
  "Content-Type": "application/json",
});

interface Outlet {
  id: number;
  code: string;
  name: string;
  address: string | null;
  phone: string | null;
  status: string;
  type: string;
  allow_stock_delete?: boolean;
}

interface Performance {
  outlet_id: number;
  totalOrders: number;
  statusBreakdown: Record<string, number>;
  pendingCash: number;
}

interface AttendanceRow {
  outlet_id: number;
  outlet_name: string;
  totalStaff: number;
  present: number;
  absent: number;
  notMarked: number;
  unlinkedOfficers: number;
}
interface StaffMember {
  id: number;
  full_name: string;
  username: string;
  phone: string | null;
  status: string;
  is_online: boolean;
  role: string;
  has_employee_record: boolean;
}

interface OutletManagementSummary {
  outlet: Outlet & { created_at: string };
  staff: StaffMember[];
  performance: {
    totalOrders: number;
    delivered: number;
    deliveredRate: number;
    statusBreakdown: Record<string, number>;
  };
  expenses: {
    monthToDateTotal: number;
    monthToDateCount: number;
    recent: Array<{ id: number; voucher_number: string; total_amount: number; payment_method: string; date: string; status: string }>;
  };
  cashInHand: {
    pendingTotal: number;
    pendingCount: number;
    recentPending: Array<{ amount: number; submitted_amount: number; remaining: number; created_at: string; officer: { id: number; full_name: string; username: string }; order: { id: number; order_ref: string } }>;
  };
  inventory: {
    totalRows: number;
    inStockItems: number;
    inStockPurchaseValue: number;
    breakdown: Array<{ status: string; items: number; quantity: number }>;
    recent: Array<{ id: number; product_name: string; category: string | null; imei_serial: string | null; status: string; quantity: number; purchase_price: number; is_used: boolean }>;
  };
  recovery: {
    assignedOrders: number;
    statusBreakdown: Record<string, number>;
    collectedTotal: number;
    collectedVisitCount: number;
    recentVisits: Array<{ id: number; visit_time: string; payment_collected: boolean; amount_collected: number | null; customer_feedback: string | null; visit_notes: string | null; officer: { full_name: string; username: string }; order: { id: number; order_ref: string; customer_name: string; status: string } }>;
  };
  attendance: {
    date: string;
    totalStaff: number;
    present: number;
    absent: number;
    notMarked: number;
    unlinkedStaff: number;
  };
}

export default function AdminOutletsPage() {
  const [outlets, setOutlets] = useState<Outlet[]>([]);
  const [performance, setPerformance] = useState<Record<number, Performance>>(
    {},
  );
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Outlet | null>(null);
  const [form, setForm] = useState({
    code: "",
    name: "",
    address: "",
    phone: "",
    status: "active",
    allow_stock_delete: true,
  });
  const [saving, setSaving] = useState(false);
  const [attendance, setAttendance] = useState<Record<number, AttendanceRow>>(
    {},
  );
  const [staffPanel, setStaffPanel] = useState<Outlet | null>(null);
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [staffLoading, setStaffLoading] = useState(false);
  const [detailOutlet, setDetailOutlet] = useState<Outlet | null>(null);
  const [outletSummary, setOutletSummary] = useState<OutletManagementSummary | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = () => {
    setLoading(true);
    Promise.all([
      fetch(`${BACKEND_URL}/api/outlets`, { headers: authHeaders() }).then(
        (r) => r.json(),
      ),
      fetch(`${BACKEND_URL}/api/admin-panel/outlets/performance`, {
        headers: authHeaders(),
      }).then((r) => r.json()),
      fetch(`${BACKEND_URL}/api/admin-panel/attendance`, {
        headers: authHeaders(),
      }).then((r) => r.json()),
    ])
      .then(([outletsJson, perfJson, attendanceJson]) => {
        if (outletsJson.success) setOutlets(outletsJson.outlets || []);
        if (perfJson.success) {
          const map: Record<number, Performance> = {};
          for (const p of perfJson.data || []) map[p.outlet_id] = p;
          setPerformance(map);
        }
        if (attendanceJson.success) {
          const map: Record<number, AttendanceRow> = {};
          for (const a of attendanceJson.data || []) map[a.outlet_id] = a;
          setAttendance(map);
        }
      })
      .catch((err) => console.error("Failed to load outlets:", err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const openStaffPanel = (outlet: Outlet) => {
    setStaffPanel(outlet);
    setStaffLoading(true);
    fetch(
      `${BACKEND_URL}/api/admin-panel/outlets/staff?outlet_id=${outlet.id}`,
      { headers: authHeaders() },
    )
      .then((r) => r.json())
      .then((json) => {
        if (json.success) setStaff(json.data || []);
      })
      .catch((err) => console.error("Failed to load outlet staff:", err))
      .finally(() => setStaffLoading(false));
  };

  const openOutletDetails = async (outlet: Outlet) => {
    setDetailOutlet(outlet);
    setOutletSummary(null);
    setDetailLoading(true);
    try {
      const response = await fetch(
        `${BACKEND_URL}/api/admin-panel/outlets/${outlet.id}/management-summary`,
        { headers: authHeaders() },
      );
      const json = await response.json();
      if (!response.ok || !json.success) {
        throw new Error(json.message || "Could not load outlet details.");
      }
      setOutletSummary(json.data);
    } catch (error) {
      console.error("Failed to load outlet management details:", error);
      toast.error(error instanceof Error ? error.message : "Could not load outlet details.");
    } finally {
      setDetailLoading(false);
    }
  };

  const formatOutletDate = (value: string) =>
    new Date(value).toLocaleDateString("en-PK", { dateStyle: "medium", timeZone: "Asia/Karachi" });

  const totals = useMemo(() => {
    const list = Object.values(performance);
    return {
      outlets: outlets.filter((o) => o.type !== "warehouse").length,
      warehouses: outlets.filter((o) => o.type === "warehouse").length,
      totalOrders: list.reduce((sum, p) => sum + p.totalOrders, 0),
      pendingCash: list.reduce((sum, p) => sum + p.pendingCash, 0),
    };
  }, [outlets, performance]);

  const filtered = outlets.filter((o) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      o.name.toLowerCase().includes(q) ||
      o.code.toLowerCase().includes(q) ||
      (o.address || "").toLowerCase().includes(q)
    );
  });

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: "",
      name: "",
      address: "",
      phone: "",
      status: "active",
      allow_stock_delete: true,
    });
    setShowForm(true);
  };

  const openEdit = (o: Outlet) => {
    setEditing(o);
    setForm({
      code: o.code,
      name: o.name,
      address: o.address || "",
      phone: o.phone || "",
      status: o.status,
      allow_stock_delete: o.allow_stock_delete !== false,
    });
    setShowForm(true);
  };

  const toggleStockDeletePermission = async (o: Outlet) => {
    const newValue = o.allow_stock_delete === false ? true : false;
    try {
      const res = await fetch(`${BACKEND_URL}/api/outlets/${o.id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({ allow_stock_delete: newValue }),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.message || "Failed to update permission.");
      toast.success(
        `Stock delete permission ${newValue ? "allowed" : "disabled"} for ${o.name}`,
      );
      setOutlets((prev) =>
        prev.map((item) =>
          item.id === o.id ? { ...item, allow_stock_delete: newValue } : item,
        ),
      );
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (o: Outlet) => {
    if (
      !confirm(
        `Move "${o.name}" to the Recycle Bin? It will disappear from outlet lists everywhere until restored.`,
      )
    )
      return;
    try {
      const res = await fetch(`${BACKEND_URL}/api/outlets/${o.id}`, {
        method: "DELETE",
        headers: authHeaders(),
      });
      const data = await res.json();
      if (!res.ok || !data.success)
        throw new Error(data.message || "Delete failed.");
      toast.success(data.message || "Outlet moved to Recycle Bin.");
      load();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.code.trim() || !form.name.trim()) {
      toast.error("Code and name are required.");
      return;
    }
    setSaving(true);
    try {
      const url = editing
        ? `${BACKEND_URL}/api/outlets/${editing.id}`
        : `${BACKEND_URL}/api/outlets`;
      const res = await fetch(url, {
        method: editing ? "PATCH" : "POST",
        headers: authHeaders(),
        body: JSON.stringify(form),
      });
      if (!res.ok) throw new Error(await apiErrorMessage(res, "Save failed."));
      toast.success(editing ? "Outlet updated." : "Outlet created.");
      setShowForm(false);
      load();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Breadcrumb pageName="Outlets Management" />
      <PageHeader
        icon={Store}
        title="Outlets Management"
        subtitle="Every outlet and Head Office, with live performance at a glance."
        actions={
          <button
            onClick={openCreate}
            className="flex items-center gap-1.5 rounded-xl bg-[#ff3d3d] px-4 py-2.5 text-sm font-semibold text-white hover:bg-opacity-90"
          >
            <Plus className="size-4" /> Add Outlet
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard
          icon={Store}
          label="Outlets"
          value={totals.outlets}
          accent="text-blue-600"
          bg="bg-blue-50 dark:bg-blue-500/10"
          bar="bg-blue-500"
        />
        <StatCard
          icon={Warehouse}
          label="Head Office"
          value={totals.warehouses}
          accent="text-purple-600"
          bg="bg-purple-50 dark:bg-purple-500/10"
          bar="bg-purple-500"
        />
        <StatCard
          icon={PackageCheck}
          label="Total Orders"
          value={totals.totalOrders.toLocaleString()}
          accent="text-emerald-600"
          bg="bg-emerald-50 dark:bg-emerald-500/10"
          bar="bg-emerald-500"
        />
        <StatCard
          icon={Wallet}
          label="Pending Cash"
          value={PKR(totals.pendingCash)}
          accent="text-orange-600"
          bg="bg-orange-50 dark:bg-orange-500/10"
          bar="bg-orange-500"
        />
      </div>

      {showForm && (
        <div className="dark:bg-boxdark mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm dark:border-white/10">
          <h2 className="mb-4 text-sm font-bold text-dark dark:text-white">
            {editing ? `Edit ${editing.name}` : "Add New Outlet"}
          </h2>
          <form
            onSubmit={handleSave}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Field
              label="Code *"
              value={form.code}
              onChange={(v) => setForm({ ...form, code: v })}
            />
            <Field
              label="Name *"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
            />
            <Field
              label="Address"
              value={form.address}
              onChange={(v) => setForm({ ...form, address: v })}
            />
            <Field
              label="Phone"
              value={form.phone}
              onChange={(v) => setForm({ ...form, phone: v })}
            />
            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-500">
                Status
              </label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm outline-none transition focus:border-[#ff3d3d] dark:border-dark-3 dark:bg-gray-dark dark:text-white"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-gray-500">
                Stock Delete Option
              </label>
              <select
                value={form.allow_stock_delete ? "allowed" : "disabled"}
                onChange={(e) =>
                  setForm({
                    ...form,
                    allow_stock_delete: e.target.value === "allowed",
                  })
                }
                className="w-full rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm font-medium outline-none transition focus:border-[#ff3d3d] dark:border-dark-3 dark:bg-gray-dark dark:text-white"
              >
                <option value="allowed">Allowed (Show Delete Icon)</option>
                <option value="disabled">Disabled (Hide Delete Icon)</option>
              </select>
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#ff3d3d] px-5 py-2.5 text-sm font-semibold text-white hover:bg-opacity-90 disabled:opacity-50"
              >
                {saving
                  ? "Saving..."
                  : editing
                    ? "Update Outlet"
                    : "Create Outlet"}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl bg-slate-100 px-5 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="relative mb-4 max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-gray-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search outlet name, code, address..."
          className="w-full rounded-xl border border-stroke bg-white py-2.5 pl-9 pr-4 text-sm outline-none transition focus:border-[#ff3d3d] dark:border-dark-3 dark:bg-gray-dark dark:text-white"
        />
      </div>

      {loading ? (
        <TableSkeleton />
      ) : filtered.length === 0 ? (
        <div className="dark:bg-boxdark rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-white/10">
          <EmptyState
            icon={Store}
            title={search ? "No matching outlets" : "No outlets found"}
          />
        </div>
      ) : (
        <div className="dark:bg-boxdark overflow-x-auto rounded-2xl border border-slate-100 bg-white shadow-sm dark:border-white/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50 text-[11px] uppercase tracking-wide text-gray-500 dark:bg-dark-2 dark:text-gray-400">
              <tr>
                <th className="px-4 py-3 font-bold">S.No</th><th className="px-4 py-3 font-bold">Outlet</th>
                <th className="px-4 py-3 font-bold">Type</th>
                <th className="px-4 py-3 font-bold">Status</th>
                <th className="px-4 py-3 text-center font-bold">Stock Delete</th>
                <th className="px-4 py-3 text-right font-bold">Total Orders</th>
                <th className="px-4 py-3 text-right font-bold">Delivered</th>
                <th className="px-4 py-3 text-right font-bold">Pending Cash</th>
                <th className="px-4 py-3 font-bold">Attendance Today</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o, idx) => {
                const p = performance[o.id];
                const a = attendance[o.id];
                const delivered = p?.statusBreakdown?.delivered || 0;
                return (
                  <tr
                    key={o.id}
                    className="border-t border-slate-50 transition hover:bg-slate-50/70 dark:border-white/5 dark:hover:bg-white/5"
                  ><td className="px-4 py-3.5 text-gray-500 tabular-nums">{idx + 1}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-dark dark:text-white">
                        {o.name}
                      </p>
                      <p className="text-xs text-gray-400">
                        {o.code} {o.address ? `· ${o.address}` : ""}{" "}
                        {o.phone ? `· ${o.phone}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 capitalize text-gray-600 dark:text-gray-300">
                      {o.type === "warehouse" ? "Head Office" : o.type}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${o.status === "active" ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-gray-100 text-gray-500 dark:bg-white/10"}`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <button
                        onClick={() => toggleStockDeletePermission(o)}
                        title="Click to toggle Stock Delete Permission for this outlet"
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold transition hover:scale-105 ${
                          o.allow_stock_delete !== false
                            ? "border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-400"
                            : "border border-red-200 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-500/10 dark:text-red-400"
                        }`}
                      >
                        {o.allow_stock_delete !== false ? "Allowed" : "Disabled"}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right tabular-nums text-gray-600 dark:text-gray-300">
                      {(p?.totalOrders || 0).toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold tabular-nums text-emerald-600">
                      {delivered.toLocaleString()}
                    </td>
                    <td className="px-4 py-3.5 text-right font-bold tabular-nums text-orange-600">
                      {PKR(p?.pendingCash || 0)}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-gray-500">
                      {a ? (
                        <span>
                          <span className="font-semibold text-emerald-600">
                            {a.present}
                          </span>
                          /{a.totalStaff} present
                        </span>
                      ) : (
                        "—"
                      )}
                      {a && a.unlinkedOfficers > 0 && (
                        <p className="mt-0.5 text-[10px] font-bold text-amber-600">
                          +{a.unlinkedOfficers} officer(s) not in HR
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex justify-end gap-3">
                        <button
                          onClick={() => void openOutletDetails(o)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
                        >
                          <ChartNoAxesCombined className="size-3.5" /> Details
                        </button>
                        <button
                          onClick={() => openStaffPanel(o)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-gray-500 hover:underline dark:text-gray-300"
                        >
                          <Users2 className="size-3.5" /> Staff
                        </button>
                        <button
                          onClick={() => openEdit(o)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-[#ff3d3d] hover:underline"
                        >
                          <Pencil className="size-3.5" /> Edit
                        </button>
                        <button
                          onClick={() => handleDelete(o)}
                          className="inline-flex items-center gap-1 text-xs font-bold text-gray-400 hover:text-red-600 hover:underline"
                        >
                          <Trash2 className="size-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {detailOutlet && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5" role="dialog" aria-modal="true" aria-label={`${detailOutlet.name} outlet management details`}>
          <div className="dark:bg-boxdark max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-2xl bg-white p-4 shadow-xl sm:p-6">
            <div className="sticky top-0 z-10 -mx-4 -mt-4 mb-5 flex items-start justify-between gap-4 border-b border-slate-100 bg-white p-4 dark:border-white/10 dark:bg-boxdark sm:-mx-6 sm:-mt-6 sm:p-6">
              <div>
                <h2 className="text-lg font-bold text-dark dark:text-white">{detailOutlet.name} — Outlet Management</h2>
                <p className="text-xs text-gray-500">Profile, staff, expenses, recovery, cash, inventory, performance and attendance.</p>
              </div>
              <button onClick={() => setDetailOutlet(null)} aria-label="Close outlet details" className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 dark:hover:bg-white/10">
                <X className="size-5" />
              </button>
            </div>

            {detailLoading ? (
              <TableSkeleton />
            ) : outletSummary ? (
              <div className="space-y-5">
                <section className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <h3 className="mb-3 flex items-center gap-2 font-bold text-dark dark:text-white"><Store className="size-4 text-primary" /> Outlet profile</h3>
                  <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
                    <ProfileValue label="Outlet name" value={outletSummary.outlet.name} />
                    <ProfileValue label="Outlet code" value={outletSummary.outlet.code} />
                    <ProfileValue label="Type / status" value={`${outletSummary.outlet.type} · ${outletSummary.outlet.status}`} />
                    <ProfileValue label="Created" value={formatOutletDate(outletSummary.outlet.created_at)} />
                    <ProfileValue label="Phone" value={outletSummary.outlet.phone || "Not provided"} />
                    <ProfileValue label="Address" value={outletSummary.outlet.address || "Not provided"} />
                    <ProfileValue label="Stock delete" value={outletSummary.outlet.allow_stock_delete ? "Allowed" : "Disabled"} />
                  </div>
                </section>

                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <SummaryCard icon={Users2} title="Outlet staff" value={outletSummary.staff.length.toLocaleString()} detail={`${outletSummary.staff.filter((person) => person.status === "active").length} active accounts`} />
                  <SummaryCard icon={ReceiptText} title="Expenses this month" value={PKR(outletSummary.expenses.monthToDateTotal)} detail={`${outletSummary.expenses.monthToDateCount} vouchers`} />
                  <SummaryCard icon={Wallet} title="Cash in hand" value={PKR(outletSummary.cashInHand.pendingTotal)} detail={`${outletSummary.cashInHand.pendingCount} pending collections`} />
                  <SummaryCard icon={PackageCheck} title="Orders / delivered" value={`${outletSummary.performance.totalOrders.toLocaleString()} / ${outletSummary.performance.delivered.toLocaleString()}`} detail={`${outletSummary.performance.deliveredRate}% delivered`} />
                  <SummaryCard icon={RotateCcw} title="Recovery assigned" value={outletSummary.recovery.assignedOrders.toLocaleString()} detail={`${PKR(outletSummary.recovery.collectedTotal)} recorded across ${outletSummary.recovery.collectedVisitCount} collected visits`} />
                  <SummaryCard icon={Boxes} title="Inventory in stock" value={outletSummary.inventory.inStockItems.toLocaleString()} detail={`Purchase value ${PKR(outletSummary.inventory.inStockPurchaseValue)}`} />
                  <SummaryCard icon={CalendarCheck} title="Attendance today" value={`${outletSummary.attendance.present}/${outletSummary.attendance.totalStaff}`} detail={`${outletSummary.attendance.absent} absent · ${outletSummary.attendance.notMarked} not marked`} />
                  <SummaryCard icon={MapPin} title="Staff needing HR link" value={outletSummary.attendance.unlinkedStaff.toLocaleString()} detail={`Attendance date: ${outletSummary.attendance.date}`} />
                </section>

                <section className="grid gap-4 xl:grid-cols-2">
                  <DetailTable
                    title="Outlet staff management"
                    empty="No staff assigned to this outlet."
                    headers={["Name / username", "Role", "Account", "Attendance link"]}
                    rows={outletSummary.staff.map((member) => [
                      `${member.full_name} (@${member.username})`,
                      roleLabel(member.role),
                      `${member.status} · ${member.is_online ? "Online" : "Offline"}`,
                      member.has_employee_record ? "Linked" : "Not linked",
                    ])}
                  />
                  <DetailTable
                    title="Outlet expenses — recent vouchers"
                    empty="No expense vouchers recorded."
                    headers={["Voucher", "Date", "Method / status", "Amount"]}
                    rows={outletSummary.expenses.recent.map((voucher) => [
                      voucher.voucher_number,
                      formatOutletDate(voucher.date),
                      `${voucher.payment_method} · ${voucher.status}`,
                      PKR(voucher.total_amount),
                    ])}
                  />
                  <DetailTable
                    title="Cash in hand — pending collections"
                    empty="No pending cash collections."
                    headers={["Order", "Officer", "Submitted", "Remaining"]}
                    rows={outletSummary.cashInHand.recentPending.map((cash) => [
                      cash.order.order_ref,
                      cash.officer.full_name,
                      PKR(cash.submitted_amount || 0),
                      PKR(cash.remaining),
                    ])}
                  />
                  <DetailTable
                    title="Outlet inventory"
                    empty="No inventory records."
                    headers={["Product", "Category / IMEI", "Status", "Qty / unit cost"]}
                    rows={outletSummary.inventory.recent.map((item) => [
                      item.product_name,
                      [item.category, item.imei_serial].filter(Boolean).join(" · ") || "—",
                      `${item.status}${item.is_used ? " · Used" : ""}`,
                      `${item.quantity} · ${PKR(item.purchase_price)}`,
                    ])}
                  />
                  <DetailTable
                    title="Recovery tracking — recent visits"
                    empty="No recovery visits recorded."
                    headers={["Order / customer", "Officer", "Visit", "Collected"]}
                    rows={outletSummary.recovery.recentVisits.map((visit) => [
                      `${visit.order.order_ref} · ${visit.order.customer_name}`,
                      visit.officer.full_name,
                      formatOutletDate(visit.visit_time),
                      visit.payment_collected ? PKR(visit.amount_collected || 0) : "No collection",
                    ])}
                  />
                  <DetailTable
                    title="Outlet performance analytics"
                    empty="No order status data."
                    headers={["Order status", "Orders"]}
                    rows={Object.entries(outletSummary.performance.statusBreakdown).map(([status, count]) => [status.replace(/_/g, " "), count.toLocaleString()])}
                  />
                  <DetailTable
                    title={`Attendance monitoring — ${outletSummary.attendance.date}`}
                    empty="No employees linked to attendance."
                    headers={["Measure", "Count"]}
                    rows={[
                      ["Present", outletSummary.attendance.present],
                      ["Absent", outletSummary.attendance.absent],
                      ["Not marked", outletSummary.attendance.notMarked],
                      ["Not linked to HR", outletSummary.attendance.unlinkedStaff],
                    ]}
                  />
                  <DetailTable
                    title="Recovery account status"
                    empty="No recovery-assigned orders."
                    headers={["Order status", "Assigned accounts"]}
                    rows={Object.entries(outletSummary.recovery.statusBreakdown).map(([status, count]) => [status.replace(/_/g, " "), count.toLocaleString()])}
                  />
                </section>
              </div>
            ) : (
              <p className="py-8 text-center text-sm text-gray-500">Outlet details could not be loaded.</p>
            )}
          </div>
        </div>
      )}

      {staffPanel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="dark:bg-boxdark max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-dark dark:text-white">
                {staffPanel.name} — Staff
              </h2>
              <button
                onClick={() => setStaffPanel(null)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="size-4" />
              </button>
            </div>
            {staffLoading ? (
              <p className="py-6 text-center text-sm text-gray-400">
                Loading...
              </p>
            ) : staff.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-400">
                No staff assigned to this outlet.
              </p>
            ) : (
              <div className="space-y-2">
                {staff.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between rounded-xl border border-slate-100 p-3 text-sm dark:border-white/10"
                  >
                    <div>
                      <p className="font-semibold text-dark dark:text-white">
                        {s.full_name}
                      </p>
                      <p className="text-xs text-gray-400">
                        @{s.username} · {roleLabel(s.role)}
                        {s.phone ? ` · ${s.phone}` : ""}
                      </p>
                      {!s.has_employee_record && (
                        <p className="mt-0.5 text-[10px] font-bold text-amber-600">
                          ⚠ No HR employee record — missing from Attendance
                        </p>
                      )}
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${s.is_online ? "bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10" : "bg-gray-100 text-gray-500 dark:bg-white/10"}`}
                    >
                      {s.is_online ? "Online" : "Offline"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-gray-500">
        {label}
      </label>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-stroke bg-white px-4 py-2.5 text-sm outline-none transition focus:border-[#ff3d3d] dark:border-dark-3 dark:bg-gray-dark dark:text-white"
      />
    </div>
  );
}

function ProfileValue({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-0.5 break-words font-medium text-dark dark:text-white">{value}</p>
    </div>
  );
}

function SummaryCard({
  icon: Icon,
  title,
  value,
  detail,
}: {
  icon: LucideIcon;
  title: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-boxdark">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-gray-500">
        <Icon className="size-4 text-primary" /> {title}
      </div>
      <p className="text-lg font-bold text-dark dark:text-white">{value}</p>
      <p className="mt-1 text-[11px] text-gray-500">{detail}</p>
    </div>
  );
}

function DetailTable({
  title,
  empty,
  headers,
  rows,
}: {
  title: string;
  empty: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-100 dark:border-white/10">
      <h3 className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 text-sm font-bold text-dark dark:border-white/10 dark:bg-white/[0.03] dark:text-white">
        {title}
      </h3>
      {rows.length === 0 ? (
        <p className="px-4 py-5 text-center text-xs text-gray-500">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[380px] text-left text-xs">
            <thead>
              <tr className="text-[10px] uppercase tracking-wide text-gray-400">
                {headers.map((header) => <th key={header} className="px-3 py-2 font-semibold">{header}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={`${title}-${index}`} className="border-t border-slate-50 dark:border-white/5">
                  {row.map((value, cellIndex) => (
                    <td key={`${title}-${index}-${cellIndex}`} className="max-w-[200px] px-3 py-2.5 text-gray-700 dark:text-gray-300">
                      {value}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
