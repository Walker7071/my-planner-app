import { useEffect, useId, useRef } from 'react';
import { CircleAlert, Pencil, Trash2, X } from 'lucide-react';
import { closeToast, useToast } from '../lib/toast';

export function Button({ primary, quiet, className = '', type = 'button', ...props }) {
  return <button type={type} className={`btn${primary ? ' primary' : ''}${quiet ? ' quiet' : ''} ${className}`} {...props} />;
}

export function IconButton({ label, icon: Icon, className = '', ...props }) {
  return (
    <button type="button" className={`icon-btn ${className}`} aria-label={label} title={label} {...props}>
      <Icon aria-hidden="true" />
    </button>
  );
}

export function RowActions({ onEdit, onDelete, name, deleteLabel = 'Delete' }) {
  return (
    <span className="row-actions">
      {onEdit && <IconButton icon={Pencil} label={`Edit: ${name}`} onClick={onEdit} />}
      <IconButton icon={Trash2} label={`${deleteLabel}: ${name}`} onClick={onDelete} />
    </span>
  );
}

export function PageHead({ title, note, children }) {
  return <header className="page-head"><div><h1>{title}</h1>{note && <p className="muted">{note}</p>}</div>{children && <div className="page-tools">{children}</div>}</header>;
}

/** An icon on a glossy tile in the colour of its tone. */
export const Tile = ({ icon: Icon, tone }) => <span className="tile" data-tone={tone}><Icon aria-hidden="true" /></span>;

/** One card of the page. Everything on it takes the colour of its tone. The body scrolls by itself where the page is as tall as the window. */
export function Panel({ title, icon, tone, action, children, className = '', ...props }) {
  return (
    <section className={`panel ${className}`} data-tone={tone} {...props}>
      {(title || action) && <div className="panel-head">{icon && <Tile icon={icon} />}<h2>{title}</h2>{action}</div>}
      <div className="panel-body">{children}</div>
    </section>
  );
}

export function Empty({ children, action }) {
  return <div className="empty"><p>{children}</p>{action}</div>;
}

/** A row of cards with one figure each. */
export const Stats = ({ children, className = '' }) => <div className={`stats ${className}`}>{children}</div>;

export function Stat({ label, icon, tone, value, unit, note }) {
  return (
    <div className="stat" data-tone={tone}>
      <span className="stat-label">{icon && <Tile icon={icon} />}{label}</span>
      <span className="stat-value">{value}{unit && <small> {unit}</small>}</span>
      {note && <span className="stat-note">{note}</span>}
    </div>
  );
}

/** Progress towards a goal. Without a goal only the value is shown. */
export function Meter({ label, tone, value, goal, unit = '', text }) {
  const share = goal ? Math.min(1, value / goal) : 0;
  return (
    <div className="meter" data-tone={tone}>
      <div className="meter-text"><span>{label}</span><span><b>{text ?? Math.round(value)}</b>{goal ? ` / ${goal}` : ''} {unit}</span></div>
      {goal > 0 && (
        <div className="bar-track" role="progressbar" aria-label={label} aria-valuenow={Math.round(share * 100)} aria-valuemin="0" aria-valuemax="100"><i style={{ width: `${share * 100}%` }} /></div>
      )}
    </div>
  );
}

export function Segmented({ label, value, onChange, options }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

export function Field({ label, hint, as: Tag = 'input', children, wide, ...props }) {
  const id = useId();
  return (
    <div className={wide ? 'field wide' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <Tag id={id} {...props}>{children}</Tag>
      {hint && <small>{hint}</small>}
    </div>
  );
}

/** Text input for numbers that accepts a decimal comma. */
export const NumberField = (props) => <Field inputMode="decimal" pattern="\s*[0-9]+([.,][0-9]+)?\s*" autoComplete="off" {...props} />;

export function Select({ options, ...props }) {
  return <Field as="select" {...props}>{options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</Field>;
}

/** On or off, at once and without a save button. */
export const Switch = ({ label, hint, ...props }) => (
  <label className="switch"><span>{label}{hint && <small>{hint}</small>}</span><input type="checkbox" role="switch" {...props} /></label>
);

/** `bare` leaves out the line with the title and the cross; Escape and a press beside it still close it. */
export function Modal({ title, onClose, children, wide, bare }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  // Ready to type at once: the main field (data-first) gets the focus, not the closing cross.
  useEffect(() => {
    const dialog = ref.current;
    (dialog.querySelector('[data-first]') ?? dialog.querySelector('.panel-head ~ * :is(input, select, textarea, button)'))?.focus();
  }, [title]);
  return (
    <dialog
      ref={ref}
      className={`modal${wide ? ' wide' : ''}${bare ? ' bare' : ''}`}
      aria-label={title}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onMouseDown={(e) => { if (e.target === ref.current) onClose(); }}
    >
      <div className="modal-body">
        {!bare && <div className="panel-head"><h2>{title}</h2><IconButton icon={X} label="Close" onClick={onClose} /></div>}
        {children}
      </div>
    </dialog>
  );
}

export function FormActions({ onCancel, onDelete, deleteLabel = 'Delete', busy, label }) {
  return (
    <div className="form-actions">
      {onDelete && <Button quiet className="apart" onClick={onDelete}><Trash2 />{deleteLabel}</Button>}
      {onCancel && <Button quiet onClick={onCancel}>Cancel</Button>}
      <Button primary type="submit" disabled={busy}>{label ?? 'Save'}</Button>
    </div>
  );
}

export function Toast() {
  const toast = useToast();
  // It may lie on top of something, so the next press anywhere puts away a message that offers no action.
  const passing = toast && !toast.action;
  useEffect(() => {
    if (!passing) return undefined;
    document.addEventListener('pointerdown', closeToast);
    return () => document.removeEventListener('pointerdown', closeToast);
  }, [passing]);
  // Shown as a popover, because an open dialog would otherwise cover it.
  const area = useRef(null);
  const id = toast?.id;
  useEffect(() => {
    if (!id) return undefined;
    const element = area.current;
    element.showPopover();
    return () => element.hidePopover();
  }, [id]);
  return (
    <div role="status"><div ref={area} popover="manual" className="toast-area">
      {toast && (
        <div key={toast.id} className="toast">
          {toast.error && <CircleAlert aria-hidden="true" />}
          <span>{toast.message}</span>
          {toast.action && <button type="button" className="toast-action" onClick={() => { toast.onAction(); closeToast(); }}>{toast.action}</button>}
          <IconButton icon={X} label="Close" onClick={closeToast} />
        </div>
      )}
    </div></div>
  );
}
