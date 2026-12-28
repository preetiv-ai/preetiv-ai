// The template itself: every question, and the level from which each safeguard is required.
// Change this file to adapt the assessment. The page, the Word form and the command all read it.
(function (root) {
const Template = {
levels: ['Low', 'Moderate', 'High', 'Very high'],
signoff: ['The manager who runs the service', 'A senior manager, after privacy advice', 'A deputy chief executive, after privacy, legal and Māori data advice', 'The chief executive, after an independent review'],

screen: [
  {id: 'q1', text: 'Will it make, recommend or shape a decision about a person or a group?'},
  {id: 'q2', text: 'Could a wrong result affect someone’s rights, money, housing, health, work, family or access to a service?'},
  {id: 'q3', text: 'Does it use personal information, or details that could point back to a person?'},
  {id: 'q4', text: 'Does it use machine learning, generative AI, face matching or other biometrics on people?'},
  {id: 'q5', text: 'Could it treat some groups differently, even by accident?'}
],

// Each option is worth level 1 to 4. How the levels combine is in engine.js.
impact: [
  {id: 'stake', text: 'What is the most serious thing a wrong result could affect?', options: [
    [1, 'Convenience only'], [2, 'A delay, extra steps or a small cost'], [3, 'Income, housing, health care, schooling or work'], [4, 'Safety, liberty, or keeping a family together']]},
  {id: 'undo', text: 'If it gets someone’s case wrong, can that be put right?', options: [
    [1, 'Yes, the same day'], [2, 'Yes, within weeks, with no lasting effect'], [3, 'Only partly: months of harm, or effects that last'], [4, 'No, it can’t be undone']]},
  {id: 'human', text: 'Where does a person come in?', options: [
    [1, 'It only gives information. Staff do the whole decision'], [2, 'It recommends or ranks. A person decides every case'], [3, 'A person looks at some cases, or only at exceptions'], [4, 'Nobody checks before the result takes effect']]},
  {id: 'reach', text: 'How many people does it affect in a year?', options: [
    [1, 'Fewer than 1,000'], [2, '1,000 to 10,000'], [3, '10,000 to 100,000'], [4, 'More than 100,000']]},
  {id: 'people', text: 'Who are they?', options: [
    [1, 'A broad mix, with real alternatives to this service'], [2, 'Some are in a vulnerable position'], [3, 'Most are in a vulnerable position, or can’t go elsewhere'], [4, 'Mainly children, or people in state care or custody']]},
  {id: 'data', text: 'What information about people does it use?', options: [
    [1, 'None'], [2, 'What they gave this agency for this purpose'], [3, 'Sensitive details, or records from other agencies'], [4, 'Biometrics, or tracking of what people do']]}
],

// from = the lowest level at which this must be finished before launch.
safeguards: [
  {group: 'Purpose', items: [
    {id: 'p1', from: 1, text: 'The problem, and how it is handled today, are written down', help: 'Include what happens if you build nothing.'},
    {id: 'p2', from: 3, text: 'A simpler option was tried on the same cases', help: 'For example a short checklist or a fixed rule. Say why it was not enough.'},
    {id: 'p3', from: 2, text: 'The expected benefit is stated, with who gets it and how it will be measured', help: 'Separate benefits to people from savings to the agency.'}]},
  {group: 'Accountability and human oversight', items: [
    {id: 'o1', from: 1, text: 'One named senior person answers for the system', help: 'A role that can switch it off, not a committee.'},
    {id: 'o2', from: 2, text: 'A lawyer has confirmed the agency may make decisions this way', help: 'Some Acts say who must decide. Check before automating any part.'},
    {id: 'o3', from: 2, text: 'Staff can overrule it without asking permission', help: 'Overruling should take no longer than agreeing.'},
    {id: 'o4', from: 3, text: 'Staff read the case before they see the score, and overrules are counted', help: 'People tend to lean on a score. Almost no overrules is a warning sign.'},
    {id: 'o5', from: 4, text: 'A person makes every decision that goes against someone', help: 'Automatic “yes” is a different risk from automatic “no”.'},
    {id: 'o6', from: 2, text: 'Staff are trained on what it can’t do', help: 'Include when to ignore it. Repeat the training after each big change.'}]},
  {group: 'Partnership with Māori', items: [
    {id: 'm1', from: 2, text: 'Likely effects on Māori were worked through with Māori', help: 'An agency can’t fully see these effects by itself. Record who took part and what changed.'},
    {id: 'm2', from: 3, text: 'Māori partners have a say in whether it goes ahead and how Māori data is used', help: 'A say means their “no” has an agreed effect.'}]},
  {group: 'Data', items: [
    {id: 'd1', from: 1, text: 'The source, age and gaps of every data set are recorded', help: 'Say who is missing from the data.'},
    {id: 'd2', from: 3, text: 'What the model learns to predict matches what the agency cares about', help: 'Past service use is not need. Past arrests are not crime.'},
    {id: 'd3', from: 2, text: 'Who owns the data, and where it is stored, is agreed', help: 'Say if any of it leaves New Zealand, and what that means for Māori data.'}]},
  {group: 'Privacy', items: [
    {id: 'v1', from: 2, text: 'A privacy impact assessment is finished', help: 'Use the Privacy Commissioner’s guidance. Link it here.'},
    {id: 'v2', from: 2, text: 'People are told what is collected and why, including records from other agencies', help: 'Since 1 May 2026, privacy principle 3A covers information collected from someone else. Some exceptions apply.'}]},
  {group: 'Fair results', items: [
    {id: 'f1', from: 2, text: 'Mistakes were compared between groups', help: 'At least ethnicity, age, gender, disability and region, where the numbers allow.'},
    {id: 'f2', from: 3, text: 'The size of gap that stops the launch was agreed before testing', help: 'Fairness measures can conflict, so name the one that matters here.'},
    {id: 'f3', from: 3, text: 'Stand-ins for protected details were looked for', help: 'A suburb or school can stand in for ethnicity.'}]},
  {group: 'Testing and monitoring', items: [
    {id: 't1', from: 2, text: 'It was tested on recent cases it had never seen', help: 'Report both kinds of mistake, not only overall accuracy.'},
    {id: 't2', from: 3, text: 'It ran beside the current process without affecting anyone', help: 'Compare the two on real cases before anyone relies on it.'},
    {id: 't3', from: 2, text: 'Someone checks results after launch, against set limits', help: 'Name the person, how often, and the number that triggers action.'},
    {id: 't4', from: 4, text: 'People outside the agency reviewed it, and the review is public', help: 'Reviewers need the data, the code and the test results.'}]},
  {group: 'Security and suppliers', items: [
    {id: 's1', from: 1, text: 'Access is limited, and every use is logged', help: 'Logs should show who saw which result, and when.'},
    {id: 's2', from: 2, text: 'The service still runs when the system is off', help: 'Test the manual way of working, don’t only describe it.'},
    {id: 's3', from: 2, text: 'Supplier contracts allow audits and explain how the system works', help: 'Commercial secrecy should not block an explanation. Say if they may train on your data. Doesn’t apply if built in house.'}]},
  {group: 'Openness and engagement', items: [
    {id: 'e1', from: 3, text: 'People it affects helped shape it', help: 'Record what they asked for and what changed.'},
    {id: 'x1', from: 2, text: 'A plain-language description is public', help: 'What it does, what data it uses, what part people play, and who to contact.'},
    {id: 'x2', from: 2, text: 'Anyone can get the main reasons for their own result', help: 'Section 23 of the Official Information Act gives people a right to reasons for decisions about them.'}]},
  {group: 'Challenge and exit', items: [
    {id: 'a1', from: 2, text: 'People can challenge a result, and someone new looks at it', help: 'The reviewer should not be the person who made the decision.'},
    {id: 'a2', from: 3, text: 'Challenging works by phone and in person, in te reo Māori and NZ Sign Language, at no cost to the case', help: 'Nobody should lose their place while they wait.'},
    {id: 'z1', from: 2, text: 'There is a date to reassess, and a list of reasons to switch it off', help: 'Reassess after any change to the model, the data or its use.'}]}
],

severity: [[1, 'Low: minor or isolated'], [2, 'Moderate'], [3, 'High: serious or wide']],
likelihood: [[1, 'Improbable'], [2, 'Occasional'], [3, 'Probable']],
// matrix[severity - 1][likelihood - 1]: 1 low, 2 moderate, 3 high
matrix: [[1, 1, 2], [1, 2, 3], [2, 3, 3]]
};
if (typeof module !== 'undefined') module.exports = Template; else root.Template = Template;
})(this);
