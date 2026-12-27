import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MODULES } from '../lib/modules';
import { ActivityForm, TaskForm, WeightForm } from './forms';
import { ExamForm } from './studyForms';
import { Modal, Tile } from './ui';

const KINDS = [
  { module: 'plan', label: 'Task', form: TaskForm },
  { module: 'body', label: 'Weight', form: WeightForm },
  { module: 'study', label: 'Exam or test', form: ExamForm },
  { module: 'gym', label: 'Gym workout' },
  { module: 'run', label: 'Run or other activity', form: ActivityForm },
];

export default function QuickAdd({ onClose }) {
  const navigate = useNavigate();
  const [kind, setKind] = useState(null);
  const choose = (k) => {
    if (k.form) return setKind(k);
    navigate('/training?new=1');
    return onClose();
  };
  const Form = kind?.form;
  return (
    <Modal title={kind ? kind.label : 'What do you want to add?'} onClose={onClose}>
      {Form ? <Form onDone={onClose} /> : (
        <div className="choices">
          {KINDS.map((k) => <button key={k.module} type="button" data-tone={MODULES[k.module].tone} onClick={() => choose(k)}><Tile icon={MODULES[k.module].icon} />{k.label}</button>)}
        </div>
      )}
    </Modal>
  );
}
