import { todo } from './todo.ts';

/**
 * SEED CONTENT. Everything with `confirmed: false` was carried over from the v1 site
 * (tag `v1`) and still needs Don's approval. See content/CLAIMS_TO_CONFIRM.md.
 * Never add facts here that Don has not provided.
 */
export const rawContent = {
  profile: {
    name: 'Don Cornelius B',
    role: 'Cloud Systems & DevOps Engineer',
    summary:
      'Computer Science and Engineering undergraduate at Sathyabama Institute of Science and Technology (2023–2027) specializing in Cloud Computing, DevOps Engineering, and cloud-native systems.',
    location: 'Chennai, Tamil Nadu, India',
    email: 'doncorneliuslivi@gmail.com',
    links: {
      github: 'https://github.com/Don-Cornelius-B',
      linkedin: 'https://linkedin.com/in/don-cornelius-livi/',
      live: 'https://don-cornelius-b.github.io',
    },
    resume: {
      path: '/Don_Cornelius_B_Resume.pdf',
      note: todo('replace public/Don_Cornelius_B_Resume.pdf before launch: it still contains the phone number and describes the old site'),
    },
    confirmed: false,
  },

  skills: {
    groups: [
      {
        category: todo('one true skills list (v1 had three conflicting lists, see CLAIMS_TO_CONFIRM.md)'),
        skills: [todo('final skills, grouped')],
      },
    ],
    confirmed: false,
  },

  projects: [
    {
      id: 'multimodal-supply-chain',
      name: 'Multimodal AI Supply Chain Analysis',
      district: 'cloud',
      status: 'done',
      period: '02/2026 – 04/2026',
      oneLine:
        'Situational awareness application that detects supply chain disruptions by fusing real-time traffic, weather, and social media data into a multimodal AI pipeline.',
      problem: 'Detect disruptions early across fragmented, high-volume logistics data streams.',
      myRole: 'Full-stack AI Engineer',
      highlights: [
        'Integrated heterogeneous traffic, weather, and social feeds for unified risk scoring.',
        'Delivered React dashboard views for rapid response and anomaly inspection.',
        'Modularized pipeline components for reproducible model and API deployments.',
      ],
      tech: ['React', 'Python', 'GitHub Actions', 'Multimodal AI', 'CMU SDK', 'TorchGeo'],
      links: { repo: 'https://github.com/tanmaya-kamma/multimodal_ai' },
      credits: [todo('teammates / credit for the team repo (it lives under a teammate account)')],
      hackathon: { event: 'George Mason University ChallengeX', placement: '2nd place', date: '02/2026 – 04/2026' },
      confirmed: false,
    },
    {
      id: 'smart-rental-tracking',
      name: 'Smart Rental Tracking System',
      district: 'cloud',
      status: 'done',
      period: '08/2026',
      oneLine:
        'Telemetry and fleet intelligence portal for heavy machinery tracking, combining real-time IoT signal streaming, predictive maintenance modeling, and 3D digital twin rendering.',
      problem: 'Enable real-time fleet monitoring with predictive maintenance for heavy rental machinery.',
      myRole: 'Systems + Full-stack Engineer',
      highlights: [
        'Functional system with automated alert routing, AI health insights, and operational KPI dashboards.',
        'Three.js digital twin, Node.js API, and an AI health engine.',
      ],
      tech: ['React', 'Node.js/Express', 'Three.js', 'Tailwind CSS', 'Python'],
      links: { repo: 'https://github.com/Don-Cornelius-B/Smart_Rental_Tracking_System_SDD' },
      hackathon: { event: 'Caterpillar Hackathon (Sathyabama IST, 24 hours)', placement: '2nd place', date: '08/2026' },
      confirmed: false,
    },
    {
      id: 'portfolio-v2',
      name: 'Portfolio v2 (this site)',
      district: 'cloud',
      status: 'in-progress',
      oneLine: todo('write after the site is built'),
      problem: todo('write after the site is built'),
      myRole: todo('write after the site is built'),
      highlights: [todo('write after the site is built')],
      tech: ['Next.js', 'React Three Fiber', 'TypeScript', 'Tailwind CSS', 'GSAP'],
      links: { repo: 'https://github.com/Don-Cornelius-B/Don-Cornelius-B.github.io' },
      confirmed: false,
    },
    {
      id: 'autoguard-loop',
      name: 'AutoGuard-Loop',
      district: 'cloud',
      status: 'in-progress',
      context: 'Final year project',
      oneLine: todo('one line on what AutoGuard-Loop does'),
      problem: todo('the problem it solves'),
      myRole: todo('your role'),
      highlights: [todo('what you built / results so far')],
      tech: ['Argo CD', 'Kyverno'],
      links: { repo: todo('repo link, or leave out') },
      credits: [todo('teammates and project guide')],
      confirmed: false,
    },
  ],

  education: [
    {
      id: 'sathyabama',
      institution: 'Sathyabama Institute of Science and Technology',
      degree: 'B.E. Computer Science and Engineering',
      period: '2023 – 2027',
      location: 'Chennai, India',
      detail: 'Specialization in Cloud Computing and DevOps Engineering.',
      confirmed: false,
    },
    {
      id: 'zion',
      institution: 'Zion Matriculation Higher Secondary School',
      degree: 'Higher Secondary',
      period: '2021 – 2023',
      location: 'India',
      detail: 'Focus on Mathematics and Computer Science.',
      confirmed: false,
    },
  ],

  achievements: [
    {
      id: 'gmu-challengex',
      title: 'ChallengeX, 2nd place',
      org: 'George Mason University',
      date: '02/2026 – 04/2026',
      detail: '8-week federal and industry hackathon with CNA and USDA.',
      projectId: 'multimodal-supply-chain',
      confirmed: false,
    },
    {
      id: 'caterpillar-hackathon',
      title: 'Caterpillar Hackathon, 2nd place',
      org: 'Sathyabama Institute of Science and Technology',
      date: '08/2026',
      detail: '24-hour university hackathon conducted by Caterpillar.',
      projectId: 'smart-rental-tracking',
      confirmed: false,
    },
  ],

  pending: [
    { id: 'arcade-games', area: 'Arcade Quarter', what: todo('game dev projects: name, one line, tech, link, playable or demo, your role') },
    { id: 'other-hackathons', area: 'Hackathon Stadium', what: todo('other hackathon projects: name, one line, tech, link, your role, event and result') },
    { id: 'skills', area: 'Skills', what: todo('one true skills list') },
    { id: 'resume-pdf', area: 'Resume PDF', what: todo('replace the PDF in public/ (contains phone number, describes the old site)') },
    { id: 'audio-rights', area: 'Workshop music', what: todo('confirm you may host each track in public/audio/') },
  ],
};
