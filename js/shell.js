// The desktop terminal's commands. Pure: takes a command line, returns what to show.
//   { type: 'text', text } | { type: 'table', columns, rows } | { type: 'error', text }
//   { type: 'clear' }      | { type: 'open', app }
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const { runQuery } = inNode ? require('./query.js') : root.ResumeQuery;
  const { jobPeriod, careerLength } = inNode ? require('./resume-model.js') : root.ResumeModel;

  const HELP = [
    'resume       who I am and where I have worked',
    'experience   jobs, newest first',
    'skills       what I work with',
    'metrics      production numbers',
    'contact      how to reach me',
    'open <app>   launch a desktop app, e.g. open skills',
    'clear        clear the screen',
    'select ...   query the resume with SQL, e.g. select * from projects',
    '\\dt          list the tables',
  ].join('\n');

  function resumeText({ person, jobs }) {
    const newestFirst = [...jobs].reverse();
    return [
      `${person.name} — ${person.title}`,
      person.location,
      '',
      ...newestFirst.map((job) => `${jobPeriod(job).padEnd(20)} ${job.company} — ${job.role}`),
      '',
      'Type experience, skills, metrics or contact for more.',
    ].join('\n');
  }

  function skillsText({ skills }) {
    return skills.map((group) => `${group.category}\n  ${group.items.join(', ')}`).join('\n\n');
  }

  function query(tables, sql) {
    try {
      return { type: 'table', ...runQuery(tables, sql) };
    } catch (error) {
      return { type: 'error', text: `ERROR:  ${error.message}` };
    }
  }

  const READS = /^(select|with|explain|show|values|table)\b|^\\d/i;
  const WRITES = /^(drop|delete|update|truncate|insert|alter|create|grant)\b/i;

  function planFor(resume, years) {
    const projects = resume.jobs.reduce((count, job) => count + job.projects.length, 0);
    return [
      '                         QUERY PLAN',
      '------------------------------------------------------------',
      ` Seq Scan on vijith  (cost=0.00..${years}.00 rows=1 width=${resume.skills.length})`,
      `   Filter: (hands_on AND zero_downtime)`,
      `   ->  Index Scan using shipped_to_production on projects  (rows=${projects})`,
      `   ->  Hash Join on companies  (rows=${resume.jobs.length})`,
      ` Planning Time: ${years} years`,
      ' Execution Time: available on request',
    ].join('\n');
  }

  function runCommand({ resume, tables, apps, now }, input) {
    const line = input.trim();
    const [name, argument] = line.toLowerCase().split(/\s+/);
    const years = `${parseInt(careerLength(resume, now), 10)} years`;

    if (/^explain\b.*\bvijith\b/i.test(line)) return { type: 'text', text: planFor(resume, parseInt(years, 10)) };
    if (WRITES.test(line)) return { type: 'error', text: `ERROR:  permission denied: ${years} is append-only` };
    if (name === 'sudo') return { type: 'error', text: 'visitor is not in the sudoers file. This incident will be reported.' };
    // The desktop sends marked SQL to a real Postgres; the answer here is what it shows if that cannot load.
    if (READS.test(line)) return { ...query(tables, line), sql: line };
    if (name === 'help') return { type: 'text', text: HELP };
    if (name === 'resume') return { type: 'text', text: resumeText(resume) };
    if (name === 'skills') return { type: 'text', text: skillsText(resume) };
    if (name === 'experience') return query(tables, 'select * from experience order by id desc');
    if (name === 'metrics') return query(tables, 'select * from metrics');
    if (name === 'contact') return query(tables, 'select * from contact');
    if (name === 'clear') return { type: 'clear' };
    if (name === 'open') {
      if (apps.includes(argument)) return { type: 'open', app: argument };
      return { type: 'error', text: `open: no such app. Try one of: ${apps.join(', ')}` };
    }
    return { type: 'error', text: `command not found: ${name}. Type help.` };
  }

  const api = { runCommand };
  if (inNode) module.exports = api;
  else root.ResumeShell = api;
})(typeof window !== 'undefined' ? window : globalThis);
