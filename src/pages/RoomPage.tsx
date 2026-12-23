import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link } from '@tanstack/react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Archive, Check, Copy, ListChecks, Lock, Pencil, Plus, Sparkles } from 'lucide-react';
import { TodoForm } from '../components/TodoForm';
import { TodoTable } from '../components/TodoTable';
import { useRoomTodos } from '../hooks/useRoomTodos';
import { getErrorMessage } from '../lib/errors';
import { appContainer } from '../application/container';
import { MAX_ROOM_NAME_LENGTH } from '../infrastructure/browser/BrowserRoomStorage';

type Filter = 'all' | 'active' | 'completed' | 'archived';

export function RoomPage({ roomId }: { roomId: string }) {
  const queryClient = useQueryClient();
  const [pinVersion, setPinVersion] = useState(0);
  const [pinInput, setPinInput] = useState(() => appContainer.roomUseCases.getSavedPin(roomId));
  const [copied, setCopied] = useState(false);
  const [filter, setFilter] = useState<Filter>('all');
  const [editingName, setEditingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);
  const addTitleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    appContainer.roomUseCases.recordRecentRoom(roomId);
  }, [roomId]);

  const {
    status,
    statusLoading,
    statusError,
    refetchStatus,
    todos,
    archivedTodos,
    isLoading,
    isArchivedLoading,
    error,
    addTodo,
    toggleTodo,
    updateTodo,
    deleteTodo,
    clearCompleted,
    archiveTodo,
    restoreTodo,
    deleteArchivedTodo,
  } = useRoomTodos(roomId, pinVersion);

  const roomNameQuery = useQuery({
    queryKey: ['room-name', roomId],
    queryFn: async () => (await appContainer.roomUseCases.getNames([roomId]))[roomId] ?? null,
    enabled: status?.exists === true,
  });
  const renameRoom = useMutation({
    mutationFn: (name: string) => appContainer.roomUseCases.renameRoom(roomId, name),
    onSuccess: (_data, name) => {
      queryClient.setQueryData(['room-name', roomId], name);
      setEditingName(false);
    },
  });

  const filteredData = useMemo(() => {
    if (filter === 'archived') return archivedTodos;
    if (filter === 'active') return todos.filter((todo) => !todo.completed);
    if (filter === 'completed') return todos.filter((todo) => todo.completed);
    return todos;
  }, [todos, archivedTodos, filter]);
  const completedCount = todos.filter((todo) => todo.completed).length;
  const activeCount = todos.length - completedCount;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      window.prompt('Copy this room link:', window.location.href);
    }
  };

  const handleUnlockPin = (event: FormEvent) => {
    event.preventDefault();
    appContainer.roomUseCases.savePin(roomId, pinInput);
    setPinVersion((version) => version + 1);
  };

  const handleRenameRoom = async (event: FormEvent) => {
    event.preventDefault();
    const name = nameInput.trim();
    if (!name) {
      setNameError('Enter a name for your room.');
      return;
    }
    setNameError(null);
    try {
      await renameRoom.mutateAsync(name);
    } catch (err) {
      setNameError(getErrorMessage(err, 'Could not update the room name. Please try again.'));
    }
  };

  if (statusLoading) {
    return <main className="page state-page" aria-live="polite">Checking your room...</main>;
  }

  if (statusError) {
    return (
      <main className="page state-page">
        <div className="surface state-card" role="alert">
          <h1>Couldn&apos;t open this room</h1>
          <p className="muted">{getErrorMessage(statusError, 'Please check your connection and try again.')}</p>
          <button type="button" className="button button-primary" onClick={() => void refetchStatus()}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  if (status && !status.exists) {
    return (
      <main className="page state-page">
        <div className="surface state-card">
          <h1>Room not found</h1>
          <p className="muted">This room may no longer be available. Check the link or head back home.</p>
          <Link className="button button-secondary" to="/"><ArrowLeft size={16}/> Back to home</Link>
        </div>
      </main>
    );
  }

  const permissionError = Boolean(
    error &&
    typeof error === 'object' &&
    (('code' in error && error.code === '42501') ||
      ('message' in error &&
        typeof error.message === 'string' &&
        (error.message.includes('42501') ||
          error.message.toLowerCase().includes('permission denied'))))
  );
  const pinLocked = Boolean(status?.requiresPin && error && !permissionError);
  const operationError = toggleTodo.error || deleteTodo.error || clearCompleted.error || archiveTodo.error || restoreTodo.error || deleteArchivedTodo.error;
  const counts: Record<Filter, number> = {
    all: todos.length,
    active: activeCount,
    completed: completedCount,
    archived: archivedTodos.length,
  };

  return (
    <main className="page room-page">
      <Link className="back-link" to="/"><ArrowLeft size={15}/> All rooms</Link>

      <div className="room-heading">
        <div className="room-title-group">
          <div className="eyebrow"><span className="eyebrow-dot"/> YOUR SHARED SPACE</div>
          <h1>{roomNameQuery.data || <>Let&apos;s get things <em>done.</em></>}</h1>
          <p className="room-id">ROOM <span title={roomId}>{roomId}</span></p>
          {roomNameQuery.isError && (
            <p role="alert" className="form-error room-name-error">
              Couldn&apos;t load the room name: {getErrorMessage(roomNameQuery.error, 'Please try again.')}
              {' '}<button type="button" className="room-name-retry" onClick={() => void roomNameQuery.refetch()}>Retry</button>
            </p>
          )}
          {!isLoading && !error && !roomNameQuery.isPending && !roomNameQuery.isError && (
            editingName ? (
              <form className="room-name-form" onSubmit={(event) => void handleRenameRoom(event)}>
                <label className="field">
                  <span className="field-label">Room name</span>
                  <input
                    type="text"
                    value={nameInput}
                    onChange={(event) => setNameInput(event.target.value)}
                    maxLength={MAX_ROOM_NAME_LENGTH}
                    disabled={renameRoom.isPending}
                    required
                  />
                </label>
                {nameError && <p role="alert" className="form-error">{nameError}</p>}
                <div className="room-name-actions">
                  <button type="submit" className="button button-primary" disabled={renameRoom.isPending || !nameInput.trim()}>
                    {renameRoom.isPending ? 'Saving...' : 'Save name'}
                  </button>
                  <button type="button" className="button button-secondary" disabled={renameRoom.isPending}
                    onClick={() => { setEditingName(false); setNameError(null); }}>
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <button type="button" className="room-name-edit" onClick={() => {
                setNameInput(roomNameQuery.data ?? '');
                setNameError(null);
                setEditingName(true);
              }}>
                <Pencil size={14} aria-hidden="true"/> Edit room name
              </button>
            )
          )}
        </div>
        <button type="button" onClick={() => void handleCopyLink()} className="button button-secondary share-button">
          {copied ? <Check size={16}/> : <Copy size={16}/>}
          {copied ? 'Link copied' : 'Share room'}
        </button>
      </div>

      {permissionError && (
        <div role="alert" className="notice notice-warning">
          This room is connected, but the database has not granted the app access to tasks.
          Apply the Supabase migration from <code>supabase/migrations</code> and reload.
        </div>
      )}

      {pinLocked ? (
        <section className="surface unlock-card">
          <span className="unlock-icon"><Lock size={21}/></span>
          <span className="section-overline">A LITTLE EXTRA PRIVACY</span>
          <h2>This room has a PIN</h2>
          <p className="muted">Enter the room PIN to access the list. If it doesn&apos;t work, check the PIN and your connection.</p>
          <form onSubmit={handleUnlockPin}>
            <label className="field">
              <span className="field-label">Room PIN</span>
              <input
                type="password"
                inputMode="numeric"
                value={pinInput}
                onChange={(event) => setPinInput(event.target.value)}
                placeholder="Enter PIN"
                autoComplete="current-password"
              />
            </label>
            <button type="submit" className="button button-primary button-wide">Unlock room <ArrowRight size={16}/></button>
          </form>
        </section>
      ) : (
        <>
          {!error && (
            <section className="room-summary" aria-label="Task summary">
              <div className="summary-intro">
                <span className="summary-icon"><Sparkles size={18}/></span>
                <div><strong>Making space for more.</strong><span>One little task at a time.</span></div>
              </div>
              <div className="summary-stats">
                <div><strong>{isLoading ? '—' : todos.length}</strong><span>Total</span></div>
                <div><strong>{isLoading ? '—' : activeCount}</strong><span>To do</span></div>
                <div><strong>{isLoading ? '—' : completedCount}</strong><span>Done</span></div>
              </div>
            </section>
          )}

          {error && !permissionError && (
            <div role="alert" className="notice notice-error">
              Couldn&apos;t load tasks: {getErrorMessage(error, 'Please check your connection and try again.')}
            </div>
          )}
          {operationError && (
            <div role="alert" className="notice notice-error">
              {getErrorMessage(operationError, 'Could not update your tasks. Please try again.')}
            </div>
          )}

          <div className="board-layout">
            <section className="surface list-panel">
              <div className="list-heading">
                <div>
                  <span className="section-overline">THE LITTLE THINGS</span>
                  <h2>Your list <span className="list-title-icon"><ListChecks size={18}/></span></h2>
                  <p className="muted">Everything in one place, for everyone.</p>
                </div>
                <div className="list-tools">
                  <button type="button" onClick={() => addTitleRef.current?.focus()} className="mobile-add-link">
                    <Plus size={14}/> Add task
                  </button>
                  <button
                    type="button"
                    onClick={() => clearCompleted.mutate()}
                    disabled={completedCount === 0 || clearCompleted.isPending}
                    className="clear-button"
                  >
                    <Archive size={14}/> Archive completed
                  </button>
                </div>
              </div>
              <div className="filter-bar" aria-label="Filter tasks">
                {(['all', 'active', 'completed', 'archived'] as const).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`filter-button ${filter === value ? 'is-selected' : ''}`}
                  >
                    {value === 'all' ? 'All' : value === 'active' ? 'To do' : value === 'completed' ? 'Done' : 'Archived'}
                    {!isLoading && !error && <span>{counts[value]}</span>}
                  </button>
                ))}
              </div>
              <TodoTable
                todos={filteredData}
                filter={filter}
                isLoading={filter === 'archived' ? isArchivedLoading : isLoading}
                hasError={Boolean(error)}
                isSaving={updateTodo.isPending}
                onToggle={toggleTodo.mutate}
                onUpdate={updateTodo.mutateAsync}
                onDelete={deleteTodo.mutate}
                onArchive={archiveTodo.mutate}
                onRestore={restoreTodo.mutate}
                onDeleteArchived={deleteArchivedTodo.mutate}
              />
            </section>

            <aside id="add-task" className="surface add-panel">
              <div className="add-panel-heading">
                <span className="small-icon"><ListChecks size={19}/></span>
                <span className="section-overline">MAKE A LITTLE PLAN</span>
              </div>
              <h2>Add a task</h2>
              <p className="muted">Get it out of your head and onto the list.</p>
              <TodoForm isPending={addTodo.isPending} onAdd={addTodo.mutateAsync} inputRef={addTitleRef} />
            </aside>
          </div>
        </>
      )}
    </main>
  );
}
