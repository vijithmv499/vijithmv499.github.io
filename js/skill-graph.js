// The resume as a graph: person → jobs → projects → technologies → skill categories.
// buildGraph(resume) → { nodes: [{ id, type, label, detail }], links: [{ source, target }] }
// layout(graph)      → { [id]: [x, y, z] }, a force-directed arrangement in 3D
// Pure: no drawing here. js/graph-view.js draws it.
(function (root) {
  const inNode = typeof module !== 'undefined' && module.exports;
  const { jobPeriod } = inNode ? require('./resume-model.js') : root.ResumeModel;

  function buildGraph(resume) {
    const nodes = [];
    const links = [];
    const techIds = new Map();
    const add = (type, label, detail) => {
      const id = `${type}:${label}`;
      nodes.push({ id, type, label, detail });
      return id;
    };
    const link = (source, target) => links.push({ source, target });
    const tech = (name) => {
      if (!techIds.has(name)) techIds.set(name, add('tech', name, ''));
      return techIds.get(name);
    };

    const person = add('person', resume.person.name, `${resume.person.title} · ${resume.person.location}`);
    const usedIn = new Map();

    resume.jobs.forEach((job) => {
      const jobId = add('job', job.company, `${job.role} · ${jobPeriod(job)}`);
      link(person, jobId);
      job.projects.forEach((project) => {
        // A job with one project names it after the company; the project's own subject is the clearer label.
        const label = job.projects.length > 1 ? project.name.split(' — ')[0] : project.name.split(' — ').pop();
        const projectId = add('project', label, `${project.domain}. ${project.bullets[0]}`);
        link(jobId, projectId);
        project.tech.forEach((name) => {
          link(projectId, tech(name));
          usedIn.set(name, [...(usedIn.get(name) || []), label]);
        });
      });
    });

    resume.skills.forEach((group) => {
      const categoryId = add('category', group.category, `${group.items.length} skills`);
      link(person, categoryId);
      group.items.forEach((name) => link(tech(name), categoryId));
    });

    nodes.filter((item) => item.type === 'tech').forEach((item) => {
      const projects = usedIn.get(item.label);
      item.detail = projects ? `Used in: ${projects.join(', ')}` : 'Listed skill';
    });
    return { nodes, links };
  }

  // Points spread evenly over a sphere: a starting arrangement that is the same on every visit.
  function onSphere(index, count, radius) {
    const y = 1 - (2 * (index + 0.5)) / count;
    const ring = Math.sqrt(1 - y * y);
    const angle = index * Math.PI * (3 - Math.sqrt(5));
    return [Math.cos(angle) * ring * radius, y * radius, Math.sin(angle) * ring * radius];
  }

  const ROUNDS = 260;
  const LINK_LENGTH = 34;
  const REPULSION = 2600;

  // Every node pushes every other away; every link pulls its two ends to LINK_LENGTH; all drift to the centre.
  function layout({ nodes, links }) {
    const place = nodes.map((_, index) => onSphere(index, nodes.length, 120));
    const indexOf = new Map(nodes.map((item, index) => [item.id, index]));
    const ends = links.map(({ source, target }) => [indexOf.get(source), indexOf.get(target)]);

    for (let round = 0; round < ROUNDS; round += 1) {
      const step = 0.9 * (1 - round / ROUNDS) + 0.05;
      const move = nodes.map(() => [0, 0, 0]);
      const push = (a, b, strength) => {
        for (let axis = 0; axis < 3; axis += 1) {
          const amount = (place[a][axis] - place[b][axis]) * strength;
          move[a][axis] += amount;
          move[b][axis] -= amount;
        }
      };
      for (let a = 0; a < nodes.length; a += 1) {
        for (let b = a + 1; b < nodes.length; b += 1) {
          const gap = Math.hypot(place[a][0] - place[b][0], place[a][1] - place[b][1], place[a][2] - place[b][2]) || 0.01;
          push(a, b, REPULSION / (gap * gap * gap));
        }
      }
      ends.forEach(([a, b]) => {
        const gap = Math.hypot(place[a][0] - place[b][0], place[a][1] - place[b][1], place[a][2] - place[b][2]) || 0.01;
        push(a, b, -0.06 * ((gap - LINK_LENGTH) / gap));
      });
      place.forEach((position, index) => {
        for (let axis = 0; axis < 3; axis += 1) {
          const pull = move[index][axis] - position[axis] * 0.012;
          position[axis] += Math.max(-12, Math.min(12, pull)) * step;
        }
      });
    }
    return Object.fromEntries(nodes.map((item, index) => [item.id, place[index]]));
  }

  const api = { buildGraph, layout };
  if (inNode) module.exports = api;
  else root.ResumeGraph = api;
})(typeof window !== 'undefined' ? window : globalThis);
