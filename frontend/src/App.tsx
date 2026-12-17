import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import {
  Loader2,
  LogOut,
  Plus,
  Search,
  Settings2,
} from 'lucide-react';
import appLogo from './assets/task-management-logo.png';
import { statusService, taskService } from './api/services';
import type { Task, TaskStatus, User } from './types';
import { AuthPage } from './components/AuthPage';
import { TaskCard } from './components/TaskCard';
import { TaskFormModal } from './components/TaskFormModal';
import { StatusManagerModal } from './components/StatusManagerModal';
import { AuditLogModal } from './components/AuditLogModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ToastStack, type ToastItem } from './components/ToastStack';

function App() {
  const [user, setUser] = useState<User | null>(() => {
    const raw = localStorage.getItem('user');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as User;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem('token')
  );

  const [statuses, setStatuses] = useState<TaskStatus[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatusId, setFilterStatusId] = useState('');

  // Modal & toast states
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [defaultStatusId, setDefaultStatusId] = useState<string | undefined>();
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false);
  const [historyTask, setHistoryTask] = useState<Task | null>(null);
  const [taskToDelete, setTaskToDelete] = useState<Task | null>(null);
  const [deletingTask, setDeletingTask] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleLogout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    setStatuses([]);
    setTasks([]);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => handleLogout();
    window.addEventListener('auth:unauthorized', onUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', onUnauthorized);
  }, [handleLogout]);

  const loadBoardData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [statusList, taskList] = await Promise.all([
        statusService.list(),
        taskService.list({
          task_status_id: filterStatusId || undefined,
          search: searchQuery.trim() || undefined,
        }),
      ]);
      setStatuses(statusList);
      setTasks(taskList);
    } catch {
      // 401 is handled automatically by the client.ts interceptor
    } finally {
      setLoading(false);
    }
  }, [token, filterStatusId, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadBoardData();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadBoardData]);

  if (!token || !user) {
    return (
      <>
        <AuthPage
          onAuthSuccess={(loggedUser, jwt) => {
            setUser(loggedUser);
            setToken(jwt);
          }}
        />
        <span className="pointer-events-none fixed right-4 bottom-3 z-40 rounded-full border border-slate-200/80 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 backdrop-blur">
          v{__APP_VERSION__}
        </span>
      </>
    );
  }

  const handleOpenCreateTask = (statusId?: string) => {
    setEditingTask(null);
    setDefaultStatusId(statusId);
    setIsTaskModalOpen(true);
  };

  const handleOpenEditTask = (task: Task) => {
    setEditingTask(task);
    setDefaultStatusId(undefined);
    setIsTaskModalOpen(true);
  };

  const handleRequestDeleteTask = (taskId: string) => {
    const target = tasks.find((t) => t.id === taskId) || null;
    setTaskToDelete(target);
  };

  const handleConfirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setDeletingTask(true);
    try {
      await taskService.remove(taskToDelete.id);
      setTaskToDelete(null);
      pushToast('success', 'Task deleted successfully.');
      await loadBoardData();
    } catch {
      pushToast('error', 'Failed to delete task.');
    } finally {
      setDeletingTask(false);
    }
  };

  const handleQuickStatusChange = async (task: Task, newStatusId: string) => {
    if (task.task_status_id === newStatusId) return;
    const nextStatus = statuses.find((s) => s.id === newStatusId);
    try {
      await taskService.update(task.id, {
        task_status_id: newStatusId,
        task_title: task.task_title,
        task_description: task.task_description,
        task_position: task.task_position,
      });
      pushToast(
        'info',
        `Moved to "${nextStatus?.task_status_name ?? 'new status'}".`
      );
      await loadBoardData();
    } catch {
      pushToast('error', 'Failed to update task status.');
    }
  };

  const visibleStatuses = filterStatusId
    ? statuses.filter((s) => s.id === filterStatusId)
    : statuses;

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <img
              src={appLogo}
              alt="Task Management App logo"
              className="h-9 w-9 rounded-xl object-contain"
            />
            <div>
              <h1 className="text-base font-bold text-slate-900">Task Management App</h1>
              <p className="text-xs text-slate-500">Hello, {user.user_name}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsStatusModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <Settings2 className="h-4 w-4" />
              Status Configuration
            </button>
            <button
              type="button"
              onClick={() => handleOpenCreateTask()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              Add New Task
            </button>
            <button
              type="button"
              onClick={handleLogout}
              title="Sign Out"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Filter & Search Bar */}
      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks by title or description..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pr-4 pl-10 text-sm text-slate-800 shadow-xs focus:border-blue-500 focus:outline-none"
            />
          </div>

          <select
            value={filterStatusId}
            onChange={(e) => setFilterStatusId(e.target.value)}
            aria-label="Filter by status"
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-700 shadow-xs focus:border-blue-500 focus:outline-none"
          >
            <option value="">All Status ({tasks.length})</option>
            {statuses.map((st) => (
              <option key={st.id} value={st.id}>
                {st.task_status_name}
              </option>
            ))}
          </select>
        </div>

        {/* Kanban / Status Columns */}
        {loading && statuses.length === 0 ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="mr-2 h-5 w-5 animate-spin" />
            Loading...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {visibleStatuses.map((st) => {
              const columnTasks = tasks.filter(
                (t) => t.task_status_id === st.id
              );

              return (
                <section
                  key={st.id}
                  className="flex flex-col rounded-2xl border border-slate-200/80 bg-slate-100/70 p-4"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{
                          backgroundColor: st.task_status_color,
                        }}
                      />
                      <h2 className="text-sm font-bold text-slate-800">
                        {st.task_status_name}
                      </h2>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-2xs">
                        {columnTasks.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenCreateTask(st.id)}
                      title={`Add task to ${st.task_status_name}`}
                      className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-blue-600"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-1 flex-col gap-3">
                    <AnimatePresence mode="popLayout">
                      {columnTasks.map((task) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          statuses={statuses}
                          onEdit={handleOpenEditTask}
                          onDelete={handleRequestDeleteTask}
                          onQuickStatusChange={
                            handleQuickStatusChange
                          }
                          onOpenHistory={setHistoryTask}
                        />
                      ))}
                    </AnimatePresence>

                    {columnTasks.length === 0 && (
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300 py-10 text-xs text-slate-400">
                        No tasks yet
                      </div>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>

      {/* Modals */}
      <TaskFormModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
        statuses={statuses}
        editingTask={editingTask}
        defaultStatusId={defaultStatusId}
        onSaved={async () => {
          pushToast(
            'success',
            editingTask ? 'Task updated successfully.' : 'New task created.'
          );
          await loadBoardData();
        }}
      />

      <StatusManagerModal
        isOpen={isStatusModalOpen}
        onClose={() => setIsStatusModalOpen(false)}
        statuses={statuses}
        onUpdated={loadBoardData}
      />

      <AuditLogModal
        task={historyTask}
        statuses={statuses}
        onClose={() => setHistoryTask(null)}
      />

      <ConfirmModal
        isOpen={Boolean(taskToDelete)}
        title="Delete Task?"
        message={
          taskToDelete
            ? `Are you sure you want to permanently delete "${taskToDelete.task_title}"? This action cannot be undone.`
            : ''
        }
        confirmLabel="Yes, Delete"
        cancelLabel="Cancel"
        loading={deletingTask}
        onConfirm={handleConfirmDeleteTask}
        onCancel={() => {
          if (!deletingTask) setTaskToDelete(null);
        }}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {/* Version Badge */}
      <span className="pointer-events-none fixed right-4 bottom-3 z-40 rounded-full border border-slate-200/80 bg-white/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-400 backdrop-blur">
        v{__APP_VERSION__}
      </span>
    </div>
  );
}

export default App;