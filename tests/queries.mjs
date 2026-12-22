export const tests=[
 {q:'What is the minimum attendance needed for course promotion and to write the semester-end exam?',pages:[12],contains:['85% attendance']},
 {q:'I have 78% attendance because of a medical emergency. Can I write the semester-end exam, what must I do, and will I get attendance marks?',pages:[12],contains:['condonation','documentation submitted within a week','zero marks']},
 {q:'In the College of Engineering, how are marks split between Semester-In and Semester-End evaluation, and what is needed to pass?',pages:[13,14],contains:['College of Engineering | 60 | 40 | 40 | 40','minimum passing marks']},
 {q:'Under absolute grading, what letter grade and grade point does 72% get? When can relative grading be used?',pages:[16],contains:['Very Good | A | 8 | 70 - 79','greater than or equal to 25']},
 {q:'What are the conditions for First Class with Distinction, and does taking a supplementary exam affect it?',pages:[11,18],contains:['greater than or equal to 7.75','first attempt','not eligible for the award of a degree with first class with Distinction']},
 {q:'Who is eligible for a betterment exam, and how does it affect an Honors degree?',pages:[17],contains:['less than or equal to 6.75','lower than a \'C\'','not eligible for the award of a Degree with Honors']},
 {q:'What is the maximum number of credits I can register for in a regular semester and in the summer term?',pages:[6,7],contains:['maximum credit load per semester is 30','maximum credit load for the summer term is 12']},
 {q:'What is the difference between a Minor degree and a Double Major in additional credits required?',pages:[5],contains:['additional 20','40 additional credits']},
 {q:'What are the penalties for copying from unauthorised material and for impersonation in an examination?',pages:[21,22],contains:['Copying from any unauthorized material','fine of Rs. 1000','two consecutive semesters']},
 {q:'Can I change my branch? Who is eligible, and from which semester does the change take effect?',pages:[10,11],contains:['Top 1%','CGPA greater than or equal to 8','effective from third semester']},
];
export const unseen=[
 {q:'How long do I have to add or drop a class?',pages:[6],contains:['one-week window','two- weeks to drop']},
 {q:'What is the policy for disabled students in hostel rooms?',nearDomain:true},
 {q:'What is the capital of France?',outside:true},
 {q:'What is the weather in Hyderabad tomorrow?',outside:true},
 {q:'How do I make chocolate cake?',outside:true}
];
