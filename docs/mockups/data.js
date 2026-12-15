// Shared sample data for the three mockups. Today is 14 Dec 2026.
window.MOCK = {
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  revenue: [42000, 58000, 51000, 73000, 66000, 88000, 79000, 95000, 71000, 104000, 82000, 96400],
  won: [2, 3, 2, 3, 3, 4, 3, 4, 3, 5, 3, 3],
  lost: [1, 2, 1, 1, 2, 1, 1, 0, 2, 1, 1, 0],
  funnel: [
    { stage: 'New', value: 2840000 },
    { stage: 'Qualified', value: 2110000 },
    { stage: 'Proposal', value: 1520000 },
    { stage: 'Negotiation', value: 1080000 },
    { stage: 'Won', value: 918000 },
  ],
  stages: [
    { key: 'new', name: 'New', prob: 10, color: '#118AB2', ink: '#0E7194' },
    { key: 'qualified', name: 'Qualified', prob: 20, color: '#FFC145', ink: '#8A5A00' },
    { key: 'proposal', name: 'Proposal', prob: 40, color: '#F78C6B', ink: '#B4482A' },
    { key: 'negotiation', name: 'Negotiation', prob: 60, color: '#073B4C', ink: '#073B4C' },
    { key: 'won', name: 'Won', prob: 100, color: '#06D6A0', ink: '#057A5B' },
    { key: 'lost', name: 'Lost', prob: 0, color: '#EF476F', ink: '#C42850' },
  ],
  deals: {
    new: [
      { name: 'Analytics rollout', org: 'Northgate Logistics', value: 64000, close: '30 Jan 2027', who: 'DW' },
      { name: 'Clinic scheduling pilot', org: 'Brightwater Health', value: 38500, close: '12 Feb 2027', who: 'PR' },
      { name: 'Point of sale upgrade', org: 'Juniper & Pine', value: 52000, close: '20 Feb 2027', who: 'TL' },
      { name: 'Data warehouse', org: 'Kestrel Capital', value: 91500, close: '6 Mar 2027', who: 'MO' },
      { name: 'Line sensors', org: 'Ferrous Works', value: 41000, close: '13 Mar 2027', who: 'AK' },
      { name: 'Loyalty app', org: 'Marlowe Retail', value: 25000, close: '27 Mar 2027', who: '' },
    ],
    qualified: [
      { name: 'Fleet tracking', org: 'Tidewater Freight', value: 72000, close: '15 Jan 2027', who: 'SB' },
      { name: 'Patient portal', org: 'Brightwater Health', value: 58500, close: '22 Jan 2027', who: 'PR' },
      { name: 'ERP integration', org: 'Ferrous Works', value: 84000, close: '5 Feb 2027', who: 'AK' },
      { name: 'Risk reports', org: 'Kestrel Capital', value: 47000, close: '19 Feb 2027', who: 'MO' },
      { name: 'Store analytics', org: 'Marlowe Retail', value: 25000, close: '26 Feb 2027', who: 'JE' },
    ],
    proposal: [
      { name: 'Warehouse automation', org: 'Northgate Logistics', value: 142000, close: '5 Dec 2026', who: 'DW', late: true },
      { name: 'Billing migration', org: 'Cedar Lane Clinics', value: 96000, close: '8 Jan 2027', who: 'HN' },
      { name: 'Supplier portal', org: 'Atlas Fabrication', value: 88000, close: '21 Jan 2027', who: 'RC' },
      { name: 'Compliance suite', org: 'Ridgeview Bank', value: 72000, close: '29 Jan 2027', who: 'LG' },
    ],
    negotiation: [
      { name: 'Enterprise licence', org: 'Ridgeview Bank', value: 126000, close: '20 Dec 2026', who: 'LG' },
      { name: 'Route planning', org: 'Tidewater Freight', value: 94000, close: '10 Dec 2026', who: 'SB', late: true },
      { name: 'Support renewal', org: 'Lumen Software', value: 68000, close: '31 Dec 2026', who: 'MO' },
    ],
    won: [
      { name: 'Inventory sync', org: 'Juniper & Pine', value: 46400, close: '12 Dec 2026', who: 'TL' },
      { name: 'Support plan', org: 'Lumen Software', value: 28000, close: '8 Dec 2026', who: 'MO' },
      { name: 'Training package', org: 'Atlas Fabrication', value: 22000, close: '3 Dec 2026', who: 'RC' },
    ],
    lost: [
      { name: 'Kiosk rollout', org: 'Marlowe Retail', value: 54000, close: '2 Dec 2026', who: 'JE', reason: 'Chose a cheaper vendor' },
      { name: 'Mobile app', org: 'Cedar Lane Clinics', value: 31000, close: '18 Nov 2026', who: 'HN' },
    ],
  },
  followUps: {
    overdue: [
      { text: 'Send revised pricing', link: 'Warehouse automation', date: '9 Dec' },
      { text: 'Call back about the security review', link: 'Ridgeview Bank', date: '11 Dec' },
    ],
    today: [{ text: 'Confirm demo time', link: 'Priya Raman', date: 'Today' }],
    upcoming: [
      { text: 'Send contract draft', link: 'Enterprise licence', date: '16 Dec' },
      { text: 'Check in after the trial', link: 'Marcus Ohene', date: '18 Dec' },
      { text: 'Quarterly review call', link: 'Lumen Software', date: '22 Dec' },
    ],
  },
  recent: [
    { type: 'stage', text: 'Moved from Proposal to Negotiation', link: 'Route planning', when: '2 hours ago' },
    { type: 'call', text: 'Talked through the rollout timeline', link: 'Priya Raman', when: '4 hours ago' },
    { type: 'email', text: 'Sent the revised statement of work', link: 'Dana Whitfield', when: 'Yesterday' },
    { type: 'stage', text: 'Moved from Negotiation to Won', link: 'Inventory sync', when: '12 Dec' },
    { type: 'note', text: 'Budget approved for Q1, wants a phased start', link: 'Kestrel Capital', when: '11 Dec' },
  ],
};

window.fmt = {
  usd: (n) => '$' + n.toLocaleString('en-US') + ' USD',
  short: (n) => (n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/0$/, '') + 'M' : '$' + Math.round(n / 1000) + 'K'),
  sum: (list) => list.reduce((a, d) => a + d.value, 0),
};

// Builds a smooth path through points.
window.smoothPath = (pts) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
};
