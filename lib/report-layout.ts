import {appreciation, rank, mean, type ClassRoom, type Result, type School, type ReportTemplate} from './model.ts';

export const reportPage = {width: 595.28, height: 841.89};
export type ReportOptions = {
  withPhoto?: boolean;
  template?: ReportTemplate;
  photos?: Readonly<Record<string, string>>;
  classResults?: readonly Result[];
  classMasterName?: string;
  rankingGroup?: string;
  period?: 'term'|'first'|'second';
  preEvaluations?: Readonly<Record<string,Readonly<Record<string,readonly [number|null,number|null]>>>>;
};
export type ReportElement =
  | {kind: 'text'; x: number; y: number; width: number; size: number; value: string; bold: boolean; align: 'left' | 'center' | 'right'; color?:string}
  | {kind: 'box'; x: number; y: number; width: number; height: number; fill?:string; stroke?:string; strokeWidth?:number}
  | {kind: 'image'; x: number; y: number; width: number; height: number; source: string};

export function reportLayout(result: Result, school: School, room: ClassRoom, term: number, french: boolean, draft: boolean, options: ReportOptions = {}) {
  const elements: ReportElement[] = [];
  const t = (en: string, fr: string) => french ? fr : en;
  const score = (value: number | null | undefined) => value == null ? '' : value.toFixed(2);
  const text = (value: string, x: number, y: number, width: number, size: number, bold = false, align: 'left' | 'center' | 'right' = 'left') =>
    elements.push({kind: 'text', value, x, y, width, size, bold, align});
  const box = (x: number, y: number, width: number, height: number) => elements.push({kind: 'box', x, y, width, height,strokeWidth:.45});
  const image = (source: string, x: number, y: number, width: number, height: number) => elements.push({kind: 'image', source, x, y, width, height});
  const cell = (value: string, x: number, y: number, width: number, height: number, size = 8, bold = false, align: 'left' | 'center' | 'right' = 'center') => {
    box(x, y, width, height);
    text(value, x + 4, y + height / 2 + size * .32, width - 8, size, bold, align);
  };
  const left = 21, width = reportPage.width - left * 2;
  const right = left + width;
  const seq = term * 2 - 1;
  const detailed=options.template==='evaluation'||options.template==='progress';
  const period=detailed?(options.period||'term'):'term';
  const individual=period!=='term',second=period==='second';
  const selectedSequence=seq+(second?1:0);
  const selectedAverage=individual?(second?result.seq2:result.seq1):result.average;
  const ordinals = ['FIRST', 'SECOND', 'THIRD'];
  const title = individual?t(`SEQUENCE ${selectedSequence} ACADEMIC REPORT`,`BULLETIN DE LA SÉQUENCE ${selectedSequence}`):t(`${ordinals[term - 1]} TERM ACADEMIC REPORT`, `BULLETIN DU ${['PREMIER', 'DEUXIÈME', 'TROISIÈME'][term - 1]} TRIMESTRE`);

  const letterhead = (lines: string[], x: number) => lines.forEach((line, i) =>
    text(line, x, 36 + i * 11, 180, i === 1 ? 7.5 : 8, i !== 1, 'center'));
  letterhead(['REPUBLIC OF CAMEROON', 'Peace - Work - Fatherland', 'MINISTRY OF SECONDARY EDUCATION'], left);
  letterhead(['RÉPUBLIQUE DU CAMEROUN', 'Paix - Travail - Patrie', 'MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES'], right - 180);
  const logoOffset = school.logo_data ? 23 : 0;
  if (school.logo_data) image(school.logo_data, reportPage.width / 2 - 35, 37, 70, 70);
  const contentStart = elements.length;
  text(school.name.toUpperCase(), left + 50, 97, width - 100, 14, true, 'center');
  text(school.address, left + 50, 111, width - 100, 8.5, false, 'center');
  cell(`${title} - ${school.year}`, left + 60, 121, width - 120, 21, 10, true);

  const compact = options.template==='compact'||options.template==='executive';
  const withPhoto=options.template==='photo'||(!options.template&&!!options.withPhoto);
  const contact=[school.report_email,school.report_phone].filter(Boolean).join('    ·    ');
  if(contact)text(contact,left,152,width,8,false,'center');
  if(draft)text(t('DRAFT - NOT APPROVED', 'BROUILLON - NON VALIDÉ'),left,contact?162:154,width,8,true,'center');
  const identityTop = contact ? 169 : 162;
  const classX = right - (withPhoto ? 178 : 134);
  const identityWidth = classX - left - 10;
  text(`${t('Admission No.', 'Matricule')}: ${result.student.code}`, left, identityTop + 10, identityWidth, 9);
  text(`${t('Name', 'Nom')}: ${result.student.name.toUpperCase()}`, left, identityTop + 25, identityWidth, 10.5, true);
  cell(`${t('Class', 'Classe')}: ${room.name}`, classX, identityTop, 118, 19, 8.5, true);
  cell(`${t('No. on Roll', 'Effectif')}: ${result.size}`, classX, identityTop + 19, 118, 19, 8.5, true);
  if(options.rankingGroup)text(`${t('Ranking group','Groupe de classement')}: ${options.rankingGroup}`,left,identityTop+40,identityWidth,8);
  if (withPhoto) {
    const portrait = options.photos?.[result.student.id];
    box(right - 49, identityTop - 3, 49, 55);
    if (portrait) image(portrait, right - 48, identityTop - 2, 47, 53);
    else text(t('Student photo', 'Photo élève'), right - 47, identityTop + 27, 45, 7, false, 'center');
  }

  const tableTop = (withPhoto ? 242 : 230)+(contact?7:0);
  text(`${t('Class Master / Mistress', 'Professeur principal')}: ${options.classMasterName?.trim() || '-'}`, left, tableTop - 8, school.report_principal?width*.63:width, 9.5, true);
  if(school.report_principal)text(`${t('Principal','Chef d’établissement')}: ${school.report_principal}`,left+width*.65,tableTop-8,width*.35,8.5,false,'right');
  const widths=individual?[212,35,65,65,60,55,width-492]:detailed?[178,30,45,45,45,45,51,50,width-489]:[212,35,46,46,46,46,54,width-485];
  const columns=[left];for(const w of widths)columns.push(columns[columns.length-1]+w);
  const grid = (label: string, col: number, span: number, y: number, height: number, size = 8, bold = false, align: 'left' | 'center' | 'right' = 'center') =>
    cell(label, columns[col], y, columns[col + span] - columns[col], height, size, bold, align);
  grid(t('Subject / Teacher', 'Matière / Enseignant'), 0, 1, tableTop, 29, 8.5, true);
  grid('Coef.', 1, 1, tableTop, 29, 8, true);
  if(individual){[t('Pre-eval. /20','Pré-éval. /20'),t('Exam /20','Examen /20'),t('Average /20','Moy. /20'),t('Points','Points'),t('Remark','Appréciation')].forEach((label,i)=>grid(label,i+2,1,tableTop,29,8,true));}
  else{
   grid(`${seq} ${t('Seq.', 'Séq.')}`, 2, 2, tableTop, 14, 8.5, true);
   grid(`${seq + 1} ${t('Seq.', 'Séq.')}`, 4, 2, tableTop, 14, 8.5, true);
   [2,3,4,5].forEach(col=>grid(detailed?(col%2?t('Exam /20','Exam. /20'):t('Pre-eval. /20','Pré-éval. /20')):(col%2?'M × C':t('Mks/20','Notes/20')),col,1,tableTop+14,15,7.5,true));
   grid(detailed?t('TERM AVG. /20','MOY. TRIM. /20'):t('TERM AVE. × COEF.','MOY. × COEF.'),6,1,tableTop,29,7.5,true);
   if(detailed)grid(t('POINTS','POINTS'),7,1,tableTop,29,8,true);
   grid(t('REMARK','APPRÉCIATION'),detailed?8:7,1,tableTop,29,8,true);
  }
  const marksBottom = 586;
  const rowHeight = Math.min(compact?18:options.template==='modern'?27:26, (marksBottom - tableTop - 29) / Math.max(1, result.rows.length));
  const rowSize = Math.min(8.5, rowHeight * .73);
  let y = tableTop + 29;
  for (const row of result.rows) {
    grid('', 0, 1, y, rowHeight);
    const subjectWidth=widths[0];
    text(row.name, left + 4, y + rowHeight / 2 + rowSize * .32, subjectWidth*.55-7, rowSize, false);
    text(row.teacher, left + subjectWidth*.55, y + rowHeight / 2 + rowSize * .32, subjectWidth*.45-4, rowSize * .9, false, 'right');
    const mark=individual?(second?row.seq2:row.seq1):row.average;
    const pre1=row.pre1??options.preEvaluations?.[result.student.id]?.[row.subject_id]?.[0],pre2=row.pre2??options.preEvaluations?.[result.student.id]?.[row.subject_id]?.[1];
    const raw1=row.rawSeq1===undefined?row.seq1:row.rawSeq1,raw2=row.rawSeq2===undefined?row.seq2:row.rawSeq2;
    const remark=row.exempt?t('Exempt','Dispensé'):mark==null?'':appreciation(mark,french,school.remark_ranges);
    const coefficient=mark==null?'':String(row.coefficient);
    const values = individual?[coefficient,score(second?pre2:pre1),score(second?raw2:raw1),score(mark),score(mark==null?null:mark*row.coefficient),remark]:detailed?[coefficient,score(pre1),score(raw1),score(pre2),score(raw2),score(row.average),score(row.average==null?null:row.points),remark]:[
      coefficient, score(row.seq1), score(row.seq1 == null ? null : row.seq1 * row.coefficient),
      score(row.seq2), score(row.seq2 == null ? null : row.seq2 * row.coefficient),
      score(row.average == null ? null : row.points),
      remark,
    ];
    values.forEach((value, index) => grid(value, index + 1, 1, y, rowHeight, rowSize));
    y += rowHeight;
  }
  const sectionGap = compact?8:12;
  const weighted = (key: 'seq1' | 'seq2') => result.rows.reduce((sum, row) => sum + (row[key] ?? 0) * row.coefficient, 0);
  const outcome = selectedAverage == null ? '' : selectedAverage >= 10 ? t('PASSED', 'ADMIS') : t('BELOW PASS', 'INSUFFISANT');
  const coef=individual?result.rows.filter(row=>(second?row.seq2:row.seq1)!=null).reduce((sum,row)=>sum+row.coefficient,0):result.totalCoef;
  const total=[t('TOTAL','TOTAL'),coef?String(coef):''];
  const totals=individual?[...total,'','',score(selectedAverage),score(selectedAverage==null?null:weighted(second?'seq2':'seq1')),outcome]:detailed?[...total,'','','','',score(result.average),score(result.average==null?null:result.totalPoints),outcome]:[...total,'',score(result.seq1 == null ? null : weighted('seq1')),'',score(result.seq2 == null ? null : weighted('seq2')),score(result.average == null ? null : result.totalPoints),outcome];
  totals
    .forEach((value, col) => grid(value, col, 1, y, 20, 9, true));
  y += 20 + sectionGap;
  box(left,y,width,24);
  text(individual?t('Overall sequence average','Moyenne générale de séquence'):t('Overall term average','Moyenne générale du trimestre'),left+10,y+15,width-130,10.5);
  if(selectedAverage!=null){text(score(selectedAverage),right-110,y+16,69,13,true,'right');text('/ 20',right-35,y+16,25,9,false,'right');}
  y += 24 + sectionGap;

  const gutter = 6;
  const sectionWidth = individual ? (width - gutter) * .35 : (width - gutter * 3) / 4;
  const headingHeight = compact?15:17;
  const resultRowHeight = compact?15:17;
  const summaryBodyHeight = resultRowHeight * 4;
  const disciplineRowHeight = summaryBodyHeight / 3;
  cell(t('Discipline / Conduct', 'Discipline / Conduite'), left, y, sectionWidth, headingHeight, 9, true);
  [`${t('Absences (hours)', 'Absences (heures)')}: ${result.remark.absences}`, `${t('Lateness', 'Retards')}: ${result.remark.lateness}`, `${t('Conduct', 'Conduite')}: ${result.remark.conduct || '-'}`]
    .forEach((value, i) => cell(value, left, y + headingHeight + i * disciplineRowHeight, sectionWidth, disciplineRowHeight, 9, false, 'left'));
  const peers = options.classResults?.length === result.size ? options.classResults : undefined;
  if(individual){
    const group=peers??(result.size===1?[result]:undefined);
    const rawAverage=(student:Result,kind:'pre'|'exam')=>{
      let points=0,coefficients=0;
      for(const row of student.rows){
        const value=kind==='pre'
          ? (second?row.pre2:row.pre1)??options.preEvaluations?.[student.student.id]?.[row.subject_id]?.[second?1:0]
          : second?(row.rawSeq2===undefined?row.seq2:row.rawSeq2):(row.rawSeq1===undefined?row.seq1:row.rawSeq1);
        if(value!=null){points+=value*row.coefficient;coefficients+=row.coefficient;}
      }
      return coefficients?points/coefficients:null;
    };
    const overall=(student:Result)=>second?student.seq2:student.seq1;
    const x=left+sectionWidth+gutter, summaryWidth=width-sectionWidth-gutter;
    const valueWidth=summaryWidth*.22,labelWidth=summaryWidth-valueWidth*2;
    cell(t(`Sequence ${selectedSequence} results`,`Résultats de la séquence ${selectedSequence}`),x,y,summaryWidth,headingHeight,9,true);
    const entries:{label:string;average:(student:Result)=>number|null}[]=[
      {label:t(`Pre-evaluation ${selectedSequence}`,`Pré-évaluation ${selectedSequence}`),average:student=>rawAverage(student,'pre')},
      {label:t(`Sequence ${selectedSequence} exam`,`Examen de la séquence ${selectedSequence}`),average:student=>rawAverage(student,'exam')},
      {label:t('Overall sequence result','Résultat général de la séquence'),average:overall},
    ];
    ['',t('AVERAGE','MOYENNE'),t('RANK','RANG')].forEach((label,i)=>cell(label,x+(i===0?0:labelWidth+(i-1)*valueWidth),y+headingHeight,i===0?labelWidth:valueWidth,resultRowHeight,8.5,true));
    entries.forEach(({label,average},i)=>{
      const top=y+headingHeight+(i+1)*resultRowHeight;
      const value=average(result);
      const scores=group?.flatMap(student=>{const mark=average(student);return mark==null?[]:[mark]});
      const position=value!=null&&scores?.length?String(rank(scores,value)):'';
      cell(label,x,top,labelWidth,resultRowHeight,8.5,i===2,'left');
      cell(score(value),x+labelWidth,top,valueWidth,resultRowHeight,8.5,i===2);
      cell(position,x+labelWidth+valueWidth,top,valueWidth,resultRowHeight,i===2?9.5:8.5,true);
    });
  }else for (let trm = 1; trm <= 3; trm++) {
    const x = left + (sectionWidth + gutter) * trm;
    const active = trm === term;
    cell(t(`Term ${trm} results`, `Résultats du trimestre ${trm}`), x, y, sectionWidth, headingHeight, 9, true);
    const valueWidth = sectionWidth * .28, labelWidth = sectionWidth - valueWidth * 2;
    const entries: [string, string, string][] = [
      ['', t('AVE.', 'MOY.'), t('RANK', 'RANG')],
      [`${t('Seq.', 'Séq.')} ${trm * 2 - 1}`, active ? score(result.seq1) : '-', active && peers && result.seq1 != null ? String(rank(peers.flatMap(p => p.seq1 == null ? [] : [p.seq1]), result.seq1)) : ''],
      [`${t('Seq.', 'Séq.')} ${trm * 2}`, active ? score(result.seq2) : '-', active && peers && result.seq2 != null ? String(rank(peers.flatMap(p => p.seq2 == null ? [] : [p.seq2]), result.seq2)) : ''],
      [t('Term', 'Trimestre'), score(active ? result.average : result.termAverages?.[trm - 1]), active && result.position ? String(result.position) : ''],
    ];
    entries.forEach(([label, average, position], i) => {
      const top = y + headingHeight + i * resultRowHeight;
      cell(label, x, top, labelWidth, resultRowHeight, 8.5, !i, 'left');
      cell(average, x + labelWidth, top, valueWidth, resultRowHeight, 8.5, !i);
      cell(position, x + labelWidth + valueWidth, top, valueWidth, resultRowHeight, i===3?9.5:8.5, true);
    });
  }
  y += headingHeight + summaryBodyHeight + sectionGap;
  const averages = (individual&&result.size===1?(peers??[result]):peers)?.flatMap(peer => {const value=individual?(second?peer.seq2:peer.seq1):peer.average;return value==null?[]:[value];});
  const stats = [
    `${t('Class average', 'Moyenne de classe')}: ${score(mean(averages ?? []))}`,
    `${t('Highest', 'Maximum')}: ${score(averages?.length ? Math.max(...averages) : undefined)}`,
    `${t('Lowest', 'Minimum')}: ${score(averages?.length ? Math.min(...averages) : undefined)}`,
  ];
  if (!individual && term === 3) stats.push(`${t('Annual average / rank', 'Moy. annuelle / rang')}: ${score(result.annualAverage)} / ${result.annualPosition ?? '-'}`);
  stats.forEach((value, i) => cell(value, left + width * i / stats.length, y, width / stats.length, 20, 9, true));
  return elements.map((element,index)=>index < contentStart ? element : {...element,y:element.y+logoOffset});
}
