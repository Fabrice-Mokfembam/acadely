import type {ReportTemplate} from './model.ts';
export const reportTemplates:{id:ReportTemplate;label:string}[]=[
 {id:'classic',label:'Classic · without photo'},
 {id:'photo',label:'Classic · with photo'},
 {id:'compact',label:'Compact · without photo'},
 {id:'modern',label:'Modern · term report'},
 {id:'executive',label:'Executive · term report'},
 {id:'evaluation',label:'Evaluation · pre-evaluation and sequence'},
 {id:'progress',label:'Progress · pre-evaluation and sequence'},
];
export const isEvaluationTemplate=(template?:ReportTemplate)=>template==='evaluation'||template==='progress';
