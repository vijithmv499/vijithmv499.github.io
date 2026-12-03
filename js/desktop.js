// The desktop on the room's monitor: icons open apps in draggable windows.
(function () {
  const resume = window.RESUME;
  const { buildTables, jobPeriod, careerLength } = window.ResumeModel;
  const { runCommand } = window.ResumeShell;
  const { answer } = window.ResumeAssistant;
  const migration = window.ResumeMigration;
  const sound = window.ResumeSound;
  const tables = buildTables(resume);
  const desktop = document.getElementById('desktop');
  const insideRoom = window.parent !== window;

  function el(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (typeof content === 'string') node.textContent = content;
    else if (content) node.append(...content);
    return node;
  }

  // The room listens for these to press its 3D keys and to leave for the full page.
  // '*' because a page opened straight from disk has no origin to name; nothing private is sent.
  const tellRoom = (message) => window.parent.postMessage({ source: 'resume-desktop', ...message }, '*');

  // ---------- apps ----------
  const APPS = {
    ask: { title: 'ask AI', caption: 'chat with my resume', glyph: '✦', tint: '#ec4899', render: renderAsk },
    migrate: { title: 'migrate', caption: 'zero-downtime demo', glyph: '⇄', tint: '#06b6d4', render: renderMigrate },
    graph: { title: 'graph', caption: '3D skill map', glyph: '✳', tint: '#7c9cff', render: renderGraph },
    terminal: { title: 'terminal', caption: 'type commands', glyph: '>_', tint: '#334155', render: renderTerminal },
    about: { title: 'about', caption: 'who I am', glyph: 'hi', tint: '#f59e0b', render: renderAbout },
    experience: { title: 'experience', caption: '13 years', glyph: '{ }', tint: '#3b82f6', render: renderExperience },
    skills: { title: 'skills', caption: 'my stack', glyph: '\\d', tint: '#10b981', render: renderSkills },
    metrics: { title: 'metrics', caption: 'real numbers', glyph: '%', tint: '#ef4444', render: renderMetrics },
    contact: { title: 'contact', caption: 'say hello', glyph: '@', tint: '#8b5cf6', render: renderContact },
  };

  function openFullSite() {
    if (insideRoom) tellRoom({ type: 'open-full-site' });
    else window.location.href = 'index.html#top';
  }

  function renderAbout() {
    const { person } = resume;
    const portrait = el('img', 'about-portrait');
    portrait.src = 'images/vijith.webp';
    portrait.alt = `Illustrated portrait of ${person.name}`;
    return [
      portrait,
      el('h3', '', [person.name, el('span', '', ` — ${person.title}`)]),
      el('p', 'period', person.location),
      el('p', 'prose', person.summary),
      el('p', 'prose', `${person.availability}.`),
    ];
  }

  function renderExperience() {
    return [...resume.jobs].reverse().map((job) => el('section', '', [
      el('h3', '', [job.company, el('span', '', ` — ${job.role}`)]),
      el('p', 'period', `${jobPeriod(job)} · ${job.location}`),
      ...job.projects.flatMap((project) => [
        el('h4', '', project.name),
        el('ul', '', project.bullets.map((bullet) => el('li', '', bullet))),
      ]),
    ]));
  }

  function renderSkills() {
    return resume.skills.map((group) => el('section', '', [
      el('h4', '', group.category),
      el('div', 'chips', group.items.map((skill) => el('span', 'chip', skill))),
    ]));
  }

  function renderMetrics() {
    return [el('div', 'metric-grid', resume.metrics.map((item) =>
      el('div', 'metric', [el('b', '', item.value), item.metric, el('small', '', ` · ${item.source}`)])))];
  }

  function renderContact() {
    return [el('div', 'contact-links', resume.person.contact.map(({ channel, value, href }) => {
      const link = el('a', '', [el('small', '', channel), value]);
      link.href = href;
      link.target = '_blank';
      link.rel = 'noopener';
      return link;
    }))];
  }

  // ---------- ask: chat with the resume ----------
  const STARTER_PROMPTS = ['Show resume', 'Skills', 'Experience', 'Biggest wins', 'Database migrations', 'Is he hands-on with Kafka?', 'Contact'];
  const MODEL_BRIEF = [
    `You answer questions about ${resume.person.name} for a visitor to his profile site.`,
    'Use only the resume data below. If the answer is not in it, say it is not in the resume. Keep answers under 80 words.',
    JSON.stringify({ person: { ...resume.person, contact: undefined }, jobs: resume.jobs, skills: resume.skills, metrics: resume.metrics, education: resume.education }),
  ].join('\n\n');

  // Some browsers ship a language model that runs on the visitor's own machine. When one is
  // ready, typed questions go to it (briefed with the resume); nothing leaves the device.
  let modelSession = null;
  async function onDeviceAnswer(question) {
    if (!('LanguageModel' in window) || (await window.LanguageModel.availability()) !== 'available') return null;
    modelSession = modelSession || (await window.LanguageModel.create({ initialPrompts: [{ role: 'system', content: MODEL_BRIEF }] }));
    return modelSession.prompt(question);
  }

  function renderBlock(block) {
    if (block.type === 'heading') return el('h3', '', block.text);
    if (block.type === 'list') return el('ul', '', block.items.map((item) => el('li', '', item)));
    if (block.type === 'chips') return el('div', '', [el('h4', '', block.title), el('div', 'chips', block.items.map((item) => el('span', 'chip', item)))]);
    if (block.type === 'links') {
      return el('div', 'contact-links', block.items.map(({ label, value, href }) => {
        const link = el('a', '', [el('small', '', label), value]);
        link.href = href;
        link.target = '_blank';
        link.rel = 'noopener';
        return link;
      }));
    }
    return el('p', '', block.text);
  }

  function renderAsk(body) {
    body.classList.add('ask');
    const thread = el('div', 'ask-thread');
    const prompts = el('div', 'ask-prompts');
    const input = el('input');
    input.placeholder = 'Ask anything about my work…';
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Your question');
    const send = el('button', '', '↑');
    send.setAttribute('aria-label', 'Send');
    const form = el('form', 'ask-line', [input, send]);

    function say(who, nodes) {
      const bubble = el('div', `bubble ${who}`, nodes);
      thread.append(bubble);
      thread.scrollTop = bubble.offsetTop; // scrolls the thread only; scrollIntoView would also move the desktop
    }

    function offer(questions) {
      prompts.replaceChildren(...questions.map((question) => {
        const chip = el('button', 'chip', question);
        chip.type = 'button';
        chip.addEventListener('click', () => ask(question, { typed: false }));
        return chip;
      }));
    }

    // Prompt buttons always get the structured answer; typed questions try the on-device model first.
    async function ask(question, { typed }) {
      say('me', [question]);
      const fromResume = answer(resume, question, new Date());
      let modelReply = null;
      if (typed) {
        try { modelReply = await onDeviceAnswer(question); } catch (error) { console.warn('On-device model failed, answering from resume data:', error); }
      }
      say('ai', modelReply
        ? [el('p', '', modelReply), el('small', 'ask-source', 'on-device AI · from resume data')]
        : [...fromResume.blocks.map(renderBlock), el('small', 'ask-source', 'from resume data')]);
      offer(fromResume.suggestions);
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const question = input.value.trim();
      input.value = '';
      if (question) ask(question, { typed: true });
    });

    say('ai', [el('p', '', `Hi, I answer questions about ${resume.person.name}'s work, straight from his resume. Pick a prompt or type your own.`)]);
    offer(STARTER_PROMPTS);
    setTimeout(() => input.focus());
    return [thread, prompts, form];
  }

  // ---------- graph: the 3D skill graph page, shown inside a window ----------
  function renderGraph(body) {
    body.classList.add('graph-app');
    const view = el('iframe');
    view.src = 'graph.html';
    view.title = '3D graph of jobs, projects and technologies';
    return [view];
  }

  // ---------- migrate: watch a zero-downtime migration run ----------
  const MIGRATION_TICK_MS = 90;
  function renderMigrate(body) {
    const count = (rows) => rows.toLocaleString('en-IN');
    const story = resume.metrics.find((item) => /downtime/.test(item.value));

    const legacyRows = el('b');
    const newRows = el('b');
    const legacyRole = el('small');
    const newRole = el('small');
    const copiedBar = el('i');
    const verifiedBar = el('i', 'verified');
    const lag = el('span', 'pipe-lag');
    const pipe = el('div', 'pipe', [el('span', 'pipe-flow'), lag]);
    const legacy = el('div', 'db', [el('h4', '', 'legacy database'), legacyRows, legacyRole]);
    const modern = el('div', 'db', [el('h4', '', 'new database'), newRows, el('div', 'db-bar', [copiedBar, verifiedBar]), newRole]);

    const steps = migration.PHASES.map((phase) => el('li', '', [el('b', '', phase.title), el('span', '', phase.detail)]));
    const served = el('b');
    const stats = el('div', 'metric-grid migrate-stats', [
      el('div', 'metric', [served, 'writes served']),
      el('div', 'metric', [el('b', '', '0'), 'failed requests']),
      el('div', 'metric', [el('b', '', '0 s'), 'downtime']),
    ]);
    const run = el('button', 'migrate-run', 'Start migration');
    run.type = 'button';

    let state = null;
    function draw() {
      const shown = state || { ...migration.start(), phase: 'idle' };
      const reached = migration.PHASES.findIndex((phase) => phase.id === shown.phase);
      legacyRows.textContent = `${count(shown.written)} rows`;
      newRows.textContent = `${count(shown.copied)} rows`;
      legacyRole.textContent = shown.readsFrom === 'legacy' ? '● serving the app' : shown.phase === 'done' ? 'ready to retire' : 'standing by';
      newRole.textContent = shown.readsFrom === 'new' ? '● serving the app' : shown.verified ? `${count(shown.verified)} rows verified` : 'not live yet';
      legacy.classList.toggle('live', shown.readsFrom === 'legacy');
      modern.classList.toggle('live', shown.readsFrom === 'new');
      copiedBar.style.width = `${(shown.copied / shown.written) * 100}%`;
      verifiedBar.style.width = `${(shown.verified / shown.written) * 100}%`;
      lag.textContent = reached < 0 ? 'change stream idle' : `lag: ${count(shown.lag)} rows`;
      pipe.classList.toggle('flowing', reached >= 0 && shown.phase !== 'done');
      steps.forEach((step, index) => {
        step.classList.toggle('done', reached > index || shown.phase === 'done');
        step.classList.toggle('active', reached === index && shown.phase !== 'done');
      });
      served.textContent = count(shown.written - migration.start().written);
      run.textContent = !state ? 'Start migration' : state.phase === 'done' ? 'Run it again' : 'Migrating…';
      run.disabled = Boolean(state) && state.phase !== 'done';
    }

    run.addEventListener('click', () => {
      state = migration.start();
      const timer = setInterval(() => {
        state = migration.tick(state);
        draw();
        if (state.phase === 'done' || !body.isConnected) clearInterval(timer);
      }, MIGRATION_TICK_MS);
    });

    draw();
    return [
      el('p', 'prose', `How I moved ${story.source} off a 20-year-old SQL Server with ${story.value}: the app never stops writing while the data moves underneath it.`),
      el('div', 'migrate-stage', [legacy, pipe, modern]),
      el('ol', 'migrate-steps', steps),
      stats,
      run,
    ];
  }

  function resultTable({ columns, rows }) {
    const table = el('table', 'result');
    table.append(el('tr', '', columns.map((name) => el('th', '', name))));
    rows.forEach((row) => table.append(el('tr', '', row.map((value) => el('td', '', String(value))))));
    return el('div', 'result-scroll', [table]);
  }

  function renderTerminal(body) {
    body.classList.add('terminal');
    const output = el('div', 'terminal-output');
    const input = el('input');
    input.id = 'shell-input';
    input.spellcheck = false;
    input.autocapitalize = 'off';
    input.autocomplete = 'off';
    const label = el('label', '', '$');
    label.htmlFor = input.id;
    const form = el('form', 'terminal-line', [label, input]);

    function print(node) {
      output.append(node);
      output.scrollTop = output.scrollHeight;
    }

    function show(result) {
      if (result.type === 'clear') output.replaceChildren();
      if (result.type === 'text') print(el('pre', 'terminal-text', result.text));
      if (result.type === 'error') print(el('div', 'terminal-error', result.text));
      if (result.type === 'table') print(resultTable(result));
      if (result.type === 'open') { print(el('div', 'terminal-text', `opening ${result.app}…`)); openApp(result.app); }
    }

    // SQL goes to a real Postgres running in this browser. It starts on the first query; if it
    // cannot load (offline, old browser), the small built-in query engine's answer is shown instead.
    let postgres = null;
    async function fromPostgres(builtInAnswer) {
      if (!postgres) {
        const status = el('div', 'terminal-text', 'starting PostgreSQL in your browser…');
        print(status);
        postgres = window.ResumePostgres.connect(tables);
        postgres.then(
          async (run) => { status.textContent = `connected: ${(await run('select version()')).rows[0][0].split(' on ')[0]}, running in your browser`; },
          (error) => { status.textContent = 'PostgreSQL could not load; using the built-in query engine.'; console.warn(error); },
        );
      }
      let run;
      try { run = await postgres; } catch { return builtInAnswer; }
      return run(builtInAnswer.sql);
    }

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const command = input.value.trim();
      input.value = '';
      if (!command) return;
      print(el('div', 'terminal-echo', command));
      const result = runCommand({ resume, tables, apps: Object.keys(APPS), now: new Date() }, command);
      show(result.sql ? await fromPostgres(result) : result);
    });
    body.addEventListener('click', () => { if (!String(window.getSelection())) input.focus(); });

    print(el('pre', 'terminal-text', `Terminal. Try: resume, contact, skills — or help.`));
    setTimeout(() => input.focus());
    return [output, form];
  }

  // ---------- windows ----------
  const openWindows = new Map();
  let topLayer = 10;
  const showDockWhileWindowsOpen = () => desktop.classList.toggle('has-windows', openWindows.size > 0);

  function focusWindow(frame) {
    openWindows.forEach((other) => other.classList.toggle('focused', other === frame));
    topLayer += 1;
    frame.style.zIndex = topLayer;
  }

  function makeDraggable(frame, handle) {
    handle.addEventListener('pointerdown', (down) => {
      if (down.target.closest('button')) return;
      handle.setPointerCapture(down.pointerId);
      const grip = { x: down.clientX - frame.offsetLeft, y: down.clientY - frame.offsetTop };
      const move = (event) => {
        const limit = { x: desktop.clientWidth - 60, y: desktop.clientHeight - 30 };
        frame.style.left = `${Math.min(limit.x, Math.max(60 - frame.offsetWidth, event.clientX - grip.x))}px`;
        frame.style.top = `${Math.min(limit.y, Math.max(0, event.clientY - grip.y))}px`;
      };
      handle.addEventListener('pointermove', move);
      handle.addEventListener('pointerup', () => handle.removeEventListener('pointermove', move), { once: true });
    });
  }

  function openApp(id) {
    const app = APPS[id];
    if (openWindows.has(id)) { focusWindow(openWindows.get(id)); return; }

    const close = el('button', 'window-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', `Close ${app.title}`);
    const bar = el('div', 'window-bar', [app.title, close]);
    const body = el('div', 'window-body');
    const frame = el('section', 'window', [bar, body]);
    frame.style.setProperty('--tint', app.tint);
    body.append(...app.render(body));

    const cascade = openWindows.size * 22;
    frame.style.left = `${16 + cascade}px`;
    frame.style.top = `${10 + cascade}px`;
    close.addEventListener('click', () => { frame.remove(); openWindows.delete(id); showDockWhileWindowsOpen(); });
    frame.addEventListener('pointerdown', () => focusWindow(frame));
    makeDraggable(frame, bar);

    openWindows.set(id, frame);
    desktop.append(frame);
    focusWindow(frame);
    showDockWhileWindowsOpen();
  }

  // ---------- desktop chrome ----------
  function appButton(id, className, labelParts) {
    const app = APPS[id];
    const button = el('button', className, [el('span', 'glyph', app.glyph), ...labelParts(app)]);
    button.type = 'button';
    button.title = app.title;
    button.style.setProperty('--tint', app.tint);
    button.addEventListener('click', () => openApp(id));
    return button;
  }
  const appIds = Object.keys(APPS);
  document.getElementById('launcher').append(
    ...appIds.map((id) => appButton(id, 'tile', (app) => [app.title, el('small', '', app.caption)])));
  document.getElementById('dock').append(...appIds.map((id) => appButton(id, 'dock-icon', () => [])));
  document.getElementById('full-site').addEventListener('click', openFullSite);

  // ---------- home screen ----------
  document.getElementById('availability').textContent = resume.person.availability.toLowerCase();
  document.getElementById('uptime-fact').textContent = `uptime ${careerLength(resume, new Date())}`;
  document.getElementById('now-fact').textContent = `now: ${resume.jobs[resume.jobs.length - 1].company}`;

  const TAGLINES = [
    'zero-downtime database migrations',
    'Ruby on Rails at production scale',
    'PostgreSQL internals: WAL, CDC, replication',
    'Kafka pipelines and audit trails',
    'agentic AI workflows in Python',
  ];
  function typeTaglines() {
    const typed = document.getElementById('typed');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { typed.textContent = TAGLINES[0]; return; }
    let line = 0;
    let length = 0;
    let erasing = false;
    (function step() {
      const text = TAGLINES[line];
      length += erasing ? -1 : 1;
      typed.textContent = text.slice(0, length);
      let pause = erasing ? 22 : 48;
      if (!erasing && length === text.length) { erasing = true; pause = 1800; }
      if (erasing && length === 0) { erasing = false; line = (line + 1) % TAGLINES.length; pause = 350; }
      setTimeout(step, pause);
    })();
  }
  typeTaglines();

  const soundToggle = document.getElementById('sound-toggle');
  const showSoundState = () => { soundToggle.textContent = sound.isMuted() ? 'sound: off' : 'sound: on'; };
  soundToggle.addEventListener('click', () => { sound.toggleMuted(); showSoundState(); });
  showSoundState();

  const clock = document.getElementById('clock');
  const showTime = () => { clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }); };
  showTime();
  setInterval(showTime, 30000);

  // ---------- keyboard and mouse feel ----------
  document.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    sound.keyDown();
    tellRoom({ type: 'key', code: event.code });
    // R, when not typing into an app, opens the recruiter view on the full page.
    if (event.key.toLowerCase() === 'r' && !document.activeElement.matches('input') && !event.metaKey && !event.ctrlKey) {
      if (insideRoom) tellRoom({ type: 'open-recruiter' });
      else window.location.href = 'index.html#recruiter';
    }
  });
  document.addEventListener('keyup', () => sound.keyUp());
  document.addEventListener('pointerdown', () => sound.click());

})();
