import type {ReportTemplate} from './model.ts';
export const reportTemplates:{id:ReportTemplate;label:string}[]=[
 {id:'classic',label:'Classic Standard'},
 {id:'photo',label:'Classic With Photo'},
 {id:'compact',label:'Classic Compact'},
 {id:'modern',label:'Classic Standard (spacious)'},
 {id:'executive',label:'Classic Standard (refined)'},
 {id:'evaluation',label:'Classic Detailed · four marks'},
 {id:'progress',label:'Classic Sequence Report'},
];
export const isEvaluationTemplate=(template?:ReportTemplate)=>template==='evaluation'||template==='progress';
