import {appreciation, rank, type ClassRoom, type Result, type School, type ReportTemplate} from './model.ts';
import {alternativeReportLayout} from './report-alternatives.ts';

export const reportPage = {width: 595.28, height: 841.89};
export type ReportOptions = {
  withPhoto?: boolean;
  template?: ReportTemplate;
  photos?: Readonly<Record<string, string>>;
  classResults?: readonly Result[];
  classMasterName?: string;
  period?: 'term'|'first'|'second';
  preEvaluations?: Readonly<Record<string,Readonly<Record<string,readonly [number|null,number|null]>>>>;
};
export type ReportElement =
  | {kind: 'text'; x: number; y: number; width: number; size: number; value: string; bold: boolean; align: 'left' | 'center' | 'right'; color?:string}
  | {kind: 'box'; x: number; y: number; width: number; height: number; fill?:string; stroke?:string; strokeWidth?:number}
  | {kind: 'image'; x: number; y: number; width: number; height: number; source: string};

export function reportLayout(result: Result, school: School, room: ClassRoom, term: number, french: boolean, draft: boolean, options: ReportOptions = {}) {
  if(options.template&&['modern','executive','evaluation','progress'].includes(options.template))return alternativeReportLayout(result,school,room,term,french,draft,options);
  const elements: ReportElement[] = [];
  const t = (en: string, fr: string) => french ? fr : en;
  const score = (value: number | null | undefined) => value == null ? '-' : value.toFixed(2);
  const text = (value: string, x: number, y: number, width: number, size: number, bold = false, align: 'left' | 'center' | 'right' = 'left') =>
    elements.push({kind: 'text', value, x, y, width, size, bold, align});
  const box = (x: number, y: number, width: number, height: number) => elements.push({kind: 'box', x, y, width, height});
  const image = (source: string, x: number, y: number, width: number, height: number) => elements.push({kind: 'image', source, x, y, width, height});
  const cell = (value: string, x: number, y: number, width: number, height: number, size = 8, bold = false, align: 'left' | 'center' | 'right' = 'center') => {
    box(x, y, width, height);
    text(value, x + 4, y + height / 2 + size * .32, width - 8, size, bold, align);
  };
  const left = 21, width = reportPage.width - left * 2;
  const right = left + width;
  const seq = term * 2 - 1;
  const ordinals = ['FIRST', 'SECOND', 'THIRD'];
  const title = t(`${ordinals[term - 1]} TERM ACADEMIC REPORT`, `BULLETIN DU ${['PREMIER', 'DEUXIÈME', 'TROISIÈME'][term - 1]} TRIMESTRE`);

  const letterhead = (lines: string[], x: number) => lines.forEach((line, i) =>
    text(line, x, 36 + i * 11, 180, i === 1 ? 7.5 : 8, i !== 1, 'center'));
  letterhead(['REPUBLIC OF CAMEROON', 'Peace - Work - Fatherland', 'MINISTRY OF SECONDARY EDUCATION'], left);
  letterhead(['RÉPUBLIQUE DU CAMEROUN', 'Paix - Travail - Patrie', 'MINISTÈRE DES ENSEIGNEMENTS SECONDAIRES'], right - 180);
  if (school.logo_data) image(school.logo_data, reportPage.width / 2 - 25, 31, 50, 50);
  text(school.name.toUpperCase(), left + 50, 97, width - 100, 14, true, 'center');
  text(school.address, left + 50, 111, width - 100, 8.5, false, 'center');
  cell(`${title} - ${school.year}`, left + 60, 121, width - 120, 21, 10, true);

  const compact = options.template==='compact';
  const withPhoto=options.withPhoto??options.template==='photo';
  const contact=[school.report_email,school.report_phone].filter(Boolean).join('    ·    ');
  if(contact)text(contact,left,152,width,8,false,'center');
  if(draft)text(t('DRAFT - NOT APPROVED', 'BROUILLON - NON VALIDÉ'),left,contact?162:154,width,8,true,'center');
  const identityTop = contact ? 169 : 162;
  const classX = right - (withPhoto ? 178 : 134);
  const identityWidth = classX - left - 10;
  text(`${t('Admission No.', 'Matricule')}: ${result.student.code}`, left, identityTop + 10, identityWidth, 9);
  text(`${t('Name', 'Nom')}: ${result.student.name.toUpperCase()}`, left, identityTop + 25, identityWidth, 10.5, true);
  text(`${t('Born on', 'Né(e) le')}: ${result.student.dob || '-'}`, left, identityTop + 40, identityWidth, 9);
  cell(`${t('Class', 'Classe')}: ${room.name}`, classX, identityTop, 118, 19, 8.5, true);
  cell(`${t('No. on Roll', 'Effectif')}: ${result.size}`, classX, identityTop + 19, 118, 19, 8.5, true);
  if (withPhoto) {
    const portrait = options.photos?.[result.student.id];
    box(right - 49, identityTop - 3, 49, 55);
    if (portrait) image(portrait, right - 48, identityTop - 2, 47, 53);
    else text(t('Student photo', 'Photo élève'), right - 47, identityTop + 27, 45, 7, false, 'center');
  }

  const tableTop = (withPhoto ? 242 : 230)+(contact?7:0);
  text(`${t('Class Master / Mistress', 'Professeur principal')}: ${options.classMasterName?.trim() || '-'}`, left, tableTop - 8, school.report_principal?width*.63:width, 9.5, true);
  if(school.report_principal)text(`${t('Principal','Chef d’établissement')}: ${school.report_principal}`,left+width*.65,tableTop-8,width*.35,8.5,false,'right');
  const columns = [left, left + 212, left + 247, left + 293, left + 339, left + 385, left + 431, left + 485, right];
  const grid = (label: string, col: number, span: number, y: number, height: number, size = 8, bold = false, align: 'left' | 'center' | 'right' = 'center') =>
    cell(label, columns[col], y, columns[col + span] - columns[col], height, size, bold, align);
  grid(t('Subject / Teacher', 'Matière / Enseignant'), 0, 1, tableTop, 29, 8.5, true);
  grid('Coef.', 1, 1, tableTop, 29, 8, true);
  grid(`${seq} ${t('Seq.', 'Séq.')}`, 2, 2, tableTop, 14, 8.5, true);
  grid(`${seq + 1} ${t('Seq.', 'Séq.')}`, 4, 2, tableTop, 14, 8.5, true);
  grid(t('TERM AVE. × COEF.', 'MOY. × COEF.'), 6, 1, tableTop, 29, 7.5, true);
  grid(t('REMARK', 'APPRÉCIATION'), 7, 1, tableTop, 29, 8, true);
  [2, 3, 4, 5].forEach(col => grid(col % 2 ? 'M × C' : t('Mks/20', 'Notes/20'), col, 1, tableTop + 14, 15, 7.5, true));
  const marksBottom = 586;
  const rowHeight = Math.min(compact?18:26, (marksBottom - tableTop - 29) / Math.max(1, result.rows.length));
  const rowSize = Math.min(9.5, rowHeight * .78);
  let y = tableTop + 29;
  for (const row of result.rows) {
    grid('', 0, 1, y, rowHeight);
    text(row.name, left + 4, y + rowHeight / 2 + rowSize * .32, 111, rowSize, true);
    text(row.teacher, left + 120, y + rowHeight / 2 + rowSize * .32, 88, rowSize * .91, false, 'right');
    const values = [
      String(row.coefficient), score(row.seq1), score(row.seq1 == null ? null : row.seq1 * row.coefficient),
      score(row.seq2), score(row.seq2 == null ? null : row.seq2 * row.coefficient),
      score(row.exempt ? null : row.points),
      row.exempt ? t('Exempt', 'Dispensé') : appreciation(row.average!, french, school.remark_ranges),
    ];
    values.forEach((value, index) => grid(value, index + 1, 1, y, rowHeight, rowSize));
    y += rowHeight;
  }
  const sectionGap = compact?8:12;
  const weighted = (key: 'seq1' | 'seq2') => result.rows.reduce((sum, row) => sum + (row[key] ?? 0) * row.coefficient, 0);
  const outcome = result.average >= 10 ? t('PASSED', 'ADMIS') : t('BELOW PASS', 'INSUFFISANT');
  [t('TOTAL', 'TOTAL'), String(result.totalCoef), '', score(weighted('seq1')), '', score(weighted('seq2')), score(result.totalPoints), outcome]
    .forEach((value, col) => grid(value, col, 1, y, 20, 9, true));
  y += 20 + sectionGap;
  cell(`${t('Overall term average', 'Moyenne générale du trimestre')}   ${score(result.average)} / 20`, left, y, width, 24, 10.5);
  y += 24 + sectionGap;

  const gutter = 6;
  const sectionWidth = (width - gutter * 3) / 4;
  const headingHeight = compact?15:17;
  const resultRowHeight = compact?15:17;
  const summaryBodyHeight = resultRowHeight * 4;
  const disciplineRowHeight = summaryBodyHeight / 3;
  cell(t('Discipline / Conduct', 'Discipline / Conduite'), left, y, sectionWidth, headingHeight, 9, true);
  [`${t('Absences (hours)', 'Absences (heures)')}: ${result.remark.absences}`, `${t('Lateness', 'Retards')}: ${result.remark.lateness}`, `${t('Conduct', 'Conduite')}: ${result.remark.conduct || '-'}`]
    .forEach((value, i) => cell(value, left, y + headingHeight + i * disciplineRowHeight, sectionWidth, disciplineRowHeight, 9, false, 'left'));
  const peers = options.classResults?.length === result.size ? options.classResults : undefined;
  for (let trm = 1; trm <= 3; trm++) {
    const x = left + (sectionWidth + gutter) * trm;
    const active = trm === term;
    cell(t(`Term ${trm} results`, `Résultats du trimestre ${trm}`), x, y, sectionWidth, headingHeight, 9, true);
    const valueWidth = sectionWidth * .28, labelWidth = sectionWidth - valueWidth * 2;
    const entries: [string, string, string][] = [
      ['', t('AVE.', 'MOY.'), t('RANK', 'RANG')],
      [`${t('Seq.', 'Séq.')} ${trm * 2 - 1}`, active ? score(result.seq1) : '-', active && peers ? String(rank(peers.map(p => p.seq1), result.seq1)) : '-'],
      [`${t('Seq.', 'Séq.')} ${trm * 2}`, active ? score(result.seq2) : '-', active && peers ? String(rank(peers.map(p => p.seq2), result.seq2)) : '-'],
      [t('Term', 'Trimestre'), score(active ? result.average : result.termAverages?.[trm - 1]), active ? String(result.position) : '-'],
    ];
    entries.forEach(([label, average, position], i) => {
      const top = y + headingHeight + i * resultRowHeight;
      cell(label, x, top, labelWidth, resultRowHeight, 8.5, !i, 'left');
      cell(average, x + labelWidth, top, valueWidth, resultRowHeight, 8.5, !i);
      cell(position, x + labelWidth + valueWidth, top, valueWidth, resultRowHeight, 8.5, !i);
    });
  }
  y += headingHeight + summaryBodyHeight + sectionGap;
  const averages = peers?.map(peer => peer.average);
  const stats = [
    `${t('Class average', 'Moyenne de classe')}: ${score(averages?.length ? averages.reduce((a, b) => a + b, 0) / averages.length : undefined)}`,
    `${t('Highest', 'Maximum')}: ${score(averages ? Math.max(...averages) : undefined)}`,
    `${t('Lowest', 'Minimum')}: ${score(averages ? Math.min(...averages) : undefined)}`,
  ];
  if (term === 3) stats.push(`${t('Annual average / rank', 'Moy. annuelle / rang')}: ${score(result.annualAverage)} / ${result.annualPosition ?? '-'}`);
  stats.forEach((value, i) => cell(value, left + width * i / stats.length, y, width / stats.length, 20, 9, true));
  return elements;
}
