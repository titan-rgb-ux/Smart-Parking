import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getSlots, createSlot, updateSlot, deleteSlot } from "../lib/api.js";
import { Layout } from "../components/Layout.jsx";
import { format } from "date-fns";

export default function Manage() {
  const qc = useQueryClient();
  const [form, setForm] = useState({ slotNumber: "", sensorId: "", status: "free" });
  const [errors, setErrors] = useState({});
  const [confirmDelete, setConfirmDelete] = useState(null);

  const { data: slots, isLoading } = useQuery({ queryKey: ["slots"], queryFn: () => getSlots() });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["slots"] });
    qc.invalidateQueries({ queryKey: ["stats"] });
  };

  const createMut = useMutation({
    mutationFn: createSlot,
    onSuccess: () => { invalidate(); setForm({ slotNumber: "", sensorId: "", status: "free" }); },
  });
  const updateMut = useMutation({ mutationFn: ({ id, data }) => updateSlot(id, data), onSuccess: invalidate });
  const deleteMut = useMutation({
    mutationFn: deleteSlot,
    onSuccess: () => { invalidate(); setConfirmDelete(null); },
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.slotNumber.trim()) errs.slotNumber = "Slot number is required";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    createMut.mutate({ slotNumber: form.slotNumber, sensorId: form.sensorId || undefined, status: form.status });
  };

  return (
    <Layout>
      <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-6">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Manage Infrastructure</h1>
          <p className="text-muted-foreground text-sm uppercase tracking-wider">Configure parking slots and sensors</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add Slot Form */}
          <div className="bg-card/50 border border-border rounded-lg p-6 h-fit">
            <h2 className="text-xs font-bold uppercase tracking-wider mb-4">Add New Slot</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Slot Number</label>
                <input
                  value={form.slotNumber}
                  onChange={(e) => setForm({ ...form, slotNumber: e.target.value })}
                  placeholder="e.g. A-101"
                  className="w-full bg-card/50 border border-border rounded px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-500/50"
                />
                {errors.slotNumber && <p className="text-red-400 text-xs mt-1">{errors.slotNumber}</p>}
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Sensor ID (Optional)</label>
                <input
                  value={form.sensorId}
                  onChange={(e) => setForm({ ...form, sensorId: e.target.value })}
                  placeholder="e.g. IR-099"
                  className="w-full bg-card/50 border border-border rounded px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-blue-500/50"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-muted-foreground mb-1">Initial Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value })}
                  className="w-full bg-card/50 border border-border rounded px-3 py-2 text-sm text-foreground focus:outline-none focus:border-blue-500/50"
                >
                  <option value="free">Free</option>
                  <option value="occupied">Occupied</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={createMut.isPending}
                className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-bold uppercase tracking-wider py-2 rounded transition-colors"
              >
                {createMut.isPending ? "Adding..." : "+ Provision Slot"}
              </button>
            </form>
          </div>

          {/* Slots Table */}
          <div className="bg-card/50 border border-border rounded-lg lg:col-span-2 overflow-hidden">
            <div className="p-4 border-b border-border">
              <h2 className="text-xs font-bold uppercase tracking-wider">Active Slots Inventory</h2>
            </div>
            {isLoading ? (
              <div className="p-8 text-center text-muted-foreground text-sm">Loading inventory...</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted/30 border-b border-border">
                    <tr>
                      {["Slot", "Status", "Sensor", "Last Update", "Actions"].map((h) => (
                        <th key={h} className="px-4 py-3 text-left text-xs font-bold uppercase tracking-wider text-muted-foreground">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {!slots?.length ? (
                      <tr><td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">No slots configured.</td></tr>
                    ) : slots.map((slot) => (
                      <tr key={slot.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-3 font-mono font-bold">{slot.slotNumber}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-bold uppercase border ${
                            slot.status === "free"
                              ? "bg-green-500/10 text-green-400 border-green-500/20"
                              : "bg-red-500/10 text-red-400 border-red-500/20"
                          }`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${slot.status === "free" ? "bg-green-400" : "bg-red-400"}`}></span>
                            {slot.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{slot.sensorId || "—"}</td>
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          {slot.lastUpdated ? format(new Date(slot.lastUpdated), "MM/dd HH:mm:ss") : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateMut.mutate({ id: slot.id, data: { status: slot.status === "free" ? "occupied" : "free" } })}
                              disabled={updateMut.isPending}
                              className={`px-2 py-1 rounded border text-xs font-medium transition-colors ${
                                slot.status === "free"
                                  ? "border-red-500/30 text-red-400 hover:bg-red-500/10"
                                  : "border-green-500/30 text-green-400 hover:bg-green-500/10"
                              }`}
                            >
                              {slot.status === "free" ? "Occupy" : "Free"}
                            </button>
                            <button
                              onClick={() => setConfirmDelete(slot)}
                              className="px-2 py-1 rounded border border-red-500/20 text-red-400 hover:bg-red-500/10 text-xs font-medium transition-colors"
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Delete Confirm Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-lg p-6 max-w-sm w-full shadow-xl">
            <h3 className="font-bold text-lg mb-2">Deprovision Slot?</h3>
            <p className="text-sm text-muted-foreground mb-6">
              This will permanently remove slot <strong className="text-foreground">{confirmDelete.slotNumber}</strong>. This cannot be undone.
            </p>
            <div className="flex gap-3 justify-end">
              <button onClick={() => setConfirmDelete(null)} className="px-4 py-2 rounded border border-border text-sm hover:bg-muted transition-colors">
                Cancel
              </button>
              <button
                onClick={() => deleteMut.mutate(confirmDelete.id)}
                disabled={deleteMut.isPending}
                className="px-4 py-2 rounded bg-red-600 hover:bg-red-700 text-white text-sm font-bold transition-colors disabled:opacity-60"
              >
                {deleteMut.isPending ? "Removing..." : "Deprovision"}
              </button>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
