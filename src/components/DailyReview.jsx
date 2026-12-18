import React, { useEffect, useMemo, useState } from 'react';

const dateKey = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shiftDate = (key, amount) => {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + amount);
  return dateKey(d);
};
const formatDate = (key) => key ? key.split('-').reverse().join('/') : '';

function occursOn(task, day) {
  const frequency = task.frequency || '1x';
  const date = new Date(`${day}T12:00:00`);
  if (frequency === 'Diária') return true;
  const specific = task.scheduleMode === 'specific' ||
    (!task.scheduleMode && frequency === '1x' && Boolean(task.deadline));
  if (specific) {
    if (frequency === '1x') return task.deadline === day;
    if (frequency === 'Semanal') return String(task.recurrenceDay ?? '') === String(date.getDay());
    if (frequency === 'Mensal') return Number(task.recurrenceDay) === date.getDate();
  }
  return !task.done;
}
function completedOn(task, day) {
  if ((task.frequency || '1x') === '1x' || task.scheduleMode === 'untilDone') {
    // completedAt evita contar como ontem uma tarefa concluída somente hoje.
    if (task.completedAt) return String(task.completedAt).slice(0, 10) === day;
    return Boolean(task.done);
  }
  return (task.completedDates || []).includes(day);
}
function createSnapshot(tasks, day) {
  return tasks
    .filter((task) => !task.cancelled && task.status !== 'cancelled' && occursOn(task, day))
    .map((task) => ({
      taskId: String(task.id),
      name: task.name || 'Tarefa sem título',
      status: completedOn(task, day) ? 'done' : 'pending',
      reason: '',
      postponedTo: '',
      priority: task.priority || 'Média',
      areaId: task.areaId || null,
      tags: Array.isArray(task.tags) ? task.tags : [],
      frequency: task.frequency || '1x',
      reviewedAt: null,
    }));
}

export default function DailyReview({ data, save, enabled = true }) {
  const today = dateKey(new Date());
  const yesterday = shiftDate(today, -1);
  const reviews = data?.dailyReviews && typeof data.dailyReviews === 'object' ? data.dailyReviews : {};
  const [open, setOpen] = useState(false);
  const [reasonDrafts, setReasonDrafts] = useState({});
  const [postponeDrafts, setPostponeDrafts] = useState({});
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkPostponeDate, setBulkPostponeDate] = useState('');
  const record = reviews[yesterday];

  useEffect(() => {
    if (!enabled || !Array.isArray(data?.tasks)) return;
    if (reviews[yesterday]) {
      if (!reviews[yesterday].reviewedAt) setOpen(true);
      return;
    }
    const items = createSnapshot(data.tasks, yesterday);
    if (!items.length) return;
    const next = {
      ...reviews,
      [yesterday]: {
        date: yesterday,
        createdAt: new Date().toISOString(),
        reviewedAt: null,
        items,
      },
    };
    save({ ...data, dailyReviews: next });
    setOpen(true);
  }, [enabled, today, data?.tasks, reviews, yesterday]); // eslint-disable-line react-hooks/exhaustive-deps

  const items = record?.items || [];
  const counts = useMemo(() => ({
    done: items.filter((item) => item.status === 'done').length,
    pending: items.filter((item) => item.status === 'pending').length,
    postponed: items.filter((item) => item.status === 'postponed').length,
  }), [items]);

  const updateItem = (taskId, changes) => {
    const timestamp = new Date().toISOString();
    const updated = items.map((item) => String(item.taskId) === String(taskId)
      ? {
          ...item,
          ...changes,
          reviewedAt: timestamp,
          changeLog: [
            ...(Array.isArray(item.changeLog) ? item.changeLog : []),
            { at: timestamp, changes: { ...changes }, source: 'individual' },
          ],
        }
      : item);
    save({
      ...data,
      dailyReviews: {
        ...reviews,
        [yesterday]: { ...record, items: updated, reviewedAt: null },
      },
    });
  };


  const toggleSelected = (taskId) => {
    setSelectedIds((current) => current.includes(String(taskId))
      ? current.filter((id) => id !== String(taskId))
      : [...current, String(taskId)]);
  };

  const toggleSelectAllPending = () => {
    const pendingIds = items
      .filter((item) => item.status === 'pending')
      .map((item) => String(item.taskId));
    const allSelected = pendingIds.length > 0 && pendingIds.every((id) => selectedIds.includes(id));
    setSelectedIds((current) => allSelected
      ? current.filter((id) => !pendingIds.includes(id))
      : [...new Set([...current, ...pendingIds])]);
  };

  const applyBulkAction = (status) => {
    if (!selectedIds.length) return;
    if (status === 'postponed' && !bulkPostponeDate) return;
    const timestamp = new Date().toISOString();
    const updated = items.map((item) => {
      if (!selectedIds.includes(String(item.taskId))) return item;
      const changes = status === 'postponed'
        ? { status, postponedTo: bulkPostponeDate }
        : { status, postponedTo: '' };
      return {
        ...item,
        ...changes,
        reviewedAt: timestamp,
        changeLog: [
          ...(Array.isArray(item.changeLog) ? item.changeLog : []),
          { at: timestamp, changes: { ...changes }, source: 'bulk' },
        ],
      };
    });
    save({
      ...data,
      dailyReviews: {
        ...reviews,
        [yesterday]: { ...record, items: updated, reviewedAt: null },
      },
    });
    setSelectedIds([]);
    if (status === 'postponed') setBulkPostponeDate('');
  };

  const finish = () => {
    save({
      ...data,
      dailyReviews: {
        ...reviews,
        [yesterday]: { ...record, reviewedAt: new Date().toISOString() },
      },
    });
    setOpen(false);
  };

  if (!open || !record) return null;

  return (
    <div className="daily-review-backdrop" role="presentation">
      <section className="daily-review-modal" role="dialog" aria-modal="true" aria-labelledby="daily-review-title">
        <header className="daily-review-header">
          <div>
            <span className="daily-review-eyebrow">REVISÃO DIÁRIA</span>
            <h2 id="daily-review-title">Como foi seu dia?</h2>
            <p>Revise as tarefas de {formatDate(yesterday)}. Você pode corrigir esquecimentos e registrar o que aconteceu.</p>
          </div>
          <button className="daily-review-close" onClick={() => setOpen(false)} aria-label="Fechar">×</button>
        </header>
        <div className="daily-review-stats">
          <div><strong>{counts.done}</strong><span>Concluídas</span></div>
          <div><strong>{counts.pending}</strong><span>Pendentes</span></div>
          <div><strong>{counts.postponed}</strong><span>Adiadas</span></div>
        </div>
        <div className="daily-review-bulk">
          <div className="daily-review-bulk-top">
            <strong>Ações em grupo (opcionais)</strong>
            <span>{selectedIds.length} selecionada(s)</span>
          </div>
          <div className="daily-review-bulk-controls">
            <button type="button" onClick={toggleSelectAllPending}>Selecionar / desmarcar pendentes</button>
            <button type="button" disabled={!selectedIds.length} onClick={() => applyBulkAction('done')}>Concluir selecionadas</button>
            <button type="button" disabled={!selectedIds.length} onClick={() => applyBulkAction('pending')}>Marcar não realizadas</button>
            <label>Adiar selecionadas para
              <input type="date" min={today} value={bulkPostponeDate} onChange={(e) => setBulkPostponeDate(e.target.value)} />
            </label>
            <button type="button" disabled={!selectedIds.length || !bulkPostponeDate} onClick={() => applyBulkAction('postponed')}>Aplicar adiamento</button>
            <button type="button" disabled={!selectedIds.length} onClick={() => setSelectedIds([])}>Limpar seleção</button>
          </div>
          <small>As ações em grupo só afetam as tarefas que você selecionar. Nada é aplicado automaticamente a todas.</small>
        </div>
        <div className="daily-review-list">
          {items.map((item) => (
            <article className="daily-review-item" key={item.taskId}>
              <div className="daily-review-item-main">
                <label className="daily-review-select">
                  <input type="checkbox" checked={selectedIds.includes(String(item.taskId))} onChange={() => toggleSelected(item.taskId)} />
                  Selecionar esta tarefa
                </label>
                <div className="daily-review-task-title">
                  <strong>{item.name}</strong>
                  <span className={`daily-review-status status-${item.status}`}>
                    {item.status === 'done' ? 'Concluída' : item.status === 'postponed' ? 'Adiada' : 'Não realizada'}
                  </span>
                </div>
                <div className="daily-review-actions">
                  <button className={item.status === 'done' ? 'selected' : ''} onClick={() => updateItem(item.taskId, { status: 'done', postponedTo: '' })}>✓ Concluída</button>
                  <button className={item.status === 'pending' ? 'selected' : ''} onClick={() => updateItem(item.taskId, { status: 'pending', postponedTo: '' })}>Não fiz</button>
                  <button className={item.status === 'postponed' ? 'selected' : ''} onClick={() => updateItem(item.taskId, { status: 'postponed' })}>Adiar</button>
                </div>
                {(item.status === 'pending' || item.status === 'postponed') && (
                  <div className="daily-review-extra">
                    <textarea
                      value={reasonDrafts[item.taskId] ?? item.reason ?? ''}
                      onChange={(e) => setReasonDrafts((prev) => ({ ...prev, [item.taskId]: e.target.value }))}
                      onBlur={() => updateItem(item.taskId, { reason: reasonDrafts[item.taskId] ?? item.reason ?? '' })}
                      placeholder="Por que não foi realizada? (opcional)"
                      rows={2}
                    />
                    {item.status === 'postponed' && (
                      <label>
                        Nova data
                        <input type="date" min={today} value={postponeDrafts[item.taskId] ?? item.postponedTo ?? ''}
                          onChange={(e) => {
                            setPostponeDrafts((prev) => ({ ...prev, [item.taskId]: e.target.value }));
                            updateItem(item.taskId, { postponedTo: e.target.value });
                          }} />
                      </label>
                    )}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
        <footer className="daily-review-footer">
          <span>Esses registros alimentarão seus indicadores de consistência e produtividade.</span>
          <button onClick={finish}>Salvar revisão e continuar</button>
        </footer>
      </section>
      <style>{`
        .daily-review-backdrop{position:fixed;inset:0;z-index:1500;background:rgba(3,7,18,.76);backdrop-filter:blur(7px);display:grid;place-items:center;padding:18px}
        .daily-review-modal{width:min(760px,100%);max-height:min(88vh,900px);overflow:auto;background:var(--card-bg,var(--surface,#111827));color:var(--text-primary,#f8fafc);border:1px solid var(--border-color,rgba(148,163,184,.25));border-radius:20px;padding:24px;box-shadow:0 24px 80px #0008}
        .daily-review-header{display:flex;justify-content:space-between;gap:16px}.daily-review-eyebrow{font-size:11px;font-weight:800;letter-spacing:.13em;color:var(--accent-color,#818cf8)}
        .daily-review-header h2{margin:7px 0;font-size:25px}.daily-review-header p{margin:0;color:var(--text-secondary,#94a3b8);line-height:1.5}
        .daily-review-close{border:0;background:transparent;color:inherit;font-size:28px;align-self:flex-start;cursor:pointer}
        .daily-review-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:20px 0}
        .daily-review-stats div{padding:13px;border-radius:12px;background:var(--surface-secondary,rgba(148,163,184,.1));display:flex;flex-direction:column;gap:3px}
        .daily-review-stats strong{font-size:22px}.daily-review-stats span{font-size:12px;color:var(--text-secondary,#94a3b8)}
        .daily-review-bulk{border:1px solid var(--border-color,rgba(148,163,184,.2));border-radius:13px;padding:13px;margin:0 0 12px;background:var(--surface-secondary,rgba(148,163,184,.06))}
        .daily-review-bulk-top{display:flex;justify-content:space-between;gap:10px;margin-bottom:10px}.daily-review-bulk-top span,.daily-review-bulk small{font-size:12px;color:var(--text-secondary,#94a3b8)}
        .daily-review-bulk-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.daily-review-bulk-controls button{border:1px solid var(--border-color,rgba(148,163,184,.25));background:transparent;color:inherit;border-radius:8px;padding:7px 10px;cursor:pointer;font-size:12px}.daily-review-bulk-controls button:disabled{opacity:.4;cursor:not-allowed}
        .daily-review-bulk-controls label{display:flex;align-items:center;gap:6px;font-size:11px;color:var(--text-secondary,#94a3b8)}.daily-review-bulk-controls input{max-width:145px;padding:7px;border:1px solid var(--border-color,#475569);border-radius:8px;background:var(--input-bg,transparent);color:inherit}
        .daily-review-bulk small{display:block;margin-top:9px}.daily-review-select{display:flex;align-items:center;gap:7px;font-size:11px;color:var(--text-secondary,#94a3b8)}
        .daily-review-list{display:grid;gap:10px}.daily-review-item{border:1px solid var(--border-color,rgba(148,163,184,.2));border-radius:13px;padding:13px}
        .daily-review-item-main{display:grid;gap:10px}.daily-review-task-title{display:flex;align-items:center;justify-content:space-between;gap:10px}
        .daily-review-task-title strong{overflow-wrap:anywhere}.daily-review-status{font-size:11px;padding:4px 8px;border-radius:20px;background:rgba(148,163,184,.13);white-space:nowrap}
        .status-done{color:#34d399}.status-pending{color:#fbbf24}.status-postponed{color:#60a5fa}
        .daily-review-actions{display:flex;gap:7px;flex-wrap:wrap}.daily-review-actions button{border:1px solid var(--border-color,rgba(148,163,184,.25));background:transparent;color:inherit;border-radius:8px;padding:7px 10px;cursor:pointer;font-size:12px}
        .daily-review-actions button.selected{border-color:var(--accent-color,#818cf8);background:rgba(99,102,241,.17)}
        .daily-review-extra{display:grid;grid-template-columns:1fr auto;gap:10px}.daily-review-extra textarea,.daily-review-extra input{width:100%;box-sizing:border-box;border:1px solid var(--border-color,#475569);border-radius:8px;padding:9px;background:var(--input-bg,transparent);color:inherit;font:inherit}
        .daily-review-extra label{font-size:11px;color:var(--text-secondary,#94a3b8);display:grid;gap:5px}
        .daily-review-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:18px;padding-top:16px;border-top:1px solid var(--border-color,rgba(148,163,184,.2))}
        .daily-review-footer span{font-size:12px;color:var(--text-secondary,#94a3b8);max-width:360px}
        .daily-review-footer button{border:0;border-radius:10px;padding:11px 15px;background:var(--accent-color,#6366f1);color:white;font-weight:700;cursor:pointer}
        @media(max-width:560px){.daily-review-modal{padding:17px}.daily-review-extra{grid-template-columns:1fr}.daily-review-footer{align-items:stretch;flex-direction:column}.daily-review-footer button{width:100%}}
      `}</style>
    </div>
  );
}
