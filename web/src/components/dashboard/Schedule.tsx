import { useState, type FormEvent } from 'react';
import { ChevronLeft, ChevronRight, Mail, Phone, Plus } from 'lucide-react';
import { addDays, contactSchema, formatDay, newTask, periodDays, productivity, workspaceClients, type Contact, type Period, type Task, type Workspace } from '@/lib/dashboard/model';

export function ClientContact({ client, contact, busy, save }: {
  client: string; contact?: Contact; busy: boolean; save: (contact: Contact)=>Promise<boolean>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = contactSchema.safeParse({...Object.fromEntries(new FormData(event.currentTarget)), client});
    if (!result.success) return setError('Revisa el correo y el teléfono. Usa números, espacios, +, paréntesis o guiones.');
    if (await save(result.data)) setEditing(false);
    else setError('No se pudo guardar. Conservamos lo que escribiste para que puedas reintentar.');
  }
  return <section className="gx-panel gx-contact">
    <div className="gx-section-heading"><h2>Contacto</h2>
      {!editing && <button onClick={()=>{setEditing(true); setError('');}}>{contact?'Editar':'Agregar contacto'}</button>}
    </div>
    {editing ? <form onSubmit={submit}><fieldset disabled={busy}>
      <label>Persona de contacto<input autoFocus name="name" maxLength={120} defaultValue={contact?.name}/></label>
      <label>Correo<input type="email" name="email" maxLength={254} defaultValue={contact?.email}/></label>
      <label>Teléfono<input type="tel" name="phone" maxLength={35} defaultValue={contact?.phone}/></label>
      <label>Notas<textarea rows={3} name="notes" maxLength={1500} defaultValue={contact?.notes}/></label>
      {error && <p role="alert">{error}</p>}
      <div className="gx-actions"><button className="gx-primary" type="submit">Guardar contacto</button><button type="button" onClick={()=>setEditing(false)}>Cancelar</button></div>
    </fieldset></form> : contact ? <>
      <strong>{contact.name}</strong>
      {contact.email && <a href={'mailto:'+contact.email}><Mail size={16}/>{contact.email}</a>}
      {contact.phone && <a href={'tel:'+contact.phone.replace(/[^+0-9]/g,'')}><Phone size={16}/>{contact.phone}</a>}
      <p>{contact.notes}</p>
    </> : <p className="gx-muted">Añade el nombre, correo y teléfono de tu contacto.</p>}
  </section>;
}

export function Schedule({ data, current, initialClient='', report=false, open }: {
  data: Workspace; current: string; initialClient?: string; report?: boolean; open: (task:Task)=>void;
}) {
  const [client,setClient] = useState(initialClient);
  const [period,setPeriod] = useState<Period>(report?'Semana':'Mes');
  const [anchor,setAnchor] = useState(current);
  const [selected,setSelected] = useState('');
  const days = periodDays(anchor,period);
  const first = days[0], last = days[days.length-1];
  const tasks = data.tasks.filter(t=>!client || t.client===client);
  const deliveries = tasks.filter(t=>t.dueDate>=first && t.dueDate<=last && (!selected || t.dueDate===selected))
    .sort((a,b)=>a.dueDate.localeCompare(b.dueDate));
  const stats = productivity(tasks,days,current);
  const peak = Math.max(1,...stats.daily);
  const counts = new Map<string,number>();
  for (const task of tasks) if (task.dueDate) counts.set(task.dueDate,(counts.get(task.dueDate)??0)+1);
  const label = period==='Mes' ? formatDay(first,{month:'long',year:'numeric'}) : formatDay(first)+' – '+formatDay(last,{day:'numeric',month:'short',year:'numeric'});
  function jump(day:string) { setAnchor(day); setSelected(''); }
  return <section className="gx-schedule">
    <div className="gx-page-heading"><div><h1>{report?'Productividad':'Entregas'}</h1>
      <p>{report?'Tareas completadas y cumplimiento de entregas.':'Tareas organizadas por fecha de entrega.'}</p></div>
      <select aria-label="Filtrar por cliente" value={client} onChange={e=>setClient(e.target.value)}>
        <option value="">Todos los clientes</option>{workspaceClients(data).map(name=><option key={name}>{name}</option>)}
      </select>
    </div>
    <div className="gx-period">
      <div><button aria-label="Periodo anterior" onClick={()=>jump(addDays(first,-1))}><ChevronLeft size={18}/></button>
        <h2 aria-live="polite">{label.charAt(0).toUpperCase()+label.slice(1)}</h2>
        <button aria-label="Periodo siguiente" onClick={()=>jump(addDays(last,1))}><ChevronRight size={18}/></button></div>
      <div><button onClick={()=>jump(current)}>Hoy</button>
        {(['Semana','Mes'] as const).map(p=><button key={p} aria-pressed={period===p} onClick={()=>{setPeriod(p);jump(selected || (days.includes(current)?current:anchor));}}>{p}</button>)}</div>
    </div>
    {report ? <>
      <div className="gx-panel gx-chart"><strong>{stats.completed}</strong> {stats.completed===1?'tarea completada':'tareas completadas'}
        <div className="gx-bars" role="group" tabIndex={0} aria-label="Tareas completadas por día">{days.map((d,i)=><div key={d} title={formatDay(d)+' · '+stats.daily[i]} aria-label={formatDay(d)+' · '+stats.daily[i]+' completadas'}>
          <b>{stats.daily[i]||''}</b><i style={{height:100*stats.daily[i]/peak+'px'}}/>
          <small>{period==='Semana'?formatDay(d,{weekday:'short'}):i%5===0?i+1:''}</small>
        </div>)}</div>
        <p>{period==='Mes' && 'Desliza el gráfico para recorrer el mes. '}Por fecha de cierre en Ciudad de México. Solo se incluyen tareas que siguen hechas y tienen fecha de cierre.</p>
      </div>
      <section className="gx-panel gx-compliance"><h2>Entregas del periodo</h2>
        {Object.entries({'A tiempo':stats.onTime,'Con retraso':stats.late,'Vencidas sin terminar':stats.overdue,'Pendientes en plazo':stats.pending,'Hechas sin fecha de cierre':stats.unknown}).map(([name,n])=><div key={name}><span>{name}</span><strong>{n}</strong></div>)}
      </section>
    </> : <div className="gx-agenda">
      <div className="gx-panel gx-dates">
        {['Lu','Ma','Mi','Ju','Vi','Sá','Do'].map(d=><small key={d}>{d}</small>)}
        {days.map((d,i)=><button key={d} style={i===0?{gridColumnStart:(new Date(d+'T12:00Z').getUTCDay()||7)}:undefined}
          aria-current={d===current?'date':undefined} aria-pressed={selected===d}
          aria-label={formatDay(d)+' · '+(counts.get(d)||0)+' entregas'}
          onClick={()=>setSelected(selected===d?'':d)}>{Number(d.slice(-2))}<small>{counts.get(d)||''}</small></button>)}
      </div>
      <section className="gx-panel gx-due">
        <div className="gx-section-heading"><h2>{selected?formatDay(selected):'Agenda'} · {deliveries.length}</h2>
          <button className="gx-primary" onClick={()=>open({...newTask(),client,dueDate:selected||(days.includes(current)?current:first)})}><Plus size={16}/>Nueva entrega</button></div>
        {selected&&<button className="gx-link" onClick={()=>setSelected('')}>Ver todo el periodo</button>}
        {!deliveries.length&&<p className="gx-muted">Sin entregas para estas fechas.</p>}
        {deliveries.map(t=><button className="gx-due-row" key={t.id} onClick={()=>open(t)}>
          <time dateTime={t.dueDate}>{formatDay(t.dueDate)}</time><span><small>{[t.client || 'Por organizar',data.projects.find(p=>p.id===t.project)?.name].filter(Boolean).join(' · ')}</small><strong>{t.title}</strong></span>
          {t.status!=='Hecho'&&t.dueDate<current?<b>Vencida</b>:<small>{t.status}</small>}
        </button>)}
      </section>
    </div>}
  </section>;
}
