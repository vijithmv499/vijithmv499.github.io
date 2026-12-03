// Views derived from the resume data, shared by the full page and the monitor's desktop.
(function (root) {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function monthLabel(yearMonth) {
    if (!yearMonth) return 'Present';
    const [year, month] = yearMonth.split('-');
    return `${MONTHS[Number(month) - 1]} ${year}`;
  }
  // "13y 3m": time since the first job started.
  function careerLength(resume, now) {
    const [startYear, startMonth] = resume.person.careerStart.split('-').map(Number);
    const months = (now.getFullYear() - startYear) * 12 + (now.getMonth() + 1 - startMonth);
    return `${Math.floor(months / 12)}y ${months % 12}m`;
  }
  const jobPeriod = (job) => `${monthLabel(job.start)} – ${monthLabel(job.end)}`;
  const techOf = (job) => [...new Set(job.projects.flatMap((project) => project.tech))];
  const allProjects = (resume) => resume.jobs.flatMap((job) => job.projects.map((project) => ({ job, project })));

  // The resume as tables the SQL terminal can query. `columns` are what SELECT * shows.
  function buildTables(resume) {
    return {
      experience: {
        columns: ['id', 'company', 'role', 'started', 'ended', 'location'],
        rows: resume.jobs.map((job) => ({
          id: job.id, company: job.company, role: job.role,
          started: job.start, ended: job.end || 'present', location: job.location, tech: techOf(job),
        })),
      },
      projects: {
        columns: ['id', 'company', 'project', 'domain', 'tech'],
        rows: allProjects(resume).map(({ job, project }, index) => ({
          id: index + 1, company: job.company, project: project.name, domain: project.domain,
          tech: project.tech, highlight: project.bullets[0],
        })),
      },
      skills: {
        columns: ['category', 'skill'],
        rows: resume.skills.flatMap((group) => group.items.map((skill) => ({ category: group.category, skill }))),
      },
      metrics: { columns: ['value', 'metric', 'source'], rows: resume.metrics },
      education: { columns: ['degree', 'school', 'started', 'ended'], rows: resume.education },
      contact: {
        columns: ['channel', 'value'],
        rows: resume.person.contact.map(({ channel, value }) => ({ channel, value })),
      },
    };
  }

  const api = { buildTables, techOf, allProjects, jobPeriod, careerLength };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ResumeModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
