'use client';

import {useEffect,useState} from 'react';
import {ChevronLeft, Download, Printer} from 'lucide-react';
import type {ClassRoom, Result, School,ReportTemplate} from '../lib/model';
import {ReportCard} from './report-card';

export default function ReportPreview({results, classResults, school, room, term, french, draft, busy, onLanguage, onClose, onDownload, loadPhotos,savePhoto}: {
  results: Result[]; classResults: Result[]; school: School; room: ClassRoom; term: number;
  french: boolean; draft: boolean; busy: boolean; onLanguage: () => void; onClose: () => void;
  onDownload: (action: () => Promise<void>) => void;
  loadPhotos?:()=>Promise<Record<string,string>>;
  savePhoto?:(studentId:string,source:string|null)=>Promise<void>;
}) {
  const [template,setTemplate]=useState<ReportTemplate>(school.report_template||'classic');
  const withPhoto=template==='photo';
  const [classMasterName, setClassMasterName] = useState(school.report_class_master_name ?? '');
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [reading, setReading] = useState(0);
  const [error, setError] = useState('');
  const options = {withPhoto,template, photos, classResults, classMasterName};
  useEffect(()=>{if(!withPhoto||!loadPhotos)return;let alive=true;setReading(count=>count+1);loadPhotos().then(data=>{if(alive)setPhotos(data)}).catch(reason=>{if(alive)setError(String(reason.message||reason))}).finally(()=>{if(alive)setReading(count=>count-1)});return()=>{alive=false;setReading(count=>Math.max(0,count-1))}},[withPhoto]);

  async function addPhoto(studentId: string, file?: File) {
    if (!file) return;
    setError('');
    setReading(count => count + 1);
    try {
      if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 10 * 1024 * 1024) throw new Error('Choose a JPG or PNG image under 10 MB.');
      const image = await createImageBitmap(file);
      try {
        const canvas = document.createElement('canvas');
        const ratio = Math.min(1, 480 / Math.max(image.width, image.height));
        canvas.width = Math.max(1, Math.round(image.width * ratio));
        canvas.height = Math.max(1, Math.round(image.height * ratio));
        const context = canvas.getContext('2d');
        if (!context) throw new Error('Photo processing is unavailable.');
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        const source = canvas.toDataURL('image/jpeg', .72);
        if(source.length>180000)throw Error('Choose a smaller photo.');
        await savePhoto?.(studentId,source);
        setPhotos(current => ({...current, [studentId]: source}));
      } finally { image.close(); }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not open this photo.');
    } finally {
      setReading(count => count - 1);
    }
  }

  return (
    <div className="preview-overlay academic-preview">
      <header className="preview-toolbar">
        <div><button className="icon-button" aria-label="Close preview" onClick={onClose}><ChevronLeft size={20}/></button><strong>{room.name} · {results.length} report{results.length === 1 ? '' : 's'}</strong><span className="pill">{draft ? 'Draft' : 'Approved'}</span></div>
        <div>
          <select aria-label="Report card format" value={template} onChange={event => setTemplate(event.target.value as ReportTemplate)}>
            <option value="classic">Classic · without photo</option><option value="photo">Classic · with photo</option><option value="compact">Compact · without photo</option>
          </select>
          <button className="button secondary" onClick={onLanguage}>{french ? 'FR / EN' : 'EN / FR'}</button>
          <button className="button secondary" disabled={reading > 0} onClick={() => window.print()}><Printer size={16}/>Print</button>
          <button className="button primary" disabled={busy || reading > 0} onClick={() => onDownload(async () => {
            const {downloadReports} = await import('../lib/pdf');
            await downloadReports(results, school, room, term, french, draft, options);
          })}><Download size={16}/>Download PDF</button>
        </div>
      </header>
      <div className="academic-photo-tools">
        <label>{french ? 'Professeur principal' : 'Class Master / Mistress'}
          <input type="text" value={classMasterName} onChange={event => setClassMasterName(event.target.value)} placeholder={french ? 'Nom (facultatif)' : 'Name (optional)'}/>
        </label>
      </div>
      {error && <p className="academic-photo-tools" role="alert">{error}</p>}
      <div className="preview-pages">
        {results.map(result => (
          <section className="academic-preview-page" key={result.student.id}>
            {withPhoto && <div className="academic-photo-tools">
              <label>{result.student.name} · JPG or PNG<input type="file" accept="image/jpeg,image/png" disabled={reading>0} onChange={event => {
                void addPhoto(result.student.id, event.currentTarget.files?.[0]);
                event.currentTarget.value = '';
              }}/></label>
              {photos[result.student.id] && <button className="button secondary" disabled={reading > 0} onClick={async()=>{try{await savePhoto?.(result.student.id,null);setPhotos(current => {
                const next = {...current};
                delete next[result.student.id];
                return next;
              })}catch(reason){setError(String((reason as Error).message||reason))}}}>Remove photo</button>}
            </div>}
            <ReportCard result={result} school={school} room={room} term={term} french={french} draft={draft} options={options}/>
          </section>
        ))}
      </div>
    </div>
  );
}
