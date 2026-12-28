// Invented people and job ads. `expect` holds a verdict per requirement, written by hand before the matcher was run:
// y = the resume clearly covers it, p = partly, n = not covered, c = a resume can't settle it. The key is the start of the requirement.
(function (root) {
  const SAMPLES = [
    {
      name: 'Data analyst, close match',
      resume: `Aroha Example
Hamilton, New Zealand

SUMMARY
Data analyst with a background in retail operations. Enjoys turning messy data into decisions.

EXPERIENCE
Data Analyst, Kererū Homeware
March 2022 - Present
- Built weekly sales dashboards in Power BI used by 14 store managers
- Wrote PostgreSQL queries and Python (pandas) scripts that replaced six manual spreadsheets
- Presented findings on slow-moving stock to the leadership team, which cut clearance losses by 11%
- Ran A/B tests on email campaigns with the marketing team

Store Supervisor, Kererū Homeware
February 2019 - February 2022
- Supervised a team of eight and planned weekly rosters
- Handled customer complaints and refunds

EDUCATION
Bachelor of Science in Statistics, University of Waikato, 2018

SKILLS
SQL, Python, Power BI, Excel, Git`,
      job: `Data Analyst
Tūī Energy, Hamilton

About us
We are a growing electricity retailer with 200 staff.

What you'll do
- Build and maintain dashboards that track customer and sales trends
- Work with marketing to design and measure experiments
- Explain your findings to senior leaders who are not technical
- Automate manual reporting

What you'll bring
- 3+ years of experience as a data analyst
- Strong SQL and Python
- Experience with Tableau
- Experience with Snowflake and dbt
- A bachelor's degree in a quantitative field
- You must have the right to work in New Zealand

Nice to have
- Knowledge of the electricity industry
- Experience with machine learning

Benefits
- Free power and an extra week of leave`,
      expect: { 'Build and maintain': 'y', 'Work with marketing': 'y', 'Explain your findings': 'y', 'Automate manual': 'y', '3+ years': 'y', 'Strong SQL': 'y', 'Experience with Tableau': 'p', 'Experience with Snowflake': 'n', "A bachelor's": 'y', 'You must have the right': 'c', 'Knowledge of the electricity': 'n', 'Experience with machine': 'n' },
    },
    {
      name: 'Registered nurse, some gaps',
      resume: `Sam Example
Registered Nurse

Employment history
Registered Nurse, Riverside Rest Home, Jan 2023 to present
Assess residents each shift and update their care plans
Give medication and record it in the electronic chart
Train new caregivers in infection control
Talk with families about changes in a resident's condition

Caregiver, Riverside Rest Home, June 2020 to December 2022
Helped residents with washing, dressing and meals

Education
Bachelor of Nursing, Ara Institute of Canterbury, 2022
First aid certificate, current`,
      job: `Registered Nurse - Surgical Ward

Responsibilities:
Assess patients and write care plans
Administer medication safely
Prepare patients for theatre and care for them after surgery
Support and educate families

Requirements:
Bachelor of Nursing or equivalent
Current CPR or first aid certificate
At least 5 years of nursing experience
Experience on a surgical ward
Experience inserting IV lines
Able to work night shifts and weekends

Preferred:
Experience mentoring junior staff
Postgraduate certificate in surgical nursing`,
      expect: { 'Assess patients': 'y', 'Administer medication': 'y', 'Prepare patients': 'n', 'Support and educate': 'y', 'Bachelor of Nursing': 'y', 'Current CPR': 'y', 'At least 5 years': 'p', 'Experience on a surgical': 'n', 'Experience inserting': 'n', 'Able to work night': 'c', 'Experience mentoring': 'y', 'Postgraduate certificate': 'n' },
    },
    {
      name: 'Teacher applying for a software job',
      resume: `Jordan Example

Profile
Primary school teacher moving into software.

Experience
Year 5 Teacher, Hillcrest School, 2017 - 2025
Planned and taught maths and science lessons to classes of 28
Led the school's move to Google Workspace and trained 20 staff
Ran a weekly coding club using Scratch and Python

Projects
Built a reading tracker web app with React and Node.js, used by three classrooms
Published the code on GitHub with automated tests

Education
Bachelor of Education, Massey University, 2016
Certificate in Web Development, 2025

Skills
JavaScript, React, HTML, CSS, Git`,
      job: `Junior Software Engineer

What you'll do
Build features for our web app in React and TypeScript
Write automated tests
Review code with other engineers
Help customers solve technical problems

Requirements
Experience with JavaScript, HTML and CSS
Experience building REST APIs in Java or C#
Familiar with Git
Knowledge of Docker and AWS
Degree in computer science or equivalent experience
Good communication skills

Nice to have
Experience teaching or mentoring others`,
      expect: { 'Build features': 'p', 'Write automated': 'y', 'Review code': 'n', 'Help customers': 'n', 'Experience with JavaScript': 'y', 'Experience building REST': 'n', 'Familiar with Git': 'y', 'Knowledge of Docker': 'n', 'Degree in computer': 'p', 'Good communication': 'p', 'Experience teaching': 'y' },
    },
  ];
  if (typeof module !== 'undefined') module.exports = SAMPLES; else root.SAMPLES = SAMPLES;
})(typeof self !== 'undefined' ? self : this);
