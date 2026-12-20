import {PDFDocument, rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {regularReportFont,boldReportFont} from './report-font-data.ts';
import type {Result, School, ClassRoom} from './model.ts';
import {saveBlob} from './excel.ts';
import {reportLayout, reportPage, type ReportOptions} from './report-layout.ts';

export type ReportBatch={results:Result[];school:School;room:ClassRoom;term:number;french:boolean;draft?:boolean;options?:ReportOptions};
export async function downloadReportBatches(batches:ReportBatch[],filename:string) {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  const regular = await doc.embedFont(regularReportFont,{subset:true});
  const bold = await doc.embedFont(boldReportFont,{subset:true});
  const ink = rgb(.09, .09, .09);
  const color=(hex?:string)=>hex?rgb(parseInt(hex.slice(1,3),16)/255,parseInt(hex.slice(3,5),16)/255,parseInt(hex.slice(5,7),16)/255):ink;
  const images = new Map<string, Awaited<ReturnType<typeof doc.embedPng>>>();
  for(const {results,school,room,term,french,draft=false,options={}} of batches)for (const result of results) {
    const page = doc.addPage([reportPage.width, reportPage.height]);
    for (const item of reportLayout(result, school, room, term, french, draft, {...options, classResults: options.classResults ?? results})) {
      if (item.kind === 'box') {
        page.drawRectangle({x: item.x, y: reportPage.height - item.y - item.height, width: item.width, height: item.height, borderWidth:item.strokeWidth??.55, borderColor:color(item.stroke),...(item.fill?{color:color(item.fill)}:{})});
      } else if (item.kind === 'text') {
        if (!item.value) continue;
        const font = item.bold ? bold : regular;
        const value = Array.from(item.value.replace(/\s+/g, ' '), character => {
          try { font.encodeText(character); return character; } catch { return '-'; }
        }).join('');
        const size = Math.min(item.size, item.width / font.widthOfTextAtSize(value, 1));
        const width = font.widthOfTextAtSize(value, size);
        const offset = item.align === 'center' ? (item.width - width) / 2 : item.align === 'right' ? item.width - width : 0;
        page.drawText(value, {x: item.x + offset, y: reportPage.height - item.y, size, font, color:color(item.color)});
      } else {
        let embedded = images.get(item.source);
        if (!embedded) {
          embedded = await (item.source.startsWith('data:image/png') ? doc.embedPng(item.source) : doc.embedJpg(item.source)).catch(() => undefined);
          if (!embedded) continue;
          images.set(item.source, embedded);
        }
        const fitted = embedded.scaleToFit(item.width, item.height);
        page.drawImage(embedded, {...fitted, x: item.x + (item.width - fitted.width) / 2, y: reportPage.height - item.y - (item.height + fitted.height) / 2});
      }
    }
  }
  saveBlob(new Blob([await doc.save() as Uint8Array<ArrayBuffer>], {type: 'application/pdf'}), filename);
}
export async function downloadReports(results: Result[], school: School, room: ClassRoom, term: number, french: boolean, draft = false, options: ReportOptions = {}) {
 await downloadReportBatches([{results,school,room,term,french,draft,options}],`${room.name}-Term-${term}-${options.period&&options.period!=='term'?options.period+'-Sequence-':''}${french?'FR':'EN'}${options.withPhoto?'-Photo':''}${draft?'-DRAFT':''}.pdf`);
}
