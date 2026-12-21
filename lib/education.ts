import type {ClassRoom,EducationType,Section} from './model';

export const subsystems:Section[]=['English','French'];
export const educationTypes:EducationType[]=['General','Technical','Commercial'];
export const trades:Record<EducationType,readonly string[]>={
 General:[],
 Technical:['Electrical Engineering (EE)','Electronics','Building and Construction','Building Design','Sheet Metal','Metal Construction and Welding','Mechanical Manufacturing','Automobile Mechanics','Auto Electricity','Refrigeration and Air Conditioning','Electromechanical Maintenance','Carpentry and Woodwork','Plumbing and Sanitary Installation','Fashion Design and Clothing','Home Economics','Hairdressing and Beauty','Industrial Chemistry','Computer Science','Hotel and Catering','Bakery and Pastry','Industrial Maintenance'],
 Commercial:['Accounting','Business Management','Marketing','Secretarial Studies','Office Administration','Business Computing','Taxation','Economics','Banking and Finance'],
};
export function classification(room:ClassRoom){
 return [room.education_type||'General',room.specialization].filter(Boolean).join(' · ');
}

const tradeLabels:Record<string,string[]>={
 'Automobile Mechanics':['ARM'],'Electrical Engineering (EE)':['EE','EPS'],
 'Fashion Design and Clothing':['Fashion Design'],'Building and Construction':['Building']
};

export function classLabel(room:ClassRoom){
 const programme=room.education_type||'General';
 const name=room.name.replace(/\b(?:English|French)\s+(?=General|Technical|Commercial)/gi,'').trim();
 const label=new RegExp('\\b'+programme+'\\b','i').test(name)?name:`${name} ${programme}`;
 const specialization=room.specialization?.trim();
 const hasTrade=specialization&&(label.toLowerCase().includes(specialization.toLowerCase())||(tradeLabels[specialization]||[]).some(alias=>new RegExp('\\b'+alias+'\\b','i').test(label)));
 return specialization&&!hasTrade?`${label} · ${specialization}`:label;
}
