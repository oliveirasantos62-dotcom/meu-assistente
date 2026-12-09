import React, { useEffect, useMemo, useState } from 'react';
import './Year12Planner.css';

const AREAS = [
  { id: 'estudos', label: 'Estudos', icon: '⌘', color: '#a78bfa' },
  { id: 'trabalho', label: 'Trabalho', icon: '◈', color: '#38bdf8' },
  { id: 'saude', label: 'Saúde', icon: '✳', color: '#34d399' },
  { id: 'projetos', label: 'Projetos', icon: '⬡', color: '#fbbf24' },
  { id: 'pessoal', label: 'Pessoal', icon: '✧', color: '#fb7185' },
];
const uid = () => `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const dateInput = (date) => {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const addDays = (date, days) => { const d = new Date(`${date}T12:00:00`); d.setDate(d.getDate() + days); return dateInput(d); };
const startOfWeek = (date) => { const d = new Date(`${date}T12:00:00`); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day); return dateInput(d); };
const formatDate = (date) => new Date(`${date}T12:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
const freshPlan = () => ({ cycle: { name: 'Meu próximo grande ciclo', startDate: dateInput(startOfWeek(new Date())), duration: 12 }, goals: [], weeks: {}, reviews: {} });

export default function Year12Planner({ data = {}, save }) {
  const plan = data?.year12Plan || freshPlan();
  const [tab, setTab] = useState('overview');
  const [week, setWeek] = useState(1);
  const [showGoalForm, setShowGoalForm] = useState(false);
  const [showActionForm, setShowActionForm] = useState(false);
  const [goalDraft, setGoalDraft] = useState({ title: '', area: 'estudos', measure: '', target: '12' });
  const [actionDraft, setActionDraft] = useState({ title: '', goalId: '', area: 'estudos', day: '1' });
  const [reviewDraft, setReviewDraft] = useState({ wins: '', obstacles: '', adjustment: '' });
  useEffect(() => { setReviewDraft(plan.reviews?.[week] || { wins: '', obstacles: '', adjustment: '' }); }, [week, plan.reviews]);
  const cycleStart = plan.cycle?.startDate || freshPlan().cycle.startDate;
  const currentWeek = Math.min(12, Math.max(1, Math.floor((new Date(`${startOfWeek(dateInput(new Date()))}T12:00:00`) - new Date(`${cycleStart}T12:00:00`)) / 604800000) + 1));
  const selectedWeek = plan.weeks?.[week] || { actions: [] };
  const goals = plan.goals || [];
  const actions = selectedWeek.actions || [];
  const totalActions = actions.length;
  const doneActions = actions.filter((a) => a.done).length;
  const weeklyScore = totalActions ? Math.round((doneActions / totalActions) * 100) : 0;
  const allActions = Object.values(plan.weeks || {}).flatMap((w) => w.actions || []);
  const allDone = allActions.filter((a) => a.done).length;
  const execution = allActions.length ? Math.round(allDone / allActions.length * 100) : 0;
  const cycleEnd = addDays(cycleStart, 83);
  const selectedStart = addDays(cycleStart, (week - 1) * 7);
  const selectedEnd = addDays(selectedStart, 6);
  const update = (next) => save?.({ ...data, year12Plan: next });
  const updateWeek = (nextActions) => update({ ...plan, weeks: { ...(plan.weeks || {}), [week]: { ...selectedWeek, actions: nextActions } } });
  const categoryStats = useMemo(() => AREAS.map((area) => {
    const relatedGoals = goals.filter((g) => g.area === area.id);
    const relatedActions = allActions.filter((a) => a.area === area.id);
    const done = relatedActions.filter((a) => a.done).length;
    return { ...area, goals: relatedGoals.length, done, total: relatedActions.length, score: relatedActions.length ? Math.round(done / relatedActions.length * 100) : 0 };
  }), [goals, allActions]);

  function addGoal(e) {
    e.preventDefault(); if (!goalDraft.title.trim()) return;
    update({ ...plan, goals: [...goals, { ...goalDraft, id: uid(), target: Number(goalDraft.target) || 1, progress: 0, createdAt: new Date().toISOString() }] });
    setGoalDraft({ title: '', area: 'estudos', measure: '', target: '12' }); setShowGoalForm(false);
  }
  function addAction(e) {
    e.preventDefault(); if (!actionDraft.title.trim()) return;
    updateWeek([...actions, { ...actionDraft, id: uid(), done: false, day: Number(actionDraft.day) }]);
    setActionDraft({ title: '', goalId: '', area: 'estudos', day: '1' }); setShowActionForm(false);
  }
  function toggleAction(id) { updateWeek(actions.map((a) => a.id === id ? { ...a, done: !a.done, completedAt: !a.done ? new Date().toISOString() : null } : a)); }
  function deleteGoal(id) { update({ ...plan, goals: goals.filter((g) => g.id !== id), weeks: Object.fromEntries(Object.entries(plan.weeks || {}).map(([k, v]) => [k, { ...v, actions: (v.actions || []).map((a) => a.goalId === id ? { ...a, goalId: '' } : a) }])) }); }
  function saveReview(e) { e.preventDefault(); update({ ...plan, reviews: { ...(plan.reviews || {}), [week]: { ...reviewDraft, updatedAt: new Date().toISOString() } } }); }
  function startNewCycle() { if (!window.confirm('Iniciar um novo ciclo de 12 semanas? O ciclo atual será mantido no histórico desta página.')) return; update({ ...freshPlan(), cycle: { ...freshPlan().cycle, name: 'Novo ciclo de 12 semanas', startDate: dateInput(startOfWeek(addDays(cycleEnd, 1))) }, history: [...(plan.history || []), { ...plan, archivedAt: new Date().toISOString() }] }); setWeek(1); setTab('overview'); }

  return <div className="y12-page">
    <div className="y12-ambient y12-ambient-one"/><div className="y12-ambient y12-ambient-two"/>
    <header className="y12-hero">
      <div><div className="y12-kicker"><span className="y12-pulse"/> EXECUTION SYSTEM <span className="y12-kicker-line"/> MÉTODO 12 SEMANAS</div><h2>12 WEEK <span>COMMAND</span></h2><p>Um ciclo. Doze semanas. Foco absoluto na execução.</p></div>
      <div className="y12-hero-right"><div className="y12-cycle-label">CICLO ATIVO <span>● ONLINE</span></div><strong>{plan.cycle?.name || 'Meu ciclo de 12 semanas'}</strong><small>{formatDate(cycleStart)} — {formatDate(cycleEnd)}</small><button className="y12-outline-btn" onClick={() => { const name = window.prompt('Nome do ciclo:', plan.cycle?.name || 'Meu ciclo'); if (name?.trim()) update({ ...plan, cycle: { ...plan.cycle, name: name.trim() } }); }}>✎ Editar ciclo</button></div>
    </header>

    <nav className="y12-tabs">{[['overview','◫','Visão geral'],['goals','◎','Objetivos'],['week','▦','Plano semanal'],['review','↗','Revisão semanal']].map(([id,icon,label]) => <button key={id} className={tab === id ? 'active' : ''} onClick={() => setTab(id)}><span>{icon}</span>{label}</button>)}</nav>

    {tab === 'overview' && <>
      <section className="y12-metrics">
        <article className="y12-metric y12-metric-feature"><div className="y12-metric-top">CICLO EM ANDAMENTO <span>12W / 01</span></div><div className="y12-big-number">{String(currentWeek).padStart(2,'0')}<small> / 12</small></div><div className="y12-metric-bottom"><span>Semana atual do ciclo</span><span>{Math.max(0, 12-currentWeek)} restantes</span></div><div className="y12-progress"><i style={{width:`${Math.min(100,currentWeek/12*100)}%`}}/></div></article>
        <article className="y12-metric"><div className="y12-metric-icon purple">◈</div><span className="y12-metric-caption">EXECUÇÃO GERAL</span><strong>{execution}<small>%</small></strong><div className="y12-mini-track"><i style={{width:`${execution}%`}}/></div><small className="y12-muted">{allDone} de {allActions.length} ações concluídas</small></article>
        <article className="y12-metric"><div className="y12-metric-icon blue">⌁</div><span className="y12-metric-caption">OBJETIVOS ATIVOS</span><strong>{goals.length.toString().padStart(2,'0')}</strong><small className="y12-muted">Resultados que movem o ciclo</small></article>
        <article className="y12-metric"><div className="y12-metric-icon green">◷</div><span className="y12-metric-caption">SCORE DA SEMANA {String(week).padStart(2,'0')}</span><strong>{weeklyScore}<small>%</small></strong><small className="y12-muted">{doneActions}/{totalActions} ações executadas</small></article>
      </section>

      <section className="y12-panel y12-cycle-panel"><div className="y12-section-head"><div><span className="y12-overline">ROADMAP / 12 WEEKS</span><h3>Mapa do ciclo</h3><p>Selecione uma semana para planejar ou revisar sua execução.</p></div><button className="y12-text-btn" onClick={() => setTab('week')}>Abrir planejamento ↗</button></div><div className="y12-week-grid">{Array.from({length:12},(_,i)=>i+1).map((n)=>{const w=plan.weeks?.[n] || {actions:[]};const count=(w.actions||[]).length;const done=(w.actions||[]).filter(a=>a.done).length;const pct=count?Math.round(done/count*100):0;return <button key={n} className={`y12-week-cell ${week===n?'selected':''} ${n===currentWeek?'current':''}`} onClick={()=>{setWeek(n);setTab('week')}}><span>SEMANA</span><b>{String(n).padStart(2,'0')}</b><i><em style={{width:`${pct}%`}}/></i><small>{count?`${done}/${count} ações`:'Planejar'}</small></button>})}</div><div className="y12-legend"><span><i className="done"/> Com execução</span><span><i className="current"/> Semana atual</span><span><i className="empty"/> A planejar</span></div></section>

      <section className="y12-lower-grid"><div className="y12-panel"><div className="y12-section-head"><div><span className="y12-overline">FOCUS AREAS</span><h3>Execução por área</h3></div><button className="y12-text-btn" onClick={()=>setTab('goals')}>Ver objetivos ↗</button></div><div className="y12-area-list">{categoryStats.map(a=><div className="y12-area-row" key={a.id}><div className="y12-area-symbol" style={{color:a.color,background:`${a.color}18`}}>{a.icon}</div><div className="y12-area-info"><div><b>{a.label}</b><small>{a.goals} objetivos · {a.done}/{a.total} ações</small></div><div className="y12-area-track"><i style={{width:`${a.score}%`,background:a.color}}/></div></div><strong>{a.score}%</strong></div>)}</div></div>
      <div className="y12-panel y12-focus-panel"><div className="y12-section-head"><div><span className="y12-overline">NEXT ACTIONS</span><h3>Próximo passo</h3></div><span className="y12-live-tag">WEEK {String(week).padStart(2,'0')}</span></div>{actions.filter(a=>!a.done).slice(0,4).length ? actions.filter(a=>!a.done).slice(0,4).map(a=><div className="y12-next-action" key={a.id}><span className="y12-action-dot"/><div><b>{a.title}</b><small>{AREAS.find(x=>x.id===a.area)?.label || 'Geral'} · {['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][a.day-1]}</small></div></div>) : <div className="y12-empty"><span>✧</span><b>Nenhuma ação pendente</b><small>Adicione ações ao seu plano semanal.</small></div>}<button className="y12-primary-btn" onClick={()=>setTab('week')}>Organizar minha semana <span>→</span></button></div></section>
    </>}

    {tab === 'goals' && <section className="y12-panel y12-content-panel"><div className="y12-section-head"><div><span className="y12-overline">12-WEEK OUTCOMES</span><h3>Objetivos do ciclo</h3><p>Defina resultados específicos e mensuráveis para estas 12 semanas.</p></div><button className="y12-primary-btn" onClick={()=>setShowGoalForm(!showGoalForm)}>＋ Novo objetivo</button></div>
      {showGoalForm && <form className="y12-form" onSubmit={addGoal}><label>Resultado que deseja alcançar<input autoFocus value={goalDraft.title} onChange={e=>setGoalDraft({...goalDraft,title:e.target.value})} placeholder="Ex.: concluir um projeto em React" required/></label><div className="y12-form-row"><label>Área<select value={goalDraft.area} onChange={e=>setGoalDraft({...goalDraft,area:e.target.value})}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label><label>Como medir?<input value={goalDraft.measure} onChange={e=>setGoalDraft({...goalDraft,measure:e.target.value})} placeholder="Ex.: módulos concluídos"/></label><label>Alvo numérico<input type="number" min="1" value={goalDraft.target} onChange={e=>setGoalDraft({...goalDraft,target:e.target.value})}/></label></div><div className="y12-form-actions"><button type="button" className="y12-outline-btn" onClick={()=>setShowGoalForm(false)}>Cancelar</button><button className="y12-primary-btn">Salvar objetivo</button></div></form>}
      {!goals.length ? <div className="y12-empty y12-empty-large"><span>◎</span><b>Seu ciclo começa com clareza.</b><small>Cadastre de 1 a 3 objetivos essenciais para as próximas 12 semanas.</small><button className="y12-primary-btn" onClick={()=>setShowGoalForm(true)}>Criar primeiro objetivo</button></div> : <div className="y12-goal-grid">{goals.map(g=>{const area=AREAS.find(a=>a.id===g.area)||AREAS[0];const linked=allActions.filter(a=>a.goalId===g.id);const done=linked.filter(a=>a.done).length;const pct=linked.length?Math.round(done/linked.length*100):0;return <article className="y12-goal-card" key={g.id}><div className="y12-goal-top"><span style={{color:area.color}}>{area.icon} {area.label}</span><button onClick={()=>deleteGoal(g.id)} title="Excluir objetivo">×</button></div><h4>{g.title}</h4><p>{g.measure || 'Indicador de resultado não definido'} · Alvo: {g.target}</p><div className="y12-goal-progress"><i style={{width:`${pct}%`,background:area.color}}/></div><div className="y12-goal-foot"><span>{done}/{linked.length} ações vinculadas concluídas</span><b>{pct}%</b></div></article>})}</div>}
    </section>}

    {tab === 'week' && <section className="y12-panel y12-content-panel"><div className="y12-section-head"><div><span className="y12-overline">WEEKLY EXECUTION PLAN</span><h3>Plano da semana <span className="y12-week-title-number">{String(week).padStart(2,'0')}</span></h3><p>{formatDate(selectedStart)} — {formatDate(selectedEnd)} · Transforme objetivos em ações concretas.</p></div><button className="y12-primary-btn" onClick={()=>setShowActionForm(!showActionForm)}>＋ Adicionar ação</button></div>
      <div className="y12-week-switch"><button onClick={()=>setWeek(Math.max(1,week-1))} disabled={week===1}>← Semana anterior</button><span>SEMANA {String(week).padStart(2,'0')} / 12</span><button onClick={()=>setWeek(Math.min(12,week+1))} disabled={week===12}>Próxima semana →</button></div>
      <div className="y12-score-strip"><div><span>SCORE DE EXECUÇÃO</span><b>{weeklyScore}%</b></div><div className="y12-score-track"><i style={{width:`${weeklyScore}%`}}/></div><small>{doneActions} de {totalActions} ações concluídas</small></div>
      {showActionForm && <form className="y12-form" onSubmit={addAction}><label>Qual ação precisa ser executada?<input autoFocus value={actionDraft.title} onChange={e=>setActionDraft({...actionDraft,title:e.target.value})} placeholder="Ex.: resolver 20 exercícios de SQL" required/></label><div className="y12-form-row"><label>Área<select value={actionDraft.area} onChange={e=>setActionDraft({...actionDraft,area:e.target.value})}>{AREAS.map(a=><option key={a.id} value={a.id}>{a.label}</option>)}</select></label><label>Objetivo relacionado<select value={actionDraft.goalId} onChange={e=>setActionDraft({...actionDraft,goalId:e.target.value})}><option value="">Sem vínculo</option>{goals.map(g=><option key={g.id} value={g.id}>{g.title}</option>)}</select></label><label>Dia da semana<select value={actionDraft.day} onChange={e=>setActionDraft({...actionDraft,day:e.target.value})}>{['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map((d,i)=><option key={d} value={i+1}>{d}</option>)}</select></label></div><div className="y12-form-actions"><button type="button" className="y12-outline-btn" onClick={()=>setShowActionForm(false)}>Cancelar</button><button className="y12-primary-btn">Adicionar ao plano</button></div></form>}
      <div className="y12-action-list">{actions.length ? actions.slice().sort((a,b)=>a.day-b.day).map(a=><div className={`y12-plan-action ${a.done?'completed':''}`} key={a.id}><button className="y12-check" onClick={()=>toggleAction(a.id)}>{a.done?'✓':''}</button><div className="y12-plan-action-main"><b>{a.title}</b><small>{AREAS.find(x=>x.id===a.area)?.label || 'Geral'}{a.goalId ? ` · ${goals.find(g=>g.id===a.goalId)?.title || ''}` : ''}</small></div><span className="y12-day-chip">{['SEG','TER','QUA','QUI','SEX','SÁB','DOM'][a.day-1]}</span><button className="y12-delete-action" onClick={()=>updateWeek(actions.filter(x=>x.id!==a.id))}>×</button></div>) : <div className="y12-empty"><span>＋</span><b>Semana sem ações planejadas</b><small>Escolha ações que aproximem você dos objetivos do ciclo.</small></div>}</div>
    </section>}

    {tab === 'review' && <section className="y12-panel y12-content-panel"><div className="y12-section-head"><div><span className="y12-overline">WEEKLY REVIEW / REFLECTION</span><h3>Revisão da semana {String(week).padStart(2,'0')}</h3><p>Feche o ciclo semanal aprendendo com a execução.</p></div><span className="y12-review-score">{weeklyScore}% <small>score</small></span></div><div className="y12-week-switch"><button onClick={()=>setWeek(Math.max(1,week-1))} disabled={week===1}>← Anterior</button><span>{formatDate(selectedStart)} — {formatDate(selectedEnd)}</span><button onClick={()=>setWeek(Math.min(12,week+1))} disabled={week===12}>Próxima →</button></div><form className="y12-review-form" onSubmit={saveReview}><label>O que funcionou bem nesta semana?<textarea value={reviewDraft.wins} onChange={e=>setReviewDraft({...reviewDraft,wins:e.target.value})} placeholder="Registre suas conquistas e avanços..." rows="3"/></label><label>Quais obstáculos impediram a execução?<textarea value={reviewDraft.obstacles} onChange={e=>setReviewDraft({...reviewDraft,obstacles:e.target.value})} placeholder="Identifique distrações, dificuldades ou imprevistos..." rows="3"/></label><label>O que você ajustará na próxima semana?<textarea value={reviewDraft.adjustment} onChange={e=>setReviewDraft({...reviewDraft,adjustment:e.target.value})} placeholder="Defina uma mudança prática..." rows="3"/></label><button className="y12-primary-btn">Salvar revisão semanal →</button></form></section>}

    <footer className="y12-footer"><span>12W / EXECUTION PROTOCOL</span><span>Consistência acima de intensidade. Execução acima de intenção.</span><button onClick={startNewCycle}>＋ Encerrar e iniciar novo ciclo</button></footer>
  </div>;
}
