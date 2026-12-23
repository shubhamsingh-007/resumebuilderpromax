import { CONTACT_ORDER, type StarterSection } from "./resume-starters";

export interface SampleResumeContent {
  personal: {
    fullName: string;
    title: string;
    photo: string;
    contactOrder: string[];
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    website: string;
  };
  sections: StarterSection[];
}

const SAMPLE_PROFILES: SampleResumeContent[] = [
  {
    personal: {
      fullName: "Jordan Alvarez",
      title: "Senior Software Engineer",
      photo: "",
      contactOrder: [...CONTACT_ORDER],
      email: "jordan.alvarez@example.com",
      phone: "+1 (617) 555-0142",
      location: "Cambridge, MA",
      linkedin: "",
      website: "",
    },
    sections: [
      {
        id: "sec-summary",
        type: "summary",
        kind: "summary",
        title: "Summary",
        visible: true,
        column: "main",
        summaryVisible: true,
        summaryText:
          "Senior Software Engineer with **6+ years of experience** designing high-throughput distributed backend systems, developer platforms, and cloud infrastructure serving **2.5M+ monthly active users**. Proven record of slashing tail latency, cutting cloud spend by **$420K+ annually**, and mentoring cross-functional engineering squads through zero-downtime platform migrations.",
      },
      {
        id: "sec-exp",
        type: "experience",
        kind: "experience",
        title: "Experience",
        visible: true,
        column: "main",
        items: [
          {
            id: "exp-1",
            role: "Senior Software Engineer",
            org: "Meridian Cloud Systems",
            location: "Boston, MA",
            startDate: "2022-07",
            endDate: "",
            present: true,
            visible: true,
            description:
              "• Architected an event-driven ingestion pipeline in **Go and Apache Kafka**, cutting p99 query latency by **48%** across **180M daily telemetry events**.\n• Led zero-downtime migration of **14 core microservices** from legacy VMs to multi-region Kubernetes, reducing annual AWS compute spend by **$420K**.\n• Designed an automated canary rollout and rollback framework adopted by **6 engineering squads**, lowering mean time to recovery from **40 minutes to under 4 minutes**.\n• Spearheaded multi-tenant rate-limiting and circuit-breaker middleware that eliminated cascading outages during **4x seasonal traffic spikes**.\n• Mentored **5 junior and mid-level engineers** through weekly architecture design reviews and established RFC templates used across a 45-person org.",
          },
          {
            id: "exp-2",
            role: "Software Engineer",
            org: "Northstar Financial Technologies",
            location: "New York, NY",
            startDate: "2020-06",
            endDate: "2022-06",
            present: false,
            visible: true,
            description:
              "• Built real-time double-entry ledger reconciliation APIs in **TypeScript and PostgreSQL** processing **$1.8B+ in annual transaction volume** at **99.99% uptime**.\n• Engineered a self-serve partner developer sandbox and OpenAPI SDK generator that shortened enterprise onboarding from **3 weeks to 2 days**.\n• Optimized high-contention settlement queries via composite indexing and read replicas, reducing database CPU utilization by **62%**.\n• Collaborated with Security and Compliance teams to achieve **SOC 2 Type II** certification with zero engineering audit findings.",
          },
          {
            id: "exp-3",
            role: "Software Engineering Intern",
            org: "Beacon Robotics Lab",
            location: "Cambridge, MA",
            startDate: "2019-06",
            endDate: "2019-08",
            present: false,
            visible: true,
            description:
              "• Developed a C++ and Python telemetry replay tool for autonomous warehouse robots, accelerating regression test cycles by **3.5x**.\n• Reduced WebSocket dashboard memory footprint by **55%** for fleet operators monitoring **200+ concurrent units**.",
          },
        ],
      },
      {
        id: "sec-proj",
        type: "projects",
        kind: "projects",
        title: "Projects & Research",
        visible: true,
        column: "main",
        items: [
          {
            id: "proj-1",
            role: "RaftKV — Open-Source Distributed Cache",
            org: "MIT CSAIL Undergraduate Research",
            location: "Cambridge, MA",
            startDate: "2019-09",
            endDate: "2020-05",
            present: false,
            visible: true,
            description:
              "• Implemented a Raft-backed key-value store in **Rust** achieving **110K ops/sec** on a 5-node cluster with automatic leader failover and snapshot compaction.\n• Benchmarked tail-latency tradeoffs under synthetic network partitions and published reproducible chaos-testing harnesses.",
          },
          {
            id: "proj-2",
            role: "QueryLens — SQL Execution Plan Visualizer",
            org: "MIT 6.830 Database Systems",
            location: "Cambridge, MA",
            startDate: "2019-02",
            endDate: "2019-05",
            present: false,
            visible: true,
            description:
              "• Built an interactive PostgreSQL `EXPLAIN ANALYZE` visualizer in **React and TypeScript** highlighting sequential scans, join skew, and index recommendations.",
          },
        ],
      },
      {
        id: "sec-edu",
        type: "education",
        kind: "education",
        title: "Education",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "edu-1",
            role: "B.S. in Computer Science & Engineering",
            org: "Massachusetts Institute of Technology (MIT)",
            location: "Cambridge, MA",
            startDate: "2016-09",
            endDate: "2020-05",
            present: false,
            visible: true,
            description:
              "GPA: 4.9/5.0 · Teaching Assistant for 6.824 Distributed Systems · Coursework: Distributed Systems, Algorithms, Operating Systems, Database Systems, Machine Learning.",
          },
        ],
      },
      {
        id: "sec-skills",
        type: "skills",
        kind: "skills",
        title: "Skills",
        visible: true,
        column: "sidebar",
        skills: [
          {
            id: "sk-1",
            group: "Languages",
            items: "Go, TypeScript, Python, Rust, SQL, C++, Bash",
            visible: true,
          },
          {
            id: "sk-2",
            group: "Systems & Data",
            items: "Apache Kafka, PostgreSQL, Redis, gRPC, GraphQL, ClickHouse, Elasticsearch",
            visible: true,
          },
          {
            id: "sk-3",
            group: "Cloud & DevOps",
            items:
              "Kubernetes, AWS (EKS, RDS, S3, Lambda), Docker, Terraform, Prometheus, OpenTelemetry",
            visible: true,
          },
        ],
      },
      {
        id: "sec-awards",
        type: "awards",
        kind: "awards",
        title: "Honors & Awards",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "aw-1",
            role: "Tau Beta Pi Engineering Honor Society",
            org: "MIT Massachusetts Beta Chapter",
            location: "Cambridge, MA",
            startDate: "2019-04",
            endDate: "",
            present: false,
            visible: true,
            description: "",
          },
          {
            id: "aw-2",
            role: "1st Place — HackMIT Infrastructure Track",
            org: "Massachusetts Institute of Technology",
            location: "Cambridge, MA",
            startDate: "2018-09",
            endDate: "",
            present: false,
            visible: true,
            description: "",
          },
        ],
      },
    ],
  },
  {
    personal: {
      fullName: "Maya Lin",
      title: "Senior Product Manager",
      photo: "",
      contactOrder: [...CONTACT_ORDER],
      email: "maya.lin@example.com",
      phone: "+1 (617) 555-0198",
      location: "Cambridge, MA",
      linkedin: "",
      website: "",
    },
    sections: [
      {
        id: "sec-summary",
        type: "summary",
        kind: "summary",
        title: "Summary",
        visible: true,
        column: "main",
        summaryVisible: true,
        summaryText:
          "Senior Product Manager with **6+ years of experience** scaling B2B SaaS analytics and fintech checkout products from 0-to-1 to **$30M+ ARR**. Combines rigorous A/B experimentation, SQL-backed funnel diagnostics, and executive stakeholder alignment to drive net dollar retention and enterprise adoption.",
      },
      {
        id: "sec-exp",
        type: "experience",
        kind: "experience",
        title: "Experience",
        visible: true,
        column: "main",
        items: [
          {
            id: "exp-1",
            role: "Senior Product Manager",
            org: "Harbor Analytics",
            location: "Boston, MA",
            startDate: "2022-03",
            endDate: "",
            present: true,
            visible: true,
            description:
              "• Owned multi-year product roadmap and P&L for the self-serve analytics suite (**$18M ARR**), lifting 90-day enterprise retention from **78% to 91%**.\n• Led an 18-person cross-functional pod across Engineering, Design, and Data Science to ship an automated workflow builder adopted by **62% of active accounts** within 6 months.\n• Designed and evaluated **25+ pricing, packaging, and onboarding experiments**, increasing trial-to-paid conversion by **19%** and expansion ARR by **$3.2M**.\n• Partnered with Enterprise Sales on **30+ Fortune 500 executive briefings**, closing **$4.8M in net-new annual contracts**.\n• Introduced quarterly voice-of-customer synthesis across support tickets and NPS verbatims, cutting top-5 UX friction tickets by **41%**.",
          },
          {
            id: "exp-2",
            role: "Product Manager",
            org: "Atlas Commerce",
            location: "San Francisco, CA",
            startDate: "2019-08",
            endDate: "2022-02",
            present: false,
            visible: true,
            description:
              "• Launched one-click checkout across **4,200 merchant storefronts**, driving **$45M in incremental GMV** and lifting mobile checkout completion by **14%** in Year 1.\n• Authored detailed PRDs, API specs, and go-to-market playbooks for international multi-currency settlements across **12 European and APAC markets**.\n• Synthesized **120+ merchant discovery interviews** into a prioritized 4-quarter roadmap approved unanimously by the executive leadership team.\n• Collaborated with Risk Engineering to tune fraud-scoring thresholds, reducing false-positive declines by **28%** without increasing chargebacks.",
          },
          {
            id: "exp-3",
            role: "Associate Product Manager Intern",
            org: "Vanguard Health Technologies",
            location: "Boston, MA",
            startDate: "2018-06",
            endDate: "2018-08",
            present: false,
            visible: true,
            description:
              "• Defined patient scheduling mobile redesign wireframes validated through **40 moderated usability sessions**, cutting appointment booking time by **35%**.\n• Built an Amplitude activation funnel dashboard adopted by **3 clinical product teams** to monitor weekly retention cohorts.",
          },
        ],
      },
      {
        id: "sec-org",
        type: "organisations",
        kind: "organisations",
        title: "Leadership & Activities",
        visible: true,
        column: "main",
        items: [
          {
            id: "org-1",
            role: "Co-President",
            org: "Harvard Undergraduate Women in Business",
            location: "Cambridge, MA",
            startDate: "2018-01",
            endDate: "2019-05",
            present: false,
            visible: true,
            description:
              "• Directed an annual national leadership conference for **800+ students** and **45 corporate sponsors**, raising **$140K** in sponsorships.\n• Managed an executive board of **14 directors** and launched a mentorship program pairing **120 freshmen** with alumni product leaders.",
          },
        ],
      },
      {
        id: "sec-edu",
        type: "education",
        kind: "education",
        title: "Education",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "edu-1",
            role: "A.B. in Economics, Secondary in Computer Science",
            org: "Harvard University",
            location: "Cambridge, MA",
            startDate: "2015-09",
            endDate: "2019-05",
            present: false,
            visible: true,
            description:
              "Magna Cum Laude · GPA: 3.92/4.00 · John Harvard Scholar · Thesis on Two-Sided Marketplace Pricing Dynamics.",
          },
        ],
      },
      {
        id: "sec-skills",
        type: "skills",
        kind: "skills",
        title: "Skills",
        visible: true,
        column: "sidebar",
        skills: [
          {
            id: "sk-1",
            group: "Product Strategy",
            items:
              "Roadmapping, A/B Testing, Pricing & Packaging, PRDs, Go-To-Market, Customer Discovery, OKRs",
            visible: true,
          },
          {
            id: "sk-2",
            group: "Analytics & Data",
            items: "SQL, Amplitude, Mixpanel, Tableau, Looker, Cohort Analysis, Funnel Diagnostics",
            visible: true,
          },
          {
            id: "sk-3",
            group: "Collaboration & Design",
            items: "Figma, Jira, Linear, Notion, Confluence, Salesforce, Postman",
            visible: true,
          },
        ],
      },
      {
        id: "sec-certs",
        type: "certifications",
        kind: "certifications",
        title: "Certifications",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "cert-1",
            role: "Product Strategy & Growth Series",
            org: "Reforge",
            location: "",
            startDate: "2023-05",
            endDate: "",
            present: false,
            visible: true,
            description: "",
          },
          {
            id: "cert-2",
            role: "Certified Scrum Product Owner (CSPO)",
            org: "Scrum Alliance",
            location: "",
            startDate: "2021-03",
            endDate: "",
            present: false,
            visible: true,
            description: "",
          },
        ],
      },
    ],
  },
  {
    personal: {
      fullName: "Daniel Okafor",
      title: "Senior Data Scientist & Strategy Analyst",
      photo: "",
      contactOrder: [...CONTACT_ORDER],
      email: "daniel.okafor@example.com",
      phone: "+1 (617) 555-0174",
      location: "Boston, MA",
      linkedin: "",
      website: "",
    },
    sections: [
      {
        id: "sec-summary",
        type: "summary",
        kind: "summary",
        title: "Summary",
        visible: true,
        column: "main",
        summaryVisible: true,
        summaryText:
          "Quantitative Data Scientist and Strategy Analyst with **5+ years of experience** building production forecasting models, causal inference frameworks, and executive decision pipelines across climate tech and management consulting. Track record of translating statistical research into **$20M+ in verified operational savings**.",
      },
      {
        id: "sec-exp",
        type: "experience",
        kind: "experience",
        title: "Experience",
        visible: true,
        column: "main",
        items: [
          {
            id: "exp-1",
            role: "Senior Data Scientist",
            org: "Solstice Grid Intelligence",
            location: "Boston, MA",
            startDate: "2023-01",
            endDate: "",
            present: true,
            visible: true,
            description:
              "• Developed probabilistic demand-forecasting models in **Python (PyTorch, LightGBM)** across 18 regional grids, reducing day-ahead forecast error by **27%**.\n• Deployed an automated anomaly-detection pipeline monitoring **12,000 smart substations** in real time, saving utility partners **$6.4M annually** in peak-load penalties.\n• Re-architected feature engineering pipelines using **dbt, Snowflake, and Airflow**, cutting daily model training runtime from **4.5 hours to 28 minutes**.\n• Partnered with Product and Utility Operations to define model drift alerts and SLA dashboards reviewed weekly by C-level client sponsors.",
          },
          {
            id: "exp-2",
            role: "Business Analyst",
            org: "Charles River Strategy Group",
            location: "Boston, MA",
            startDate: "2020-09",
            endDate: "2022-12",
            present: false,
            visible: true,
            description:
              "• Built multi-echelon supply-chain optimization models for a **Fortune 100 healthcare client**, identifying **$14M in inventory working-capital reductions**.\n• Conducted pricing elasticity and churn segmentation studies across **3.2M retail subscribers**, informing a tiered retention campaign that boosted LTV by **11%**.\n• Authored executive slide decks and financial sensitivity models presented to Board of Directors across **6 North American distribution hubs**.\n• Automated weekly KPI reporting in SQL and Tableau, reclaiming **18 analyst hours per week** across the engagement team.",
          },
          {
            id: "exp-3",
            role: "Graduate Research Assistant",
            org: "MIT Laboratory for Information & Decision Systems",
            location: "Cambridge, MA",
            startDate: "2019-09",
            endDate: "2020-06",
            present: false,
            visible: true,
            description:
              "• Researched Bayesian time-series methods for solar microgrid dispatch under weather uncertainty, outperforming baseline ARIMA benchmarks by **22%**.\n• Co-authored a workshop paper accepted at NeurIPS Climate Change AI symposium and released reproducible Python benchmarks.",
          },
        ],
      },
      {
        id: "sec-edu",
        type: "education",
        kind: "education",
        title: "Education",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "edu-1",
            role: "M.Eng. in Electrical Engineering & Computer Science",
            org: "Massachusetts Institute of Technology (MIT)",
            location: "Cambridge, MA",
            startDate: "2019-09",
            endDate: "2020-06",
            present: false,
            visible: true,
            description:
              "GPA: 4.9/5.0 · Thesis: Probabilistic Load Forecasting for Renewable Microgrids.",
          },
          {
            id: "edu-2",
            role: "B.S. in Mathematics & Computer Science",
            org: "Harvard University",
            location: "Cambridge, MA",
            startDate: "2015-09",
            endDate: "2019-05",
            present: false,
            visible: true,
            description:
              "Cum Laude · GPA: 3.88/4.00 · Coursework: Statistical Inference, Optimization, Econometrics.",
          },
        ],
      },
      {
        id: "sec-skills",
        type: "skills",
        kind: "skills",
        title: "Skills",
        visible: true,
        column: "sidebar",
        skills: [
          {
            id: "sk-1",
            group: "Data Science & ML",
            items:
              "Python, R, SQL, PyTorch, LightGBM, scikit-learn, Time-Series Forecasting, Causal Inference",
            visible: true,
          },
          {
            id: "sk-2",
            group: "Data Engineering & BI",
            items: "Snowflake, dbt, Apache Airflow, Spark, Tableau, Power BI, BigQuery, AWS",
            visible: true,
          },
          {
            id: "sk-3",
            group: "Strategy & Modeling",
            items:
              "Financial Modeling, Pricing Elasticity, Supply-Chain Optimization, Executive Storytelling",
            visible: true,
          },
        ],
      },
      {
        id: "sec-pub",
        type: "publications",
        kind: "publications",
        title: "Publications & Honors",
        visible: true,
        column: "sidebar",
        items: [
          {
            id: "pub-1",
            role: "Probabilistic Load Forecasting for Renewable Microgrids",
            org: "NeurIPS Climate Change AI Workshop",
            location: "Cambridge, MA",
            startDate: "2020-06",
            endDate: "",
            present: false,
            visible: true,
            description: "",
          },
        ],
      },
    ],
  },
];

/**
 * Picks a random full-page MIT/Harvard-caliber fictional sample resume, avoiding
 * repeating the currently displayed sample persona when possible.
 */
export function createRandomSampleContent(excludeFullName?: string): SampleResumeContent {
  const candidates = SAMPLE_PROFILES.filter(
    (p) =>
      !excludeFullName ||
      p.personal.fullName.toLowerCase() !== excludeFullName.trim().toLowerCase(),
  );
  const pool = candidates.length > 0 ? candidates : SAMPLE_PROFILES;
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? SAMPLE_PROFILES[0]!;
  return JSON.parse(JSON.stringify(chosen)) as SampleResumeContent;
}
