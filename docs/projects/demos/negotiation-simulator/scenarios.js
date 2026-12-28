// Invented examples: neighbours sharing one river's irrigation water over three seasons.
// `weights` is how much each party cares about each season; `fallback` is its score if there is no deal.
const Scenarios = [
  { id: 'different', name: 'Different needs', issues: ['Spring', 'Summer', 'Autumn'], units: 10, parties: [
    { name: 'Dairy farm', weights: [20, 60, 20], fallback: 0.3 },
    { name: 'Vegetable grower', weights: [60, 25, 15], fallback: 0.3 } ] },
  { id: 'same', name: 'Same needs', issues: ['Spring', 'Summer', 'Autumn'], units: 10, parties: [
    { name: 'Dairy farm', weights: [20, 60, 20], fallback: 0.3 },
    { name: 'Vegetable grower', weights: [20, 60, 20], fallback: 0.3 } ] },
  { id: 'three', name: 'Three neighbours', issues: ['Spring', 'Summer', 'Autumn'], units: 6, parties: [
    { name: 'Dairy farm', weights: [20, 60, 20], fallback: 0.2 },
    { name: 'Vegetable grower', weights: [60, 25, 15], fallback: 0.2 },
    { name: 'Wetland trust', weights: [15, 25, 60], fallback: 0.2 } ] },
];
if (typeof module !== 'undefined') module.exports = Scenarios;
