export interface YCSlide {
  type: 'title' | 'list' | 'split' | 'metrics' | 'chart';
  tag?: string;
  title?: string;
  companyName?: string;
  tagline?: string;
  content?: string;
  imageUrl?: string;
  items?: string[];
  metrics?: Array<{ label: string; value: string; desc?: string }>;
  chartType?: 'bar' | 'horizontalBar' | 'pie' | 'donut' | 'line';
  data?: Array<{ label: string; value: number }>;
  ycPartnerTip: string;
}

export const YC_SEED_MASTER_DECK: { slides: YCSlide[] } = {
  slides: [
    {
      type: 'title',
      companyName: 'TraceFlow',
      tagline: 'Autonomous Cloud & GPU Cost Autopilot for AI-First Startups.',
      tag: 'YC SEED FRAMEWORK · AI INFRASTRUCTURE',
      ycPartnerTip:
        'YC Rule #1: Your title slide must explain what you build in plain English in under 5 seconds—no buzzwords.',
    },
    {
      type: 'split',
      tag: 'THE PROBLEM',
      title: '38% of Cloud & GPU Spend Is Pure Waste',
      content:
        'Growing AI & SaaS startups over-provision GPUs, leave staging clusters idle 16 hrs/day, and lack automated Kubernetes rightsizing.',
      items: [
        '$380K+/yr burned on idle cloud & GPU instances per 50-person SaaS team',
        '14+ hours/week of senior DevOps time wasted debugging billing spikes',
        'Passive visibility tools (CloudHealth, Kubecost) only alert—they never fix',
      ],
      imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80',
      ycPartnerTip:
        'Lead with quantified dollar pain and hours lost. Show why existing visibility dashboards fail to solve the root bottleneck.',
    },
    {
      type: 'split',
      tag: 'THE SOLUTION',
      title: 'Cut Cloud Spend 34% in 12 Minutes',
      content:
        'TraceFlow installs a read-only eBPF + IAM autopilot that safely hibernate idle clusters, consolidates spot GPUs, and auto-opens PRs for Terraform bloat.',
      items: [
        '12-minute zero-downtime onboarding via IAM role + Terraform PRs',
        '34% median cloud bill reduction verified across 22 production workspaces',
        'Rollback-safe guardrails with Slack approval before every production change',
        'SOC 2 Type II ready — never touches customer PII or payload data',
      ],
      imageUrl: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80',
      ycPartnerTip:
        'Focus on concrete activation time (12 mins) and verified customer outcome (34% bill cut), not a laundry list of UI buttons.',
    },
    {
      type: 'list',
      tag: 'WHY NOW',
      title: 'Why 2025–2026 Is the Inflection Window',
      items: [
        'Inference + vector DB workloads pushed average SaaS COGS up 19% in 2024–2025',
        'Boardrooms & Series A VCs now mandate >78% software gross margins before funding',
        'eBPF kernel telemetry matured in Linux 6.x — zero sidecar CPU overhead',
        'Infrastructure-as-Code adoption crossed 84%, enabling automated PR remediation',
      ],
      ycPartnerTip:
        'YC partners always ask "Why couldn’t this company exist 3 years ago?" Anchor Why Now in real technical and margin shifts.',
    },
    {
      type: 'metrics',
      tag: 'TRACTION',
      title: '$48K MRR · Growing 26% MoM',
      content: '22 paying engineering teams converted from free 7-day savings audit. 0 churned logos in 8 months.',
      metrics: [
        { label: 'MRR', value: '$48K', desc: '+26% MoM organic' },
        { label: 'Net Retention', value: '118%', desc: 'Usage expansion' },
        { label: 'CAC Payback', value: '4.1 mo', desc: 'PLG audit funnel' },
        { label: 'Paid Teams', value: '22', desc: 'Avg ACV $26.2K' },
      ],
      ycPartnerTip:
        'Authentic Seed traction beats inflated vanity numbers. MRR + MoM growth + NRR + CAC Payback proves product-market pull.',
    },
    {
      type: 'chart',
      tag: 'GROWTH',
      title: '3.2x MRR Expansion in 6 Months',
      content: 'Driven 100% by GitHub/CLI Savings Audit self-serve signups and founder referrals.',
      chartType: 'line',
      data: [
        { label: 'M1', value: 15 },
        { label: 'M2', value: 19 },
        { label: 'M3', value: 24 },
        { label: 'M4', value: 30 },
        { label: 'M5', value: 38 },
        { label: 'M6', value: 48 },
      ],
      ycPartnerTip:
        'Show a clean compounding monthly trajectory. YC looks for consistent 15–25%+ MoM compounding rather than lumpy spikes.',
    },
    {
      type: 'list',
      tag: 'HOW IT WORKS',
      title: 'From IAM Connect to Verified Savings',
      items: [
        'Step 1: Connect read-only AWS/GCP IAM role — instant waste audit in 90 seconds',
        'Step 2: TraceFlow simulates pod bin-packing & GPU spot migration risk-free',
        'Step 3: One-click Slack approval merges automated Terraform & K8s PRs',
        'Step 4: Live FinOps ledger certifies monthly dollar savings directly in Slack',
      ],
      ycPartnerTip:
        'Explain the mechanical workflow in 4 concrete steps so non-infra investors immediately grasp the moat.',
    },
    {
      type: 'metrics',
      tag: 'BUSINESS MODEL',
      title: 'Platform Base + % of Verified Savings',
      content: 'Risk-free ROI: customers earn 4x–8x their TraceFlow subscription in net cloud savings within Month 1.',
      metrics: [
        { label: 'Growth Tier', value: '$1.5K/mo', desc: 'Up to $50K/mo cloud spend' },
        { label: 'Scale Tier', value: '$3.5K/mo', desc: 'Up to $200K/mo + GPU' },
        { label: 'Gross Margin', value: '84%', desc: 'Low eBPF infra cost' },
        { label: 'LTV : CAC', value: '11 : 1', desc: '$5.8K blended CAC' },
      ],
      ycPartnerTip:
        'Clear pricing tiers + Gross Margin + LTV:CAC answers unit economics skepticism before an investor even has to ask.',
    },
    {
      type: 'chart',
      tag: 'BOTTOM-UP MARKET',
      title: '$14.9B Bottom-Up Market (Accounts × ACV)',
      content: 'Beachhead: 25,000 VC-backed AI & SaaS startups × $26K ACV = $650M immediate ICP before mid-market expansion.',
      chartType: 'horizontalBar',
      data: [
        { label: 'Beachhead: 25K AI Startups × $26K ACV ($B)', value: 0.65 },
        { label: 'Mid-Market: 90K SaaS × $32K ACV ($B)', value: 2.88 },
        { label: 'Global Enterprise: 190K Teams × $60K ACV ($B)', value: 11.4 },
      ],
      ycPartnerTip:
        'YC Rule #1 on Market Size: NEVER cite generic "$80B Gartner TAM". Always show Bottom-Up math (Target Accounts × Realistic ACV).',
    },
    {
      type: 'chart',
      tag: 'COMPETITIVE LANDSCAPE',
      title: 'Execution Beats Passive Dashboards',
      content: 'Automated infrastructure savings captured in first 30 days (normalized 0–100 benchmark across pilot teams).',
      chartType: 'bar',
      data: [
        { label: 'TraceFlow', value: 94 },
        { label: 'Cast.ai', value: 68 },
        { label: 'Kubecost', value: 41 },
        { label: 'AWS Cost Explorer', value: 22 },
      ],
      ycPartnerTip:
        'Anchor competition around ONE customer outcome metric instead of generic 20-checkbox feature matrices.',
    },
    {
      type: 'list',
      tag: 'THE TEAM',
      title: 'Infra Engineers Who Built This at Scale',
      items: [
        'Rohan Verma · CEO — Former Staff Infra Eng at Razorpay; managed $14M/yr Kubernetes + ML cluster spend',
        'Elena Rostova · CTO — Ex-Datadog distributed tracing core; maintainer of 4.2K-star eBPF profiler',
        'Shipped TraceFlow v1 to 22 paid engineering orgs in 8 months with zero outside capital',
        'Full technical founder-market fit — 100% engineering built in-house',
      ],
      ycPartnerTip:
        'Keep the Team slide grounded in earned unfair advantages. Never pad slides with unrelated celebrity advisor names.',
    },
    {
      type: 'list',
      tag: 'THE ASK',
      title: 'Raising $1.5M Seed (Post-Money SAFE)',
      items: [
        '55% Engineering — deepen multi-cloud Azure/GCP & automated GPU spot orchestration',
        '30% Go-To-Market — developer-led FinOps audit campaigns & solutions engineering',
        '15% Compliance & Ops — SOC 2 Type II certification + 22 months cash runway',
        '18-Month Series A Milestone: $200K MRR ($2.4M ARR) · 75+ Enterprise Teams · 120% NRR',
      ],
      ycPartnerTip:
        'YC investors fund execution milestones, not vague runway requests. State exact $ raise, runway months, and Series A ARR target.',
    },
  ],
};

export const SAMPLE_INPUT_PRESETS = [
  {
    id: 'ai_finops',
    label: 'AI Infra (TraceFlow)',
    text: 'Startup: TraceFlow. We build an autonomous Kubernetes and GPU cloud cost autopilot for AI startups. Mid-size AI SaaS teams waste 38% ($380K/yr) on idle GPU clusters and over-provisioned nodes because passive dashboards only alert without fixing Terraform/K8s. TraceFlow installs in 12 mins via read-only IAM + eBPF and cuts bills 34% via auto-PRs. Traction: $48K MRR across 22 paying teams (+26% MoM), 118% NRR, 4.1 mo CAC payback. Pricing: $1.5K-$3.5K/mo, 84% gross margin, 11:1 LTV:CAC. Bottom-up beachhead: 25K AI startups x $26K ACV = $650M. Team: Ex-Razorpay Staff Infra & Ex-Datadog eBPF maintainer. Raising $1.5M Seed SAFE for $2.4M ARR milestone in 18 months.',
  },
  {
    id: 'b2b_fintech',
    label: 'FinTech Treasury',
    text: 'Startup: LedgerPulse. Automated GST reconciliation, vendor payout matching, and real-time cashflow forecasting for D2C and B2B companies in India & SEA. Finance teams spend 45 hours/month reconciling Razorpay, Stripe, bank statements, and Tally/Zoho Books CSVs, with 4.2% unnoticed settlement leakage. LedgerPulse connects via read-only bank/PG APIs and reconciles 99.4% of transactions automatically. Traction: $31K MRR, 38 mid-market businesses, 21% MoM growth, zero churn in 6 months. Pricing: $499-$1,499/mo, 88% gross margin. Team: Ex-Zoho Books PM + Ex-Paytm Payments Architect. Raising $1.2M Seed to hit $1.8M ARR in 18 months.',
  },
  {
    id: 'healthtech_ai',
    label: 'HealthTech Ops',
    text: 'Startup: ClinicFlow AI. Ambient voice intake, automated insurance pre-authorization, and WhatsApp patient follow-up co-pilot for multi-location clinics. Independent clinics lose 22% of appointment revenue to no-shows and spend 2.5 hrs/doctor daily on manual EMR charting. ClinicFlow cuts charting 70% and reduces no-shows by 41%. Traction: $27K MRR across 19 multi-doctor clinics, +19% MoM, 96% weekly active doctor retention. Pricing: $399/doctor/month. Raising $1M Seed for 60 clinic rollouts and HIPAA/DPDP audit completion.',
  },
];
