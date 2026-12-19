import type {ClassRoom,EducationType,Section} from './model';

export const subsystems:Section[]=['English','French'];
export const educationTypes:EducationType[]=['General','Technical','Commercial'];
export const trades:Record<EducationType,readonly string[]>={
 General:[],
 Technical:['Electrical Engineering (EE)','Electronics','Building and Construction','Building Design','Sheet Metal','Metal Construction and Welding','Mechanical Manufacturing','Automobile Mechanics','Auto Electricity','Refrigeration and Air Conditioning','Electromechanical Maintenance','Carpentry and Woodwork','Plumbing and Sanitary Installation','Fashion Design and Clothing','Home Economics','Hairdressing and Beauty','Industrial Chemistry','Computer Science','Hotel and Catering','Bakery and Pastry','Industrial Maintenance'],
 Commercial:['Accounting','Business Management','Marketing','Secretarial Studies','Office Administration','Business Computing','Taxation','Economics','Banking and Finance'],
};
export function classification(room:ClassRoom){
 return [room.section,room.education_type||'General',room.specialization].filter(Boolean).join(' · ');
}
