"use client";

import { useState, useEffect, useId } from "react";
import { X, Plus, AlertCircle, Loader2, FolderKanban } from "lucide-react";
import { useRole } from "@/context/RoleContext";
import { apiFetch } from "@/lib/client-api";
import { toDateTimeLocalValue } from "@/lib/time-allocation";
import { FixedTimeAllocator } from "@/components/FixedTimeAllocator";

export interface ProjectOption {
  id: string;
  name: string;
  key: string;
}

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTaskCreated: (newTask: any) => void;
  projects?: ProjectOption[];
  defaultStatus?: string;
  existingAssignees?: string[];
}

export function TaskModal({
  isOpen,
  onClose,
  onTaskCreated,
  defaultStatus = "TODO",
  existingAssignees = [],
}: TaskModalProps) {
  const { role, isManager, developers, addDeveloper } = useRole();
  const datalistId = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [projectName, setProjectName] = useState<string>("");
  const [status, setStatus] = useState<string>(defaultStatus);
  const [priority, setPriority] = useState<string>("MEDIUM");
  const [storyPoints, setStoryPoints] = useState<number>(3);
  const [assignee, setAssignee] = useState("");
  const [allocatedHours, setAllocatedHours] = useState<string>("24");
  const [assignedAt, setAssignedAt] = useState<string>(() =>
    toDateTimeLocalValue(new Date())
  );
  const [dueDate, setDueDate] = useState<string>(() =>
    toDateTimeLocalValue(new Date(Date.now() + 24 * 60 * 60 * 1000))
  );
  const [isBlocked, setIsBlocked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStatus(defaultStatus);
  }, [defaultStatus]);

  const assigneeOptions = Array.from(
    new Set([...existingAssignees, ...developers])
  ).filter((name): name is string => Boolean(name && name.trim().length > 0));

  if (!isOpen || !isManager) return null;

  const parsedAssignedObj = assignedAt ? new Date(assignedAt) : null;
  const isAssignedValid = Boolean(
    parsedAssignedObj && !Number.isNaN(parsedAssignedObj.getTime())
  );
  const parsedDueDateObj = dueDate ? new Date(dueDate) : null;
  const isDueDateValid = Boolean(
    isAssignedValid &&
      parsedDueDateObj &&
      !Number.isNaN(parsedDueDateObj.getTime()) &&
      parsedDueDateObj.getTime() > parsedAssignedObj!.getTime()
  );
  const parsedAllocatedHours =
    allocatedHours.trim() !== "" ? parseInt(allocatedHours, 10) : NaN;
  const isHoursValid = !Number.isNaN(parsedAllocatedHours) && parsedAllocatedHours > 0;
  const hasValidProject = projectName.trim().length > 0;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedProjectName = projectName.trim();
    if (!trimmedProjectName) {
      setError("Please enter a Project Name.");
      return;
    }

    const effectiveTitle = title.trim() || trimmedProjectName;

    if (!parsedAssignedObj || Number.isNaN(parsedAssignedObj.getTime())) {
      setError("A valid Assigning Date (Start Date & Time) is required.");
      return;
    }

    if (!parsedDueDateObj || Number.isNaN(parsedDueDateObj.getTime())) {
      setError("A valid Deadline Date (Fixed Due Date & Time) is required.");
      return;
    }
    if (parsedDueDateObj.getTime() <= parsedAssignedObj.getTime()) {
      setError("Deadline Date must be strictly after Assigning Date.");
      return;
    }
    if (!isHoursValid) {
      setError("Allocated Hours must be greater than 0.");
      return;
    }

    setIsSubmitting(true);
    setError(null);

    const trimmedAssignee = assignee.trim();

    try {
      const payload: Record<string, any> = {
        title: effectiveTitle,
        description: description.trim() || null,
        projectName: trimmedProjectName,
        status,
        priority,
        storyPoints: Number(storyPoints) || 0,
        assignee: trimmedAssignee || null,
        assignedAt: parsedAssignedObj.toISOString(),
        allocatedHours: parsedAllocatedHours,
        dueDate: parsedDueDateObj.toISOString(),
        isBlocked,
      };

      const res = await apiFetch("/api/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-devpulse-role": role,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to create task");
      }

      const created = await res.json();
      if (trimmedAssignee) {
        addDeveloper(trimmedAssignee);
      }
      onTaskCreated(created);
      onClose();
      // Reset remaining fields
      setProjectName("");
      setTitle("");
      setDescription("");
      setStatus(defaultStatus);
      setPriority("MEDIUM");
      setStoryPoints(3);
      setAssignee("");
      setAllocatedHours("24");
      const nowReset = Date.now();
      setAssignedAt(toDateTimeLocalValue(new Date(nowReset)));
      setDueDate(toDateTimeLocalValue(new Date(nowReset + 24 * 60 * 60 * 1000)));
      setIsBlocked(false);
    } catch (err: any) {
      setError(err.message || "An unexpected error occurred");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div
        className="w-full max-w-lg rounded-2xl bg-[#111114]/95 border border-zinc-800/90 shadow-2xl p-6 text-zinc-100 relative max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="mb-6">
          <h2 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
            <Plus className="w-5 h-5 text-indigo-400" />
            Assign Project to Developer
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Assign a project (or specific module) with a fixed deadline and time budget.
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/25 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {error}
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} autoComplete="off" className="space-y-4">
          {/* Project Name & Assignee */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-zinc-400 uppercase tracking-wider flex items-center gap-1.5 mb-1.5">
                <FolderKanban className="w-3.5 h-3.5 text-indigo-400" />
                <span>
                  Project Name <span className="text-rose-400">*</span>
                </span>
              </label>

              <input
                type="text"
                required
                autoComplete="off"
                value={projectName}
                onChange={(e) => {
                  setProjectName(e.target.value);
                  setError(null);
                }}
                placeholder="e.g., E-Commerce Platform"
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-all"
              />
              <p className="text-[10px] text-zinc-500 mt-1">
                Code auto-generated (e.g., ECP) on submit.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Assignee
              </label>
              <input
                type="text"
                list={datalistId}
                autoComplete="off"
                value={assignee}
                onChange={(e) => setAssignee(e.target.value)}
                placeholder="Select or type developer name..."
                className="w-full px-3.5 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-all"
              />
              <datalist id={datalistId}>
                {assigneeOptions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
              <p className="text-[10px] text-zinc-500 mt-1">
                Free-text or choose from team list.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
              Module / Task Title{" "}
              <span className="text-[10px] font-normal normal-case tracking-normal text-zinc-500">
                (Optional)
              </span>
            </label>
            <input
              type="text"
              autoComplete="off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Leave blank to use Project Name, or specify a module (e.g., Auth & Checkout)"
              className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-all"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Provide technical context, acceptance criteria, or deliverables..."
              className="w-full px-3.5 py-2.5 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500/60 transition-all resize-none"
            />
          </div>

          {/* Status, Priority & Story Points */}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="BACKLOG">Backlog</option>
                <option value="TODO">To Do</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="DONE">Done</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-400 uppercase tracking-wider mb-1.5">
                Story Points
              </label>
              <input
                type="number"
                min={0}
                max={40}
                value={storyPoints}
                onChange={(e) => setStoryPoints(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 rounded-lg bg-zinc-950 border border-zinc-800 text-sm text-zinc-100 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          {/* Strict Manager-Only Fixed Time Allocation Section */}
          {isManager && (
            <FixedTimeAllocator
              assignedAt={assignedAt}
              dueDate={dueDate}
              allocatedHours={allocatedHours}
              onChange={({ assignedAt: nextAssigned, dueDate: nextDue, allocatedHours: nextHours }) => {
                setAssignedAt(nextAssigned);
                setDueDate(nextDue);
                setAllocatedHours(nextHours);
                setError(null);
              }}
            />
          )}

          <div className="pt-2 flex items-center">
            <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-zinc-300 select-none">
              <input
                type="checkbox"
                checked={isBlocked}
                onChange={(e) => setIsBlocked(e.target.checked)}
                className="w-4 h-4 rounded bg-zinc-950 border-zinc-700 text-rose-500 focus:ring-rose-500/40"
              />
              <span className={isBlocked ? "text-rose-400 font-semibold" : ""}>
                Mark as Blocked (requires impediment resolution)
              </span>
            </label>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={
                isSubmitting ||
                !hasValidProject ||
                !isAssignedValid ||
                !isDueDateValid ||
                !isHoursValid
              }
              className="px-4 py-2 rounded-lg text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(99,102,241,0.25)] cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  Create Assignment
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
