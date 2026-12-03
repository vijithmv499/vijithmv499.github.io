(function () {
  const { person, metrics, jobs, skills, education } = window.RESUME;
  const { runQuery } = window.ResumeQuery;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const byId = (id) => document.getElementById(id);

  // ---------- small helpers ----------
  function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof content === 'string') node.textContent = content;
    else if (content) node.append(...content);
    return node;
  }

  const { techOf, jobPeriod } = window.ResumeModel;
  const allProjects = window.ResumeModel.allProjects(window.RESUME);
  const tables = window.ResumeModel.buildTables(window.RESUME);
  const unique = (list) => [...new Set(list)];

  // Browser storage can be blocked (private windows); the page must work without it.
  function remember(store, key, value) {
    try { store.setItem(key, value); } catch { /* preference simply not kept */ }
  }
  function recall(store, key) {
    try { return store.getItem(key); } catch { return null; }
  }

  // Cross-fades a change to the page where the browser supports view transitions.
  function transition(update) {
    if (document.startViewTransition && !reducedMotion) document.startViewTransition(update);
    else update();
  }

  // ---------- hero status ----------
  function showUptime() {
    byId('uptime').textContent = window.ResumeModel.careerLength(window.RESUME, new Date());
    byId('availability').textContent = person.availability.replace(/^Available for /, '');
  }

  function tickWalPosition() {
    if (reducedMotion) return;
    let position = 0x16b3a40;
    setInterval(() => {
      position += 0x28 + Math.floor(Math.random() * 0x400);
      byId('wal-lsn').textContent = `0/${position.toString(16).toUpperCase()}`;
    }, 900);
  }

  // ---------- metrics ----------
  function renderMetrics() {
    byId('metric-grid').append(...metrics.map((item) =>
      el('div', 'metric', [
        el('span', 'metric-value', item.value),
        el('span', 'metric-name', item.metric),
        el('span', 'metric-source', item.source),
      ])));
  }

  // ---------- terminal ----------
  const EXAMPLE_QUERIES = [
    '\\dt',
    'SELECT * FROM experience ORDER BY id DESC;',
    "SELECT company, project FROM projects WHERE tech = 'PostgreSQL';",
    "SELECT project, highlight FROM projects WHERE tech LIKE '%Kafka%';",
    'SELECT * FROM metrics;',
    "SELECT count(*) FROM skills WHERE category = 'Observability';",
  ];
  const HELP_TEXT = [
    'Read-only SQL over this resume:',
    '  SELECT <columns | * | count(*)> FROM <table>',
    "    [WHERE column = 'value' AND column LIKE '%value%']",
    '    [ORDER BY column DESC] [LIMIT n];',
    '  \\dt          list tables',
    '  \\d <table>   describe a table',
    '  clear        clear the screen',
  ].join('\n');

  const output = byId('terminal-output');
  const input = byId('terminal-input');

  function print(node) {
    output.append(node);
    output.scrollTop = output.scrollHeight;
  }

  function resultTable({ columns, rows }) {
    const table = el('table', 'result');
    table.append(el('tr', '', columns.map((name) => el('th', '', name))));
    rows.forEach((row) => table.append(el('tr', '', row.map((value) => {
      const text = String(value);
      return el('td', text.length > 60 ? 'wide' : '', text);
    }))));
    const count = el('div', 'terminal-note', `(${rows.length} row${rows.length === 1 ? '' : 's'})`);
    return el('div', '', [el('div', 'result-scroll', [table]), count]);
  }

  function columnType(value) {
    if (Array.isArray(value)) return 'text[]';
    return typeof value === 'number' ? 'integer' : 'text';
  }

  function describeTable(name) {
    const table = tables[name.toLowerCase()];
    if (!table) throw new Error(`Did not find any relation named "${name}".`);
    const sample = table.rows[0];
    return { columns: ['column', 'type'], rows: Object.keys(sample).map((column) => [column, columnType(sample[column])]) };
  }

  function answer(command) {
    if (/^(help|\\\?)$/i.test(command)) return el('pre', 'terminal-note', HELP_TEXT);
    if (/^\\q$/i.test(command)) return el('div', 'terminal-note', 'This session is zero-downtime. It does not quit.');
    if (/^\\dt$/i.test(command)) {
      return resultTable({ columns: ['table', 'rows'], rows: Object.entries(tables).map(([name, table]) => [name, table.rows.length]) });
    }
    const describe = /^\\d\s+(\w+)$/i.exec(command);
    if (describe) return resultTable(describeTable(describe[1]));
    return resultTable(runQuery(tables, command));
  }

  function execute(command) {
    if (/^clear$/i.test(command)) { output.replaceChildren(); return; }
    print(el('div', 'terminal-echo', command));
    try {
      print(answer(command));
    } catch (error) {
      print(el('div', 'terminal-error', `ERROR:  ${error.message}`));
      print(el('div', 'terminal-note', 'Type help to see what this terminal understands.'));
    }
  }

  function startTerminal() {
    const history = [];
    let historyIndex = 0;

    byId('terminal-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const command = input.value.trim();
      if (!command) return;
      history.push(command);
      historyIndex = history.length;
      input.value = '';
      execute(command);
    });

    input.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      historyIndex = Math.max(0, Math.min(history.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
      input.value = history[historyIndex] || '';
    });

    byId('query-examples').append(...EXAMPLE_QUERIES.map((query) => {
      const chip = el('button', 'chip', query);
      chip.type = 'button';
      chip.addEventListener('click', () => execute(query));
      return chip;
    }));

    print(el('div', 'terminal-note', 'psql (resume 13.3) — type help, or click an example below.'));
    execute('\\dt');
  }

  // ---------- migrations ----------
  function projectBlock(project) {
    const meta = [project.domain, project.period].filter(Boolean).join(' · ');
    return el('div', 'project', [
      el('h4', '', project.name),
      el('div', 'project-meta', meta),
      el('ul', '', project.bullets.map((bullet) => el('li', '', bullet))),
      el('div', 'chips', project.tech.map((name) => el('span', 'chip', name))),
    ]);
  }

  function migrationCard(job) {
    const card = el('article', 'migration', [
      el('div', 'migration-file', [
        el('code', '', `db/migrate/${job.migration}.rb`),
        el('span', 'migration-state', 'pending'),
      ]),
      el('h3', '', [job.company, el('span', '', ` — ${job.role}`)]),
      el('p', 'migration-meta', `${jobPeriod(job)} · ${job.location}`),
      ...(job.summary ? [el('p', 'migration-summary', job.summary)] : []),
      ...job.projects.map(projectBlock),
    ]);
    card.dataset.state = 'pending';
    return card;
  }

  function renderMigrations() {
    const schemaColumns = byId('schema-columns');
    const schemaVersion = byId('schema-version');
    const inSchema = new Set();

    function migrate(card, job) {
      card.dataset.state = 'migrated';
      card.querySelector('.migration-state').textContent = 'migrated ✓';
      schemaVersion.textContent = job.migration.split('_')[0];
      techOf(job).filter((name) => !inSchema.has(name)).forEach((name) => {
        inSchema.add(name);
        schemaColumns.append(el('span', 'schema-column', ['    t.skill ', el('b', '', `"${name}"`), '\n']));
      });
      const schemaView = schemaColumns.closest('pre');
      schemaView.scrollTop = schemaView.scrollHeight;
    }

    const cards = jobs.map((job) => ({ job, card: migrationCard(job) }));
    byId('migration-list').append(...cards.map(({ card }) => card));

    // Migrations run in order as the reader scrolls: reaching one runs every earlier one too.
    const observer = new IntersectionObserver((entries) => {
      entries.filter((entry) => entry.isIntersecting).forEach((entry) => {
        const reached = cards.findIndex(({ card }) => card === entry.target);
        cards.slice(0, reached + 1).filter(({ card }) => card.dataset.state === 'pending').forEach(({ card, job }) => {
          migrate(card, job);
          observer.unobserve(card);
        });
      });
    }, { rootMargin: '0px 0px -25% 0px' });
    cards.forEach(({ card }) => observer.observe(card));
  }

  // ---------- skills ----------
  function renderSkills() {
    const usedInProjects = new Set(allProjects.flatMap(({ project }) => project.tech.map((name) => name.toLowerCase())));

    function skillChip(name) {
      if (!usedInProjects.has(name.toLowerCase())) return el('span', 'chip', name);
      const chip = el('button', 'chip', name);
      chip.type = 'button';
      chip.title = `Where was ${name} used?`;
      chip.addEventListener('click', () => {
        byId('query').scrollIntoView();
        execute(`SELECT company, project FROM projects WHERE tech = '${name}';`);
      });
      return chip;
    }

    byId('skill-grid').append(...skills.map((group) =>
      el('div', 'skill-group', [el('h3', '', group.category), el('div', 'chips', group.items.map(skillChip))])));
  }

  // ---------- contact ----------
  function renderContact() {
    byId('contact-links').append(...person.contact.map(({ channel, value, href }, index) => {
      const link = el('a', index === 0 ? 'button primary' : 'button', value);
      link.href = href;
      if (channel !== 'email') { link.target = '_blank'; link.rel = 'noopener'; }
      return link;
    }));
    byId('education').textContent = education
      .map((item) => `-- ${item.degree} · ${item.school} · ${item.started.slice(0, 4)}–${item.ended.slice(0, 4)}`)
      .join('\n');
  }

  // ---------- change stream ticker ----------
  function renderStream() {
    const events = [
      ...jobs.map((job) => ['INSERT jobs', `company="${job.company}" role="${job.role}" at=${job.start}`]),
      ...metrics.map((item) => ['UPDATE impact', `${item.source}: ${item.value} ${item.metric}`]),
    ];
    const eventNodes = () => events.map(([operation, payload]) => el('span', '', [el('b', '', operation), ` ${payload}`]));
    // Two copies make the loop seamless: the track slides exactly one copy's width.
    const show = () => byId('stream-track').replaceChildren(...eventNodes(), ...eventNodes());
    show();

    // Recent public GitHub activity goes first when it can be fetched; the career events always show.
    const github = person.contact.find((item) => item.channel === 'github');
    fetch(`https://api.github.com/users/${github.href.split('/').pop()}/events/public`)
      .then((response) => (response.ok ? response.json() : []))
      .then((activity) => { events.unshift(...window.ResumeActivity.streamEvents(activity)); show(); })
      .catch(() => { /* offline or rate limited: the ticker keeps the career events */ });
  }

  // ---------- recruiter view: the whole resume in one printable sheet ----------
  function startRecruiterView() {
    const sheet = byId('recruiter');
    const link = ({ value, href }) => { const a = el('a', '', value); a.href = href; return a; };
    const button = (label, onClick) => { const b = el('button', 'button', label); b.type = 'button'; b.addEventListener('click', onClick); return b; };

    sheet.append(
      el('div', 'recruiter-actions', [button('Print / save as PDF', () => window.print()), button('Close (Esc)', () => sheet.close())]),
      el('h2', '', person.name),
      el('p', 'recruiter-role', `${person.title} · ${person.location} · ${window.ResumeModel.careerLength(window.RESUME, new Date())} experience`),
      el('p', 'recruiter-availability', `${person.availability}.`),
      el('p', 'recruiter-contact', person.contact.map(link)),
      el('h3', '', 'In 30 seconds'),
      el('p', '', person.summary),
      el('ul', 'recruiter-wins', metrics.map((item) => el('li', '', [el('b', '', item.value), ` ${item.metric} (${item.source})`]))),
      el('h3', '', 'Experience'),
      ...[...jobs].reverse().flatMap((job) => [
        el('h4', '', [`${job.company} — ${job.role}`, el('span', '', jobPeriod(job))]),
        ...job.projects.flatMap((project) => [
          ...(job.projects.length > 1 ? [el('h5', '', project.name)] : []),
          el('ul', '', project.bullets.map((bullet) => el('li', '', bullet))),
        ]),
      ]),
      el('h3', '', 'Skills'),
      el('dl', '', skills.flatMap((group) => [el('dt', '', group.category), el('dd', '', group.items.join(', '))])),
      el('h3', '', 'Education'),
      ...education.map((item) => el('p', '', `${item.degree}, ${item.school} (${item.started.slice(0, 4)}–${item.ended.slice(0, 4)})`)),
    );

    function open() {
      if (sheet.open) return;
      if (document.documentElement.classList.contains('room-open')) window.ResumeRoom.close();
      transition(() => sheet.showModal());
    }
    const openIfLinked = () => { if (window.location.hash === '#recruiter') open(); };

    byId('recruiter-open').addEventListener('click', open);
    sheet.addEventListener('close', () => { if (window.location.hash === '#recruiter') history.replaceState(null, '', '#top'); });
    window.addEventListener('hashchange', openIfLinked);
    window.addEventListener('keydown', (event) => {
      const typing = document.activeElement.matches('input, textarea, [contenteditable]');
      if (event.key.toLowerCase() === 'r' && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) open();
    });
    openIfLinked();
  }

  // ---------- theme: a live "online schema change" ----------
  function startThemeSwitch() {
    const root = document.documentElement;
    const button = byId('theme-switch');
    const toast = byId('theme-toast');
    const other = (theme) => (theme === 'modern' ? 'legacy' : 'modern');

    function apply(theme) {
      root.dataset.theme = theme;
      button.textContent = `⇄ migrate to ${other(theme)}`;
    }

    function migrateTo(theme) {
      const steps = [
        `$ pt-online-schema-change --alter "THEME=${theme}" D=site,t=pages`,
        'Creating new table... copying rows 100%',
        'Swapping tables... page stayed online',
        `Done. Now serving ${theme}. Downtime: 0s`,
      ];
      const stepDelay = reducedMotion ? 0 : 450;
      button.disabled = true;
      toast.hidden = false;
      toast.textContent = '';
      steps.forEach((line, index) => setTimeout(() => {
        toast.textContent += `${line}\n`;
        if (index === 2) transition(() => apply(theme));
      }, index * stepDelay));
      setTimeout(() => { toast.hidden = true; button.disabled = false; }, steps.length * stepDelay + 1800);
      remember(localStorage, 'theme', theme);
    }

    apply(recall(localStorage, 'theme') === 'legacy' ? 'legacy' : 'modern');
    button.addEventListener('click', () => migrateTo(other(root.dataset.theme)));
  }

  // ---------- 3D entry room ----------
  function startRoom() {
    const bootLines = [
      'starting PostgreSQL 17.0 on aarch64-apple-darwin, compiled by clang',
      'listening on IPv4 address "0.0.0.0", port 5432',
      'database system was shut down at 2013-06 (graduation)',
      `redo starts at ${jobs[0].start} — ${jobs[0].company}`,
      `replaying WAL: ${jobs.length} companies, ${allProjects.length} projects, ${unique(jobs.flatMap(techOf)).length} technologies`,
      'checkpoint complete: 0 data lost, 0s downtime',
      'database system is ready to accept connections',
    ];
    const roomButton = byId('room-open');
    // This same page also runs inside the room's monitor; there it must not open a room of its own.
    if (window.parent !== window) { roomButton.hidden = true; return; }
    const openRoom = () => window.ResumeRoom.open({ lines: bootLines });
    roomButton.addEventListener('click', openRoom);
    // A deep link (#query) or a reduced-motion preference goes straight to the page.
    if (!reducedMotion && !window.location.hash) openRoom();
  }

  startRoom();
  startThemeSwitch();
  showUptime();
  tickWalPosition();
  renderMetrics();
  startTerminal();
  renderMigrations();
  renderSkills();
  renderContact();
  renderStream();
  startRecruiterView();
})();
