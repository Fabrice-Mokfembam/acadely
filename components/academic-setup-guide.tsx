import {Info} from 'lucide-react';

export default function AcademicSetupGuide({tab,french}:{tab:'structure'|'classes'|'subjects'|'tools';french:boolean}){
 const t=(en:string,fr:string)=>french?fr:en;
 const guides={
  structure:{
   title:t('Choose how your school assesses students','Choisissez le mode d’évaluation de votre école'),
   body:<><p><strong>{t('Standard','Standard')}</strong> — {t('Six sequences per year, two per term. Each sequence has one mark out of 20.','Six séquences par an, deux par trimestre. Chaque séquence a une note sur 20.')}</p><p><strong>{t('Pre-evaluation','Pré-évaluation')}</strong> — {t('Each sequence includes a pre-evaluation and an exam, each worth 50%. Two sequence results form the term average.','Chaque séquence comprend une pré-évaluation et un examen, chacun comptant pour 50 %. Deux résultats de séquence forment la moyenne trimestrielle.')}</p></>
  },
  classes:{
   title:t('Set up your classes','Configurez vos classes'),
   body:<p>{t('Choose the subsystem, create the class level and select General, Commercial or Technical. For technical classes, choose the appropriate trade.','Choisissez le sous-système, créez le niveau et sélectionnez Général, Commercial ou Technique. Pour une classe technique, choisissez la spécialité.')}</p>
  },
  subjects:{
   title:t('Configure subjects and teachers','Configurez les matières et les enseignants'),
   body:<p>{t('Select a class, add its subjects and coefficients, then assign the teachers. You can assign more than one teacher to a subject and choose a class master or mistress.','Sélectionnez une classe, ajoutez ses matières et coefficients, puis affectez les enseignants. Vous pouvez affecter plusieurs enseignants à une matière et choisir un professeur principal.')}</p>
  },
  tools:{
   title:t('Manage your academic records','Gérez vos dossiers scolaires'),
   body:<p>{t('Use these tools to import records in bulk, reuse subject lists, transfer students and manage progression between academic years.','Utilisez ces outils pour importer les données en masse, réutiliser les listes de matières, transférer les élèves et gérer leur passage d’une année à l’autre.')}</p>
  }
 };
 const guide=guides[tab];
 return <aside className="academic-setup-guide" aria-label={guide.title} style={{display:'flex',alignItems:'flex-start',gap:12,padding:'16px 18px',marginBottom:20,border:'1px solid #dbe8fa',borderRadius:10,backgroundColor:'#f1f7ff',color:'#254571',fontSize:13,lineHeight:1.65}}><Info size={19} aria-hidden="true" style={{flexShrink:0,marginTop:2,color:'#4775b6'}}/><div style={{minWidth:0,display:'grid',gap:5}}><strong style={{fontSize:13,fontWeight:650}}>{guide.title}</strong>{guide.body}</div></aside>
}
