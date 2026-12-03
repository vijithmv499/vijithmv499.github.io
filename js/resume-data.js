// Single source of truth for everything the page shows. Edit here, nowhere else.
const RESUME = {
  person: {
    name: 'Vijith M V',
    title: 'Senior Backend Engineer',
    location: 'Bengaluru, India (Remote)',
    careerStart: '2013-09',
    availability: 'Available for contract and consulting work, remote',
    summary:
      'Backend engineer with 13 years of experience, including 7+ years of Ruby on Rails in large production codebases and deep, hands-on work with PostgreSQL, MySQL and Microsoft SQL Server across fintech and capital markets. Has run online schema changes on large MySQL tables with Percona Toolkit, studied PostgreSQL internals (WAL, logical replication) to build Debezium CDC audit pipelines, and led a zero-downtime data migration off a 20-year-old SQL Server system. Mentors junior engineers through pairing and PR review, practices TDD, and has worked fully remote with US teams through written, asynchronous communication.',
    contact: [
      { channel: 'email', value: 'vijiths2c@gmail.com', href: 'mailto:vijiths2c@gmail.com' },
      { channel: 'linkedin', value: 'linkedin.com/in/vijith-mv', href: 'https://www.linkedin.com/in/vijith-mv' },
      { channel: 'github', value: 'github.com/vijithmv499', href: 'https://github.com/vijithmv499' },
    ],
  },

  metrics: [
    { value: '13 yrs', metric: 'building production backends', source: 'since 2013' },
    { value: '~18K RPM', metric: 'core banking services on PostgreSQL', source: 'Navi' },
    { value: '~4,000 msg/s', metric: 'Kafka throughput monitored', source: 'Navi' },
    { value: '100K loans / 5 min', metric: 'collections voice bot processing', source: 'Navi' },
    { value: '5x traffic', metric: 'platform scaled to handle', source: 'Scripbox' },
    { value: '₹3M / yr', metric: 'saved by payments vendor migration', source: 'Scripbox' },
    { value: '50%+', metric: 'pipeline runtime cut', source: 'HData' },
    { value: '0 downtime', metric: 'migration off a 20-year-old SQL Server', source: 'Jack in the Box' },
  ],

  jobs: [
    {
      id: 1,
      migration: '20130901_create_foradian',
      company: 'Foradian Technologies',
      role: 'Software Engineer',
      location: 'Bengaluru',
      start: '2013-09',
      end: '2016-06',
      projects: [
        {
          name: 'Uzity & fluxday',
          domain: 'EdTech / Productivity',
          bullets: [
            'Built Uzity, a full-stack Rails Learning Management System, from the ground up.',
            'Co-built fluxday (fluxday.io), an open-source OKR-based productivity and task-management tool for small organizations.',
          ],
          tech: ['Ruby on Rails', 'MySQL', 'MariaDB', 'Backbone.js'],
        },
      ],
    },
    {
      id: 2,
      migration: '20160701_add_mavenhive',
      company: 'Mavenhive Technologies',
      role: 'Senior Associate (Consultant)',
      location: 'Bengaluru',
      start: '2016-07',
      end: '2019-12',
      projects: [
        {
          name: 'Zinc Learning Labs — Vocabulary Learning Platform',
          domain: 'EdTech, US · fully remote, async',
          period: 'Jul 2016 – Jun 2017',
          bullets: [
            'Built Rails-based games and quizzes improving English and French vocabulary for middle- and high-school students.',
            'Key contributor to the AngularJS → ReactJS front-end migration.',
          ],
          tech: ['Ruby on Rails', 'PostgreSQL', 'Redis', 'ReactJS', 'New Relic', 'Sentry'],
        },
        {
          name: 'Go-Jek — Leading Super App',
          domain: 'Indonesia',
          period: 'Jul 2017 – Apr 2019',
          bullets: [
            'Extracted the driver-installments microservice from the Rails driver-management monolith and built driver document-verification workflows.',
            'Automated ticket resolution during the Zendesk → Salesforce migration; key member scaling ops-tech applications to 3 new countries.',
          ],
          tech: ['Ruby on Rails', 'Go', 'Clojure', 'PostgreSQL', 'Redis', 'Apache Kafka', 'Sentry', 'New Relic', 'Grafana'],
        },
        {
          name: 'Circles.Life — Virtual Mobile Network Operator',
          domain: 'Telecom, Singapore',
          period: 'Apr 2019 – Dec 2019',
          bullets: ['Led backend API development for a forex card product from inception to internal launch.'],
          tech: ['Go', 'MySQL', 'Redis', 'New Relic', 'Kibana'],
        },
      ],
    },
    {
      id: 3,
      migration: '20191201_add_navi',
      company: 'Navi Technologies',
      role: 'Lead Software Engineer',
      location: 'Bengaluru',
      start: '2019-12',
      end: '2021-04',
      projects: [
        {
          name: 'Core Banking Platform',
          domain: 'Fintech, India',
          bullets: [
            'Part of the 0-to-1 team that built a proprietary core banking platform on a distributed, high-reliability architecture — MVP launched within 3 months.',
            'Owned core domain services (accounting, master data, product information, collections, customer support) on PostgreSQL sustaining ~18K RPM, plus Kafka monitoring at ~4,000 messages/sec and auth/security at ~8K RPM.',
            'Designed an audit-trail framework across services: studied PostgreSQL internals (WAL, logical replication) to implement Debezium CDC streaming changes from many service databases through Kafka into a single audit store.',
            'Built automated customer notifications and a collections voice bot — processing 100K loans in 5 minutes and reducing recovery expenses.',
          ],
          tech: ['Spring Boot', 'Spring Security', 'PostgreSQL', 'Debezium', 'Apache Kafka', 'Redis', 'ZooKeeper', 'GoCD'],
        },
      ],
    },
    {
      id: 4,
      migration: '20210601_add_beskar',
      company: 'Beskar Technologies',
      role: 'Lead Consultant',
      location: 'Bengaluru (Remote)',
      start: '2021-06',
      end: '2025-10',
      summary:
        'Hands-on lead consultant for fintech, capital-markets, data and QSR clients — owning design, development, databases and infrastructure end to end, while practicing TDD and mentoring client teams.',
      projects: [
        {
          name: 'Scripbox — Mutual Fund & Financial Services Platform',
          domain: 'Fintech, India',
          bullets: [
            'Mentored, paired with and reviewed PRs of junior engineers; trained and onboarded new team members.',
            'Sole owner of the payments module in a large Ruby on Rails monolith; migrated payment processing and mandate registration to an industry-leading vendor, removing file-based processing and cutting costs by ₹3M (≈ $36K) per year.',
            'Resolved large-scale database migration issues on production MySQL; adopted Percona Toolkit (pt-online-schema-change) for DDL changes on large tables, avoiding locking and failed migrations and staying backward compatible with running code during Rails deployments.',
            'Scaled the platform to handle 5x traffic by tuning long-running daily jobs, moving third-party callbacks to a queue-backed serverless processor, and adding performance dashboards.',
            'Implemented SEBI regulatory changes including MIS reporting; key member of the order-management migration from the RTA channel to NSE.',
          ],
          tech: ['Ruby on Rails', 'MySQL', 'Percona Toolkit', 'Redis', 'Apache Kafka', 'AWS SQS', 'Kubernetes', 'GitLab CI', 'Sentry', 'Graylog'],
        },
        {
          name: 'Jack in the Box — Restaurant Store Management System',
          domain: 'QSR, US · fully remote, async',
          bullets: [
            'Led a zero-downtime migration off a 20-year-old Microsoft SQL Server system to a modern database, keeping both systems backward compatible and running in parallel.',
            'Wrote and reviewed a large set of complex stored procedures to migrate historical data and sync live changes from the legacy database to the new one.',
            'Extended the backend for the Del Taco acquisition; published live data updates and on-demand history downstream.',
          ],
          tech: ['Microsoft SQL Server', 'ASP.NET', 'Python', 'DynamoDB', 'AWS SQS', 'AWS SNS', 'Kubernetes', 'Helm', 'Terraform', 'CircleCI', 'Datadog', 'OpsGenie'],
        },
        {
          name: 'HData — US Regulatory Data Platform',
          domain: 'Data Analytics, US · fully remote, async',
          bullets: [
            'Mentored, paired with and reviewed PRs of junior engineers on a fully remote US team with minimal time-zone overlap; collaboration was mainly written and asynchronous.',
            'Built large-scale Dagster-orchestrated pipelines moving US regulatory data into Elasticsearch, Snowflake and S3; cut runtimes by 50%+ through multi-threading and Scrapy tuning.',
          ],
          tech: ['Python', 'Scrapy', 'Dagster', 'Snowflake', 'DBT', 'Elasticsearch', 'AWS Lambda', 'AWS S3', 'AWS SQS', 'AWS EKS', 'GitLab CI'],
        },
        {
          name: 'Trading Platform — Back-office & Infrastructure Modernization',
          domain: 'Capital Markets',
          bullets: [
            'Senior technical anchor: mentored junior engineers through daily pairing, design feedback and PR reviews; documented architecture and technical decisions as written design docs.',
            'Led a reusable Python workflow framework (gRPC server, dependency-ordered tasks, plugin-based processor discovery) from design through adoption as the base for business-critical Beginning-of-Day and End-of-Day workflows.',
            'Built the back-office application on Frappe (Python) and PostgreSQL, plus audit frameworks covering API activity and database-level changes for compliance and traceability.',
            'Built a high-performance Go service ingesting live market tick data and publishing it to NATS streams for real-time processing.',
            'Owned the complete AWS infrastructure (Terraform, ECS, Bitbucket Pipelines) and platform observability (OpenTelemetry, Prometheus, Grafana, Loki, Tempo).',
          ],
          tech: ['Python', 'Go', 'Frappe', 'PostgreSQL', 'Redis', 'NATS', 'gRPC', 'AWS ECS', 'Terraform', 'OpenTelemetry', 'Grafana', 'Prometheus', 'Loki', 'Tempo', 'Bitbucket Pipelines'],
        },
      ],
    },
    {
      id: 5,
      migration: '20251101_add_equinox',
      company: 'Equinox Solutions',
      role: 'Contract Software Engineer',
      location: 'Bengaluru (Remote)',
      start: '2025-11',
      end: null,
      projects: [
        {
          name: 'AI Agentic Workflow for Research Scientists',
          domain: 'AI / Research',
          bullets: [
            'Building an agentic AI workflow for research scientists using a custom agentic loop written in Python on OpenAI models.',
            'Structured LLM programs and prompt optimization with DSPy; tracing, debugging and observability of agent runs with LangSmith.',
            'Works in an AI-first development setup built around Claude Code for everyday coding, review and refactoring.',
          ],
          tech: ['Python', 'DSPy', 'LangSmith', 'OpenAI models', 'Claude Code'],
        },
      ],
    },
  ],

  skills: [
    { category: 'Backend', items: ['Ruby on Rails', 'Spring Boot', 'Spring Security', 'Frappe', 'ASP.NET', 'REST APIs', 'gRPC', 'Microservices'] },
    {
      category: 'Databases & Schema Change',
      items: ['PostgreSQL', 'MySQL', 'Microsoft SQL Server', 'Percona Toolkit', 'Zero-downtime migration', 'Debezium', 'Logical replication / WAL', 'Redis', 'DynamoDB', 'MariaDB'],
    },
    { category: 'Languages', items: ['Ruby', 'Python', 'Go', 'Java', 'SQL', 'C#', 'Clojure'] },
    { category: 'Data & Messaging', items: ['Apache Kafka', 'NATS', 'AWS SQS', 'AWS SNS', 'Dagster', 'DBT', 'Snowflake', 'Elasticsearch', 'Scrapy'] },
    { category: 'Cloud & Infrastructure', items: ['AWS ECS', 'AWS EKS', 'AWS Lambda', 'AWS S3', 'Kubernetes', 'Helm', 'Docker', 'Terraform', 'Argo Workflows'] },
    { category: 'CI/CD', items: ['GitLab CI', 'GitHub Actions', 'CircleCI', 'Bitbucket Pipelines', 'GoCD'] },
    {
      category: 'Observability',
      items: ['OpenTelemetry', 'Prometheus', 'Grafana', 'Loki', 'Tempo', 'Fluent Bit', 'Datadog', 'New Relic', 'Sentry', 'ELK', 'PagerDuty', 'OpsGenie'],
    },
    { category: 'AI', items: ['Agentic LLM workflows', 'DSPy', 'LangSmith', 'OpenAI models', 'Claude Code'] },
    {
      category: 'Practices',
      items: ['TDD', 'Pair Programming', 'Code Reviews', 'Mentoring', 'Async Written Design Docs', 'Reliability Engineering', 'Agile/Scrum', 'Legacy Modernization'],
    },
    { category: 'Frontend (secondary)', items: ['ReactJS', 'AngularJS', 'Backbone.js', 'JavaScript'] },
  ],

  education: [
    { degree: 'B.Tech, Computer Science', school: 'LBS College of Engineering, Kasaragod', started: '2009-08', ended: '2013-06' },
  ],
};

if (typeof module !== 'undefined' && module.exports) module.exports = RESUME;
else window.RESUME = RESUME;
