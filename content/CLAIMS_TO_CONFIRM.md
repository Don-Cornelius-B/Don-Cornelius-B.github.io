# Claims carried over from v1, for Don to confirm

Source: tag `v1` (`app/data/portfolio.js`, `app/locales/english.json`, `app/components/DocumentReader.jsx`).
Every record below is `confirmed: false` in `content/data.ts`. Flip it to `true` only after you check it.
Nothing here is new: if a line is not in v1 or in PORTFOLIO_V2_PLAN.md, it is not in the data.

## Update, 26 Dec 2026 (read this first)

`content/data.ts` was updated from Don's three resumes, public repos, the CNA letter and Ziro emails.
The numbered list below describes the earlier v1 seed data. Still open:

A. **Supply chain CI/CD and containers.** The resumes claim GitHub Actions validation and containerized
   components. The public repo's default branch has no workflow or Dockerfile. Left out of the project.
B. **Smart Rental Docker.** The resumes claim Docker-based isolation. No Dockerfile in the repo. Left out.
C. **Smart Rental data source.** Described as a telemetry simulator, per the repo README (resumes say IoT).
D. **Supply chain inputs.** Repo README: weather, traffic camera vision, news. Resumes and v1 say social media.
E. CMU SDK and TorchGeo are not in the supply chain repo's requirements. Left out.
F. Don confirmed: ReconcileOps and Eco-City solo; Caterpillar, ChallengeX and campus tour team projects.
   Still unconfirmed: "Developer" wording on the RAG agent and the two virtual labs.
G. No repos or demo videos for the Unity projects. Comp_lab and Chem-Lab on GitHub are empty, so not linked.

## Profile
1. Name "Don Cornelius B". (v1's resume view said "DON CORNELIUS BARNABAS": which do you want shown?)
2. Role "Cloud Systems & DevOps Engineer". (v1 also used "CSE Technologist".)
3. Summary: CSE undergrad at Sathyabama IST (2023–2027) specializing in Cloud Computing, DevOps Engineering and cloud-native systems. (Trimmed from v1; I dropped "for future scaling".)
4. Location: Chennai, Tamil Nadu, India.
5. Email: doncorneliuslivi@gmail.com (public on v1; **still OK to publish?**)
6. GitHub https://github.com/Don-Cornelius-B, LinkedIn https://linkedin.com/in/don-cornelius-livi/, live site https://don-cornelius-b.github.io
7. **Phone number: left out of all content.** A test fails if a phone-like number appears in `content/`.

## Multimodal AI Supply Chain Analysis
8. Period 02/2026 – 04/2026.
9. One-liner: detects supply chain disruptions by fusing real-time traffic, weather and social media data into a multimodal AI pipeline.
10. Problem: detect disruptions early across fragmented, high-volume logistics streams.
11. Your role: "Full-stack AI Engineer" (v1 label; plan says exact role is unconfirmed).
12. Highlights: unified risk scoring over traffic/weather/social feeds; React dashboard views for response and anomaly inspection; modularized pipeline components for reproducible model and API deployments.
13. Tech: React, Python, GitHub Actions, Multimodal AI, CMU SDK, TorchGeo (note "Multimodal AI" is a topic, not a tool).
14. Repo https://github.com/tanmaya-kamma/multimodal_ai is under a **teammate's** account. Credit line left as TODO.
15. GMU ChallengeX, 2nd place, 02/2026 – 04/2026; "8-week federal and industry hackathon with CNA and USDA".

## Smart Rental Tracking System
16. Period 08/2026.
17. One-liner: heavy-machinery telemetry/fleet portal with real-time IoT signal streaming, predictive maintenance modeling and 3D digital twin rendering.
18. Problem: real-time fleet monitoring with predictive maintenance for heavy rental machinery.
19. Role: "Systems + Full-stack Engineer".
20. Highlights: automated alert routing, AI health insights and KPI dashboards; Three.js digital twin, Node.js API and AI health engine.
21. Tech: React, Node.js/Express, Three.js, Tailwind CSS, Python.
22. Repo https://github.com/Don-Cornelius-B/Smart_Rental_Tracking_System_SDD
23. Caterpillar Hackathon, 2nd place, 08/2026, "24-hour university hackathon at Sathyabama IST". (v1 says "conducted by Caterpillar"; please confirm that wording.)

## Portfolio v2 and AutoGuard-Loop
24. Portfolio v2: repo and live links are the v1 site's; tech list (Next.js, React Three Fiber, TypeScript, Tailwind, GSAP) is the stack actually installed now. All descriptive text is TODO.
25. AutoGuard-Loop: from PORTFOLIO_V2_PLAN.md only: final year project, in progress, Argo CD + Kyverno. Everything else is TODO. v1 listed Argo CD and Kyverno as skills, nothing about this project.

## Education and achievements
26. Sathyabama IST, B.E. Computer Science and Engineering, 2023 – 2027, Chennai; specialization in Cloud Computing and DevOps Engineering.
27. Zion Matriculation Higher Secondary School, Higher Secondary, 2021 – 2023, "India"; focus on Mathematics and Computer Science.
28. The two hackathon placements above (items 15 and 23).

## Left out on purpose (v1 said it, I did not carry it)
- **Satellite data**: v1's project file said "real-time satellite traffic feeds" and "spatio-temporal satellite data analysis". The plan flags it; the other v1 views do not say it.
- **WebSocket / billing logs**: v1's project file mentions WebSocket telemetry streaming and "billing logs". Plan flags it.
- **Extra Smart Rental outcome**: "Co-engineered production-ready prototypes and multimodal AI architectures within a multidisciplinary team" was copied from the ChallengeX project in v1, so I dropped it.
- **GitHub Actions workflow claims** for the supply-chain project ("verifying ingestion pipelines on every merge"): not carried (tech tag GitHub Actions is).
- **v1 portfolio as a separate project** ("Interactive Developer Portfolio Platform", 06/2026 – Present, Web Audio, "zero hydration errors", "zero-downtime"): the plan has "Portfolio v2" instead. Do you also want v1 listed?
- **"Principles"** (Systems First, Ship with Confidence, Measure Then Optimize): marketing copy, no evidence behind it.
- **Skills**: v1 had three conflicting lists. Not carried; a TODO stands in.
  - portfolio.js: Python, Bash, JavaScript/TypeScript, C++; Docker, Containers, GitHub Actions, CI/CD, Microsoft Azure, Linux; React, Next.js, Node.js/Express, Three.js, Tailwind.
  - terminal: AWS, Docker, Kubernetes, Terraform, GitHub Actions, CI/CD; Python, Node.js, Express, REST, Microservices; React, Next.js 15, Three.js, Tailwind; TorchGeo, CMU SDK, Multimodal AI, IoT Telemetry.
  - file viewer / PDF: Kubernetes, Docker, Argo CD, Jenkins, GitHub Actions, Kyverno, Python, Bash, Linux, WSL2, React, Node.js, FastAPI, WebSockets.
  - AWS, Terraform, Azure, Jenkins, FastAPI, C++ each appear in only one list.
- Phone number (see 7).
