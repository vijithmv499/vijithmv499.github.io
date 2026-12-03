// The desktop terminal's commands. Pure: takes a command line, returns what to show.
//   { type: 'text', text } | { type: 'table', columns, rows } | { type: 'error', text }
//   { type: 'clear' }      | { type: 'open', app }
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const { runQuery } = inNode ? require('./query.js') : root.ResumeQuery;
  const { jobPeriod } = inNode ? require('./resume-model.js') : root.ResumeModel;

  const HELP = [
    'resume       who I am and where I have worked',
    'experience   jobs, newest first',
    'skills       what I work with',
    'metrics      production numbers',
    'contact      how to reach me',
    'open <app>   launch a desktop app, e.g. open skills',
    'clear        clear the screen',
    'select ...   query the resume with SQL, e.g. select * from projects',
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

  function runCommand({ resume, tables, apps }, input) {
    const line = input.trim();
    const [name, argument] = line.toLowerCase().split(/\s+/);

    if (name === 'select') return query(tables, line);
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
