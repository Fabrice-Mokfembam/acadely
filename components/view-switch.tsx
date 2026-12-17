import {LayoutGrid, List} from 'lucide-react';

export type ListView = 'cards' | 'table';

export default function ViewSwitch({label, view, onChange}: {
  label: string;
  view: ListView;
  onChange: (view: ListView) => void;
}) {
  return (
    <div className="teacher-view-switch" role="group" aria-label={label}>
      <button type="button" className="icon-button" aria-pressed={view === 'table'} onClick={() => onChange('table')}><List size={15}/>Table</button>
      <button type="button" className="icon-button" aria-pressed={view === 'cards'} onClick={() => onChange('cards')}><LayoutGrid size={15}/>Cards</button>
    </div>
  );
}
