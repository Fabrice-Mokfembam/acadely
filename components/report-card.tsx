import {useLayoutEffect, useRef} from 'react';
import type {ClassRoom, Result, School} from '../lib/model';
import {reportLayout, reportPage, type ReportOptions} from '../lib/report-layout';

export const fmt = (value: number | null | undefined) => value == null ? '—' : value.toFixed(2);

export function ReportCard({result, school, room, term, french = false, draft = false, options}: {
  result: Result; school: School; room: ClassRoom; term: number; french?: boolean; draft?: boolean; options?: ReportOptions;
}) {
  const sheet = useRef<SVGSVGElement>(null);
  const items = reportLayout(result, school, room, term, french, draft, options);
  useLayoutEffect(() => {
    const fit=()=>{for (const item of sheet.current?.querySelectorAll('text') ?? []) {
      const size = Number(item.dataset.size);
      item.setAttribute('font-size', String(size));
      const limit = Number(item.dataset.width);
      const width = item.getComputedTextLength();
      if (width > limit) item.setAttribute('font-size', String(size * limit / width));
    }};
    fit();
    let active=true;
    void document.fonts.ready.then(()=>{if(active)fit()});
    return()=>{active=false};
  });
  return (
    <article className="academic-sheet" aria-label={`${result.student.name} report card`}>
      <svg ref={sheet} viewBox={`0 0 ${reportPage.width} ${reportPage.height}`} fontFamily="Inter, Arial, sans-serif" fill="#171717">
        {items.map((item, index) => {
          if (item.kind === 'box') return <rect key={index} x={item.x} y={item.y} width={item.width} height={item.height} stroke={item.stroke||'#171717'} strokeWidth={item.strokeWidth??.55} fill={item.fill||'none'}/>;
          if (item.kind === 'image') return <image key={index} href={item.source} x={item.x} y={item.y} width={item.width} height={item.height}/>;
          const anchor = item.align === 'center' ? 'middle' : item.align === 'right' ? 'end' : 'start';
          const x = item.x + (item.align === 'center' ? item.width / 2 : item.align === 'right' ? item.width : 0);
          return <text key={index} x={x} y={item.y} fontSize={item.size} fontWeight={item.bold ? 700 : 400} fill={item.color||'#171717'} textAnchor={anchor} data-width={item.width} data-size={item.size}>{item.value}</text>;
        })}
      </svg>
    </article>
  );
}
