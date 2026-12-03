// The CIP view of the Ecosystem page (David 12/3): the platforms David keeps at hand for fundraising, grouped as on his
// Platform Access Points sheet (12/3, four exhibits). Access points, ways in, stacks and homes are copied from that
// sheet as written. `short` is the one line a chip carries. The access codes are not here: the HUD's code downloads
// without a sign-in, so they live in Ledger storage (project-files/ecosystem/cip-access.json, keyed by id) and the page
// loads them only with a signed-in session.

export const CIP_GROUPS = [
  { id: 'investor', label: 'Investor Materials', color: '#F8C761' },
  { id: 'operations', label: 'Company Operations', color: '#5FB8BF' },
  { id: 'proposals', label: 'Proposals', color: '#4DA3FF' },
  { id: 'client', label: 'Client Platforms And Prototypes', color: '#9B7FE0' },
]

export const CIP_PLATFORMS = [
  {
    id: 'cip-bh', group: 'investor', label: 'BH Version Of The CIP', short: 'Sign-In And NDA',
    links: [
      { url: 'https://investor.thirdhorizon.com/executive', label: 'Production' },
      { url: 'http://localhost:3018/executive', label: 'Edit Copy On This Mac' },
    ],
    way: 'Email and password sign-in, then the disclaimer, the intro video and the NDA. The edit copy has no gate.',
    stack: 'Next.js 16.2, React 19, Tailwind 4 · Vercel project th-cim · Supabase TH-CIP · deploys from GitHub main',
    where: 'Third-Horizon-Strategies/th-cim · ~/builds/th-cim (bh-editor)',
  },
  {
    id: 'cip-company-plan', group: 'investor', label: 'Company Plan', short: 'Access Code',
    links: [
      { url: 'https://finance-review.thirdhorizon.com/finance-review', label: 'Production' },
      { url: 'https://longform.thirdhorizon.com/finance-review', label: 'Same Document' },
      { url: 'http://127.0.0.1:3017/finance-review', label: 'Edit Copy On This Mac' },
    ],
    way: 'Access code',
    stack: 'Next.js 16.4, React 19, Tailwind 4 · Vercel project th-longform · reads the Finance Binder workbook on SharePoint every minute · locked books from the Ledger',
    where: 'Third-Horizon-Strategies/th-longform · ~/builds/th-longform',
  },
  {
    id: 'cip-finance-binder', group: 'investor', label: 'Finance Binder', short: 'Sign-In, Read Only',
    links: [
      { url: 'https://finance.binder.thirdhorizon.com', label: 'Production' },
      { url: 'https://th-finance-binder.vercel.app', label: 'Same App' },
    ],
    way: 'Email and password sign-in (Supabase). Your role is User, read only.',
    stack: 'Next.js 15.5, Tailwind 4 · Vercel project th-finance-binder · Supabase TH Finance Binder (your personal org) · QBO, NetSuite, Plaid, Harvest, BambooHR and the TH Tools pipeline',
    where: 'ds016683/th-finance-binder (private) · no copy on this Mac',
  },
  {
    id: 'cip-th-tools', group: 'operations', label: 'TH Tools', short: 'Magic Link',
    links: [
      { url: 'https://tools.thirdhorizon.com', label: 'Staff' },
      { url: 'https://login.thirdhorizon.com', label: 'Clients' },
    ],
    way: 'Staff: a magic link to your email; an admin adds each account. Clients: a 6-digit code by email.',
    stack: 'Next.js 16.2, React 19, Tailwind 4, AI SDK (Theo) · Vercel project th-tools (Topher\'s team) · Supabase th-tools · Harvest, Notion, BambooHR, Monday, SharePoint and Slack syncs',
    where: 'Third-Horizon-Strategies/th-tools · ~/Sandbox Builds/THTools - Pipeline/th-tools · Topher Rasmussen runs it',
  },
  {
    id: 'cip-ama', group: 'proposals', label: 'AMA Proposal', short: 'Access Code',
    links: [
      { url: 'https://proposals.thirdhorizon.com/ama', label: 'Deck' },
      { url: 'https://proposals.thirdhorizon.com/ama/prototype', label: 'Independent Practice Accelerator' },
    ],
    way: 'Access code',
    stack: 'Next.js 16.4, React 19, Tailwind 4 · the CIP deck viewer · Vercel project th-proposals · no database',
    where: 'Third-Horizon-Strategies/th-proposals · ~/builds/th-proposals',
  },
  {
    id: 'cip-apf', group: 'proposals', label: 'APF Proposal', short: 'Access Code',
    links: [
      { url: 'https://proposals.thirdhorizon.com/sus', label: 'Sus Pilot Proposal' },
    ],
    way: 'Access code',
    stack: 'The same app as the AMA Proposal · its usage slide reads the BS Test Lab\'s event log live',
    where: 'Third-Horizon-Strategies/th-proposals · ~/builds/th-proposals',
  },
  {
    id: 'cip-bs-test', group: 'client', label: 'BS Test Prototype Application', short: 'Access Code',
    links: [
      { url: 'https://proposals.thirdhorizon.com/apf', label: 'BS Test Lab' },
      { url: 'https://proposals.thirdhorizon.com/apf/ideas', label: 'Ideas Board' },
    ],
    way: 'First name and access code',
    stack: 'Next.js 16.4, React 19, Tailwind 4 · Claude Opus 5.5 (scoring, and Lumen with web search) · Vercel Blob for ideas and events · Vercel project apf-bs-test',
    where: 'Third-Horizon-Strategies/apf-bs-test · ~/builds/apf-bs-test',
  },
  {
    id: 'cip-achp-atlas', group: 'client', label: 'ACHP Atlas Analytics', short: 'Access Code',
    links: [
      { url: 'https://achp-member-analytics.vercel.app', label: 'Live, ACHP Member Analytics' },
      { url: 'http://localhost:3044', label: 'Atlas@ACHP Advocacy Toolkit, This Mac Only' },
    ],
    way: 'Access code',
    stack: 'Next.js 16.3, React 19, Tailwind 4, d3 maps · static data, no database · Vercel project achp-member-analytics',
    where: 'Third-Horizon-Strategies/achp-member-analytics (live) · Third-Horizon-Strategies/achp-atlas, wireframe branch (Atlas) · ~/builds/achp-atlas',
  },
]
