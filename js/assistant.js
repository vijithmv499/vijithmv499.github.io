// Answers questions about the resume, using only the resume data. Pure: no network, no model.
// answer(resume, question, now) → { blocks, suggestions }
// A block is one of:
//   { type: 'heading', text } | { type: 'text', text } | { type: 'list', items }
//   { type: 'chips', title, items } | { type: 'links', items: [{ label, value, href }] }
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const { jobPeriod, careerLength, allProjects } = inNode ? require('./resume-model.js') : root.ResumeModel;

  const heading = (text) => ({ type: 'heading', text });
  const text = (content) => ({ type: 'text', text: content });
  const list = (items) => ({ type: 'list', items });

  // Everyday names people type for the technologies the resume spells out in full.
  const TECH_ALIASES = {
    postgres: 'PostgreSQL', rails: 'Ruby on Rails', kafka: 'Apache Kafka', k8s: 'Kubernetes', golang: 'Go',
    'sql server': 'Microsoft SQL Server', mssql: 'Microsoft SQL Server', react: 'ReactJS', angular: 'AngularJS',
    backbone: 'Backbone.js', otel: 'OpenTelemetry', spring: 'Spring Boot', aws: 'AWS', percona: 'Percona Toolkit',
  };
  // Short names that are also ordinary words only count when typed with their capitals.
  const CASE_SENSITIVE_TECH = ['Go', 'C#', 'ELK', 'DBT', 'NATS', 'Helm', 'Loki', 'Tempo'];
  const STOP_WORDS = new Set(('the and for with has have had his her him she you your any some what when where which who how does did ' +
    'was were are is can could would about tell show give work worked working experience done doing used use using know ' +
    'vijith that this there their from into much many more most all get got been being will just also').split(' '));
  const DEFAULT_SUGGESTIONS = ['Show resume', 'Skills', 'Biggest wins', 'Database migrations', 'Contact'];

  const escapeForPattern = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function mentions(question, name, caseSensitive) {
    return new RegExp(`(^|[^a-z0-9])${escapeForPattern(name)}($|[^a-z0-9#])`, caseSensitive ? '' : 'i').test(question);
  }

  const projectTitle = ({ job, project }) => `${job.company} — ${project.name}`;

  // ---------- who or what is the question about ----------
  function mentionedProject(resume, question) {
    return allProjects(resume).find(({ job, project }) => {
      const client = project.name.split(' — ')[0];
      const names = job.projects.length > 1 ? [client, client.replace(/[-.]/g, ''), client.split(/[ .]/)[0]] : [];
      return names.some((name) => name.length > 2 && mentions(question, name));
    });
  }

  const mentionedJob = (resume, question) => resume.jobs.find((job) => mentions(question, job.company.split(' ')[0]));

  function mentionedTech(resume, question) {
    const alias = Object.keys(TECH_ALIASES).find((name) => mentions(question, name));
    if (alias) return { name: TECH_ALIASES[alias], typed: alias };
    const known = [...new Set([
      ...allProjects(resume).flatMap(({ project }) => project.tech),
      ...resume.skills.flatMap((group) => group.items),
    ])].sort((a, b) => b.length - a.length);
    const name = known.find((candidate) => mentions(question, candidate, CASE_SENSITIVE_TECH.includes(candidate)));
    return name ? { name, typed: name } : null;
  }

  // ---------- answers ----------
  function aboutProject({ job, project }) {
    return [
      heading(projectTitle({ job, project })),
      text([project.domain, project.period || jobPeriod(job)].join(' · ')),
      list(project.bullets),
      { type: 'chips', title: 'Tech', items: project.tech },
    ];
  }

  function aboutJob(job) {
    const intro = [heading(`${job.company} — ${job.role}`), text(`${jobPeriod(job)} · ${job.location}`)];
    if (job.projects.length === 1) return [...intro, list(job.projects[0].bullets), { type: 'chips', title: 'Tech', items: job.projects[0].tech }];
    return [
      ...intro,
      ...(job.summary ? [text(job.summary)] : []),
      list(job.projects.map((project) => `${project.name}: ${project.bullets[0]}`)),
    ];
  }

  function aboutTech(resume, { name, typed }) {
    const uses = (project) => project.tech.some((tech) => tech === name || tech.startsWith(`${name} `));
    const says = (bullet) => [name, typed].some((term) => bullet.toLowerCase().includes(term.toLowerCase()));
    const used = allProjects(resume).filter(({ project }) => uses(project) || project.bullets.some(says));
    const category = resume.skills.find((group) => group.items.some((item) => item === name || item.startsWith(`${name} `)));
    if (used.length === 0) {
      return [text(category
        ? `${name} is listed under ${category.category}. No project in the resume names it specifically.`
        : `${name} is not in the resume.`)];
    }
    return [
      text(`Yes. ${name} shows up in ${used.length} project${used.length === 1 ? '' : 's'}:`),
      list(used.map((entry) => `${projectTitle(entry)}: ${entry.project.bullets.find(says) || entry.project.bullets[0]}`)),
    ];
  }

  function resumeCard(resume) {
    const { person, jobs } = resume;
    return [
      heading(`${person.name} — ${person.title}`),
      text(person.location),
      text(person.summary),
      list([...jobs].reverse().map((job) => `${jobPeriod(job)}: ${job.company} — ${job.role}`)),
    ];
  }

  const skillChips = (resume) => resume.skills.map((group) => ({ type: 'chips', title: group.category, items: group.items }));

  function searchLines(resume, question) {
    const words = (question.toLowerCase().match(/[a-z0-9]+/g) || [])
      .filter((word) => word.length > 2 && !STOP_WORDS.has(word))
      .map((word) => word.replace(/s$/, ''));
    if (words.length === 0) return [];
    const lines = allProjects(resume).flatMap((entry) => entry.project.bullets.map((bullet) => {
      const haystack = bullet.toLowerCase();
      return { line: `${projectTitle(entry)}: ${bullet}`, score: words.filter((word) => haystack.includes(word)).length };
    }));
    // More than half the meaningful words must appear, so one stray match is not an answer.
    return lines.filter((entry) => entry.score > words.length / 2).sort((a, b) => b.score - a.score).slice(0, 4).map((entry) => entry.line);
  }

  // Checked in order; the first pattern that matches wins.
  const contactLinks = (resume) => ({ type: 'links', items: resume.person.contact.map(({ channel, value, href }) => ({ label: channel, value, href })) });

  const INTENTS = [
    [/availab|open to|looking for|freelanc|contract (work|role)|consult|hire|notice period/i, (resume) => [
      text(`${resume.person.availability}.`),
      contactLinks(resume),
    ]],
    [/contact|e-?mail|reach|linkedin|github|get in touch/i, (resume) => [
      text('Reach him here:'),
      contactLinks(resume),
    ]],
    [/college|degree|educat|stud(y|ied)|universit|graduat/i, (resume) =>
      resume.education.map((item) => text(`${item.degree}, ${item.school} (${item.started.slice(0, 4)}–${item.ended.slice(0, 4)}).`))],
    [/how (many|long)|years/i, (resume, now) => [
      text(`${careerLength(resume, now)} of professional experience, starting at ${resume.jobs[0].company} in ${jobPeriod(resume.jobs[0]).split(' – ')[0]}.`),
    ]],
    [/\bnow\b|current|presently|these days|at the moment/i, (resume) => aboutJob(resume.jobs[resume.jobs.length - 1])],
    [/wins?\b|metric|numbers|impact|achieve|results?\b|why (should|hire)|strength/i, (resume) => [
      text('Numbers from production:'),
      list(resume.metrics.map((item) => `${item.value}: ${item.metric} (${item.source})`)),
    ]],
    [/skills?\b|stack|technolog|tools/i, (resume) => skillChips(resume)],
    [/experience|career|history|jobs?\b|compan(y|ies)|worked/i, (resume) => [
      list([...resume.jobs].reverse().map((job) => `${jobPeriod(job)}: ${job.company} — ${job.role}`)),
    ]],
    [/where|location|based|remote|live/i, (resume) => [text(`Based in ${resume.person.location}. Has worked fully remote with US teams.`)]],
    [/resume|\bcv\b|summary|who is|about (him|vijith|yourself|you)|introduce|^hi\b|^hello\b/i, (resume) => resumeCard(resume)],
  ];

  function answer(resume, question, now) {
    const project = mentionedProject(resume, question);
    if (project) return { blocks: aboutProject(project), suggestions: DEFAULT_SUGGESTIONS };
    const job = mentionedJob(resume, question);
    if (job) return { blocks: aboutJob(job), suggestions: DEFAULT_SUGGESTIONS };
    const tech = mentionedTech(resume, question);
    if (tech) return { blocks: aboutTech(resume, tech), suggestions: ['Skills', 'Experience', 'Biggest wins'] };

    const intent = INTENTS.find(([pattern]) => pattern.test(question));
    if (intent) return { blocks: intent[1](resume, now), suggestions: DEFAULT_SUGGESTIONS };

    const lines = searchLines(resume, question);
    if (lines.length > 0) return { blocks: [text('From the resume:'), list(lines)], suggestions: DEFAULT_SUGGESTIONS };
    return {
      blocks: [text('That is not in the resume, and I only answer from it. Try one of these instead.')],
      suggestions: DEFAULT_SUGGESTIONS,
    };
  }

  const api = { answer };
  if (inNode) module.exports = api;
  else root.ResumeAssistant = api;
})(typeof window !== 'undefined' ? window : globalThis);
