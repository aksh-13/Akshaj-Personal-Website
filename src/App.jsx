import './App.css';
import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

// Assets
import resume from './assets/Akshaj_SWE_Resume_Jan2025.pdf';
import portrait from './assets/Akshaj-2.png';

// Icons
const Icons = {
  GitHub: () => (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z"/>
    </svg>
  ),
  LinkedIn: () => (
    <svg viewBox="0 0 24 24" fill="currentColor">
      <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
    </svg>
  ),
  Mail: () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2"/>
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>
    </svg>
  ),
  ArrowUpRight: () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M7 17L17 7M17 7H7M17 7V17"/>
    </svg>
  ),
  Sun: () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
      <line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
    </svg>
  ),
  Moon: () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
    </svg>
  ),
};

// Project Card
function ProjectCard({ title, description, tech, link }) {
  return (
    <motion.a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="project-card"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.4 }}
    >
      <div className="project-header">
        <h3>{title}</h3>
        <Icons.ArrowUpRight />
      </div>
      <p>{description}</p>
      <div className="project-tech">
        {tech.map((t, i) => (
          <span key={i}>{t}</span>
        ))}
      </div>
    </motion.a>
  );
}

function App() {
  const [darkMode, setDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('theme') === 'dark';
    }
    return false;
  });

  // Apply theme
  useEffect(() => {
    document.body.classList.toggle('dark', darkMode);
    localStorage.setItem('theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Cursor glow effect
  useEffect(() => {
    const blob = document.getElementById('cursor-blob');
    const handleMouseMove = (e) => {
      if (blob) {
        blob.style.left = `${e.clientX}px`;
        blob.style.top = `${e.clientY}px`;
      }
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const experience = [
    {
      company: 'SAUKA Events',
      role: 'Software Product Developer Intern',
      summary: 'Built a real-time POS system processing 500+ transactions per event. Reduced order errors by 40% with role-based access controls.',
      tech: ['React', 'Firebase', 'Node.js'],
      link: 'https://www.saukaevents.com/',
    },
    {
      company: 'McMaster EcoCar',
      role: 'Software Developer',
      summary: 'Developing vehicle integration systems in C++ for autonomous operation. Built Python scripts reducing manual testing by 15%.',
      tech: ['C++', 'Python', 'OpenCV'],
      link: 'https://www.macecocar.ca/',
    },
    {
      company: 'McMaster GDG Club',
      role: 'Web Developer',
      summary: 'Building the team section using React and Next.js, converting Figma designs into components.',
      tech: ['React', 'Next.js', 'Figma'],
      link: 'https://www.gdgmcmaster.ca/',
    },
  ];

  const projects = [
    {
      title: 'LogSimplified',
      description: 'No-code log parser enabling non-technical users to visualize complex Linux logs, reducing interpretation time by 70%.',
      tech: ['React', 'Python', 'AWS Lambda', 'GenAI'],
      link: 'https://logging-analyzer-tool.vercel.app',
    },
    {
      title: 'Logex',
      description: 'Driver portal with real-time routing and AI load-matching to reduce empty miles in freight logistics.',
      tech: ['Next.js', 'Go', 'PostgreSQL', 'Docker'],
      link: 'https://logex-site.vercel.app',
    },
    {
      title: 'Travana',
      description: 'AI trip planner generating custom itineraries and accommodations. Launched to 150+ early users.',
      tech: ['TypeScript', 'React', 'Gemini AI'],
      link: 'https://travana-lovat.vercel.app',
    },
    {
      title: 'Sustain-A-Buy',
      description: 'Chrome extension analyzing carbon footprint of 1M+ Amazon products. Won Best Sustainability Hack (230+ participants).',
      tech: ['React', 'Gemini AI', 'Puppeteer'],
      link: 'https://github.com/faymo/SustainaBuy',
    },
    {
      title: 'RapidFire Alerts',
      description: 'Real-time wildfire detection using NASA FIRMS API. Alerts users based on proximity and severity with danger level assessment.',
      tech: ['React', 'Django', 'NASA API'],
      link: 'https://github.com/arunt1130/delta-hacks-2025',
    },
  ];

  return (
    <>
      <div id="cursor-blob" />
      <nav className="navbar">
        <span className="nav-name">akshaj shrotri</span>
        <div className="nav-icons">
          <button
            className="theme-toggle"
            onClick={() => setDarkMode(!darkMode)}
            aria-label="Toggle theme"
          >
            {darkMode ? <Icons.Sun /> : <Icons.Moon />}
          </button>
          <a href="https://github.com/aksh-13" target="_blank" rel="noopener noreferrer"><Icons.GitHub /></a>
          <a href="https://www.linkedin.com/in/akshaj-shrotri-54907a202/" target="_blank" rel="noopener noreferrer"><Icons.LinkedIn /></a>
          <a href="mailto:shrotriakshaj@gmail.com"><Icons.Mail /></a>
        </div>
      </nav>
      <div className="container">
      {/* Hero */}
      <section id="hero" className="hero">
        <motion.div
          className="hero-content"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <h1>akshaj shrotri</h1>
          <p className="location">toronto · hamilton</p>
          <p className="bio">
            hey! i'm akshaj, a software engineering student at mcmaster university.
            i love building products that solve real problems — currently focused on
            full-stack development, ai applications, and autonomous vehicle systems.
          </p>
          <p className="bio">
            I'm trying to learn something everyday, taking life step by step.
          </p>

          <div className="keep-in-touch">
            <span>keep in touch:</span>
            <div className="social-icons">
              <a href="https://github.com/aksh-13" target="_blank" rel="noopener noreferrer"><Icons.GitHub /></a>
              <a href="https://www.linkedin.com/in/akshaj-shrotri-54907a202/" target="_blank" rel="noopener noreferrer"><Icons.LinkedIn /></a>
              <a href="mailto:shrotriakshaj@gmail.com"><Icons.Mail /></a>
            </div>
          </div>
        </motion.div>
        <motion.div
          className="hero-image"
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <img src={portrait} alt="Akshaj Shrotri" className="portrait" />
        </motion.div>
      </section>

      {/* Experience */}
      <section id="experience" className="experience">
        <h2>experience</h2>
        <div className="experience-grid">
          {experience.map((exp, i) => (
            <motion.a
              key={i}
              href={exp.link}
              target="_blank"
              rel="noopener noreferrer"
              className="experience-card"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.4, delay: i * 0.1 }}
            >
              <div className="card-header">
                <h3>{exp.company}</h3>
                <Icons.ArrowUpRight />
              </div>
              <p className="role">{exp.role}</p>
              <p className="summary">{exp.summary}</p>
              <div className="card-tech">
                {exp.tech.map((t, j) => (
                  <span key={j}>{t}</span>
                ))}
              </div>
            </motion.a>
          ))}
        </div>
      </section>

      {/* Projects */}
      <section id="projects" className="projects">
        <h2>projects</h2>
        <div className="projects-grid">
          {projects.map((project, i) => (
            <ProjectCard key={i} {...project} />
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer>
        <p>© {new Date().getFullYear()} Akshaj Shrotri</p>
        <p className="inspired-by">inspired by <a href="https://aryanbedi.com/" target="_blank" rel="noopener noreferrer">Aryan Bedi</a></p>
      </footer>
      </div>
    </>
  );
}

export default App;
