alter table public.schools drop constraint schools_report_template_check;
alter table public.schools add constraint schools_report_template_check
 check(report_template in ('classic','photo','compact','modern','executive','evaluation','progress'));
