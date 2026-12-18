import {saveBlob} from './excel';

export type AcademicData = {
  deadlines: {sequence:number; closes_at:string}[];
  templates: {id:string;name:string;subjects:{name:string;coefficient:number;teacher_id:string}[]}[];
  history: {id:string;learner_id:string;name:string;code:string;year:string;class_name:string;level:string;section:string;withdrawn:boolean;annual_average:number|null}[];
};
export const academicHeaders=['Type','Class','Level','Section','Subject','Coefficient','Teacher email','Teacher name','Temporary password'];
export async function academicTemplate(){
  const {default:ExcelJS}=await import('exceljs');
  const workbook=new ExcelJS.Workbook(), sheet=workbook.addWorksheet('Academic setup');
  sheet.addRow(academicHeaders);
  sheet.getRow(1).font={bold:true};
  sheet.columns.forEach(column=>{column.width=23});
  saveBlob(new Blob([await workbook.xlsx.writeBuffer() as ArrayBuffer]),'academic-setup.xlsx');
}
export async function readAcademicRows(file:File){
  const {default:ExcelJS}=await import('exceljs');
  const workbook=new ExcelJS.Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const sheet=workbook.worksheets[0];
  if(!sheet||academicHeaders.some((header,index)=>sheet.getRow(1).getCell(index+1).value!==header))throw Error('Use the academic setup template.');
  const rows:string[][]=[];
  sheet.eachRow((row,index)=>{
    if(index===1)return;
    const values=academicHeaders.map((_,i)=>{
      const value=row.getCell(i+1).value;
      if(value!==null&&typeof value!=='string'&&typeof value!=='number')throw Error(`Row ${index}: use plain values, not formulas.`);
      return String(value??'').trim();
    });
    if(values.some(Boolean))rows.push(values);
  });
  if(!rows.length||rows.length>500)throw Error('Import 1–500 rows.');
  return rows;
}
