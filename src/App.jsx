import './App.css';
import { motion, AnimatePresence } from 'framer-motion';
import { useEffect, useState, useRef } from 'react';

// Assets
import experience1Image from './assets/mac_robomaster_logo.jpeg';
import experience2Image from './assets/Sauka_logo.png';
import resume from './assets/Akshaj_Shrotri_SWE_Resume.pdf';
import portraitImg from './assets/Akshaj-2.png';

// ============================================
// ICONS (SVG Components)
// ============================================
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
  Download: () => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7,10 12,15 17,10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  ),
  Rocket: () => <span>🚀</span>,
  Code: () => <span>💻</span>,
  Globe: () => <span>🌍</span>,
  Award: () => <span>🏆</span>,
  Zap: () => <span>⚡</span>,
  Plane: () => <span>✈️</span>,
};

// ============================================
// LOADING SCREEN
// ============================================
function LoadingScreen({ progress, isComplete }) {
  return (
    <div className={`loading-screen ${isComplete ? 'hidden' : ''}`}>
      <motion.div
        className="loading-logo"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.5 }}
      >
        <span style={{ fontSize: '48px' }}>⚡</span>
      </motion.div>
      <div className="loading-bar">
        <motion.div
          className="loading-bar-fill"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          transition={{ duration: 0.3 }}
        />
      </div>
    </div>
  );
}

// ============================================
// MARQUEE COMPONENT
// ============================================
function Marquee({ children, speed = 30 }) {
  return (
    <div className="marquee-container">
      <motion.div
        className="marquee"
        animate={{ x: [0, '-50%'] }}
        transition={{
          x: {
            repeat: Infinity,
            repeatType: 'loop',
            duration: speed,
            ease: 'linear',
          },
        }}
      >
        {children}
        {children}
      </motion.div>
    </div>
  );
}

function MarqueeItem({ icon, name }) {
  return (
    <motion.div
      className="marquee-item"
      whileHover={{ scale: 1.05 }}
      transition={{ type: 'spring', stiffness: 400, damping: 17 }}
    >
      <div className="marquee-icon">{icon}</div>
      <span>{name}</span>
    </motion.div>
  );
}

// ============================================
// BENTO GRID ITEM
// ============================================
function BentoItem({ title, subtitle, description, tech, link, icon, size = 'normal', award }) {
  const sizeClass = size === 'large' ? 'large' : size === 'wide' ? 'wide' : '';

  return (
    <motion.a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className={`bento-item ${sizeClass}`}
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5 }}
      whileHover={{ y: -4, scale: 1.02 }}
    >
      <div className="bento-icon">{icon}</div>
      <h3 className="bento-title">{title}</h3>
      {subtitle && (
        <div className="bento-subtitle">
          {subtitle}
          {award && <span className="award">🏆</span>}
        </div>
      )}
      <p className="bento-description">{description}</p>
      <div className="bento-tech">
        {tech.map((t, i) => (
          <span key={i} className="tech-pill">{t}</span>
        ))}
      </div>
      <div className="bento-arrow">
        <Icons.ArrowUpRight />
      </div>
    </motion.a>
  );
}

// ============================================
// EXPERIENCE CARD
// ============================================
function ExperienceCard({ image, title, company, dates, description, skills, link }) {
  return (
    <motion.a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="experience-card"
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-50px' }}
      transition={{ duration: 0.5 }}
      whileHover={{ y: -4, scale: 1.02 }}
    >
      <img src={image} alt={company} className="experience-logo" />
      <div className="experience-content">
        <div className="experience-header">
          <h3 className="experience-title">{title}</h3>
          <span className="experience-company">{company}</span>
          <span className="experience-meta">{dates}</span>
        </div>
        <div className="experience-description">
          {typeof description === 'string' ? <p>{description}</p> : description}
        </div>
        <div className="experience-skills">
          {skills.map((skill, i) => (
            <span key={i} className="skill-tag">{skill}</span>
          ))}
        </div>
      </div>
    </motion.a>
  );
}

// ============================================
// ANIMATED TEXT
// ============================================
function AnimatedText({ phrases }) {
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % phrases.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [phrases.length]);

  return (
    <AnimatePresence mode="wait">
      <motion.span
        key={currentIndex}
        className="hero-tagline-animated"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.5 }}
      >
        {phrases[currentIndex]}
      </motion.span>
    </AnimatePresence>
  );
}

// ============================================
// MAIN APP
// ============================================
function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [loadingProgress, setLoadingProgress] = useState(0);
  const [activeSection, setActiveSection] = useState('home');
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  // Loading simulation
  useEffect(() => {
    const timer = setInterval(() => {
      setLoadingProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer);
          setTimeout(() => setIsLoading(false), 500);
          return 100;
        }
        return prev + 2;
      });
    }, 30);
    return () => clearInterval(timer);
  }, []);

  // Scroll tracking
  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const sections = ['home', 'experience', 'projects', 'skills', 'contact'];

      for (const section of sections.reverse()) {
        const el = document.getElementById(section);
        if (el && scrollPosition + 200 >= el.offsetTop) {
          setActiveSection(section);
          break;
        }
      }
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Form submission
  async function handleContactSubmit(e) {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);

    const data = new FormData(e.target);

    try {
      const response = await fetch('https://formspree.io/f/xldneyvr', {
        method: 'POST',
        body: data,
        headers: { Accept: 'application/json' },
      });

      if (response.ok) {
        setFormSubmitted(true);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } catch {
      setFormError('Something went wrong. Please try again.');
    }

    setFormLoading(false);
  }

  const phrases = ['Full Stack Developer', 'Founder', 'Problem Solver', 'Lifelong Learner'];

  const skills = [
    { name: 'JavaScript', icon: '🟨' },
    { name: 'TypeScript', icon: '🔷' },
    { name: 'Python', icon: '🐍' },
    { name: 'C++', icon: '⚙️' },
    { name: 'Go', icon: '🐹' },
    { name: 'React', icon: '⚛️' },
    { name: 'Next.js', icon: '▲' },
    { name: 'Node.js', icon: '💚' },
    { name: 'Tailwind CSS', icon: '🎨' },
    { name: 'PostgreSQL', icon: '🐘' },
    { name: 'Docker', icon: '🐳' },
    { name: 'AWS', icon: '☁️' },
    { name: 'Firebase', icon: '🔥' },
    { name: 'Flask', icon: '🌶️' },
  ];

  return (
    <>
      <LoadingScreen progress={loadingProgress} isComplete={!isLoading} />

      <div className="gradient-bg" />
      <div className="noise-overlay" />

      <motion.div
        className={`main-content ${!isLoading ? 'visible' : ''}`}
        initial={{ opacity: 0, y: 20 }}
        animate={!isLoading ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.8, delay: 0.2 }}
      >
        {/* Navigation */}
        <nav className="navbar">
          <div className="navbar-inner">
            <a href="#home" className={activeSection === 'home' ? 'active' : ''}>Home</a>
            <a href="#experience" className={activeSection === 'experience' ? 'active' : ''}>Experience</a>
            <a href="#projects" className={activeSection === 'projects' ? 'active' : ''}>Projects</a>
            <a href="#skills" className={activeSection === 'skills' ? 'active' : ''}>Skills</a>
            <a href="#contact" className={activeSection === 'contact' ? 'active' : ''}>Contact</a>
            <a href={resume} target="_blank" rel="noopener noreferrer">Resume</a>
          </div>
        </nav>

        {/* Hero Section */}
        <section id="home" className="hero">
          <div className="hero-content">
            <motion.div
              className="hero-badge"
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <span className="dot" />
              Open to Opportunities
            </motion.div>

            <motion.img
              src={portraitImg}
              alt="Akshaj Shrotri"
              className="hero-avatar"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.6 }}
            />

            <motion.h1
              className="hero-name"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
            >
              Akshaj Shrotri
            </motion.h1>

            <motion.p
              className="hero-tagline"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.8 }}
            >
              Software Engineering @ McMaster University
              <br />
              <AnimatedText phrases={phrases} />
            </motion.p>

            <motion.div
              className="hero-links"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.9 }}
            >
              <a
                href="https://github.com/aksh-13"
                target="_blank"
                rel="noopener noreferrer"
                className="hero-link"
              >
                <Icons.GitHub />
                GitHub
              </a>
              <a
                href="https://www.linkedin.com/in/akshaj-shrotri"
                target="_blank"
                rel="noopener noreferrer"
                className="hero-link"
              >
                <Icons.LinkedIn />
                LinkedIn
              </a>
              <a
                href="mailto:shrotriakshaj@gmail.com"
                className="hero-link primary"
              >
                <Icons.Mail />
                Get in Touch
              </a>
            </motion.div>
          </div>

          <div
            className="scroll-indicator"
            onClick={() => document.getElementById('experience')?.scrollIntoView({ behavior: 'smooth' })}
          >
            <span>Scroll</span>
            <div className="mouse" />
          </div>
        </section>

        <div className="container">
          {/* Experience Section */}
          <section id="experience">
            <div className="section-header">
              <motion.span
                className="section-label"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
              >
                Experience
              </motion.span>
              <motion.h2
                className="section-title"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                Where I've Worked
              </motion.h2>
            </div>

            <div className="experience-grid">
              <ExperienceCard
                image={experience2Image}
                title="Software Product Developer Intern"
                company="SAUKA Events"
                dates="May 2025 - August 2025 · Toronto, ON"
                link="https://saukaevents.com/"
                description={
                  <ul>
                    <li>Engineered a real-time Point of Sale system using React.js and Firebase, processing 500+ orders per event with sub-second latency</li>
                    <li>Implemented role-based authentication supporting 150+ concurrent users, achieving 40% reduction in order errors</li>
                    <li>Reduced staffing requirements by 25% through automation, projecting $50K annual revenue increase</li>
                    <li>Led MVP development as founding intern using Agile/Scrum methodologies</li>
                  </ul>
                }
                skills={['React', 'Firebase', 'Node.js', 'Agile']}
              />

              <ExperienceCard
                image={experience1Image}
                title="CAVs Software Developer"
                company="McMaster EcoCar"
                dates="October 2024 - Present"
                link="https://www.macecocar.ca/"
                description={
                  <ul>
                    <li>Developing object perception pipeline using C++ and Python for autonomous vehicle systems</li>
                    <li>Implementing LiDAR data fusion algorithms for real-time environment mapping</li>
                    <li>Achieved 15% reduction in manual testing through automated validation frameworks</li>
                  </ul>
                }
                skills={['C++', 'Python', 'OpenCV', 'LiDAR', 'Machine Learning']}
              />
            </div>
          </section>

          {/* Projects Section - Bento Grid */}
          <section id="projects">
            <div className="section-header">
              <motion.span
                className="section-label"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
              >
                Projects
              </motion.span>
              <motion.h2
                className="section-title"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                Things I've Built
              </motion.h2>
              <motion.p
                className="section-description"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
              >
                A collection of projects that showcase my skills and passion for building impactful software.
              </motion.p>
            </div>

            <div className="bento-grid">
              <BentoItem
                title="Logex"
                subtitle="Co-Founder · Logistics Startup"
                description="AI-powered load matching platform revolutionizing freight logistics. Building intelligent matching algorithms that connect shippers with carriers in real-time."
                tech={['Next.js', 'Go', 'Docker', 'AWS', 'PostgreSQL']}
                link="#"
                icon={<Icons.Rocket />}
                size="large"
              />

              <BentoItem
                title="Travana"
                subtitle="150+ User Beta"
                description="AI-powered trip planner that creates personalized itineraries based on preferences, budget, and travel style."
                tech={['TypeScript', 'React', 'OpenAI API']}
                link="#"
                icon={<Icons.Plane />}
              />

              <BentoItem
                title="Sustain-A-Buy"
                subtitle="Best Sustainability Hack"
                description="Chrome extension analyzing carbon footprint of Amazon products using Gemini AI, recommending eco-friendly alternatives."
                tech={['Chrome Extension', 'Gemini AI', 'JavaScript']}
                link="https://github.com/faymo/SustainaBuy"
                icon={<Icons.Globe />}
                award={true}
              />

              <BentoItem
                title="RapidFire Alerts"
                subtitle="DeltaHacks XI · 36hr Build"
                description="Real-time wildfire alert system leveraging NASA FIRMS API, OpenStreetMaps, and AI-driven safety guidance."
                tech={['NASA API', 'React', 'Node.js', 'Maps']}
                link="https://github.com/arunt1130/delta-hacks-2025"
                icon={<Icons.Zap />}
                size="wide"
              />
            </div>
          </section>

          {/* Skills Section - Marquee */}
          <section id="skills" className="skills-section">
            <div className="section-header">
              <motion.span
                className="section-label"
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
              >
                Tech Stack
              </motion.span>
              <motion.h2
                className="section-title"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
              >
                Skills & Technologies
              </motion.h2>
            </div>

            <Marquee speed={40}>
              {skills.map((skill, i) => (
                <MarqueeItem key={i} icon={skill.icon} name={skill.name} />
              ))}
            </Marquee>
          </section>

          {/* Contact Section */}
          <section id="contact" className="contact-section">
            <div className="contact-wrapper">
              <div className="contact-card">
                <motion.h2
                  className="contact-title"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                >
                  Let's Connect
                </motion.h2>
                <motion.p
                  className="contact-subtitle"
                  initial={{ opacity: 0 }}
                  whileInView={{ opacity: 1 }}
                  viewport={{ once: true }}
                >
                  Have a project in mind or just want to chat? Send me a message.
                </motion.p>

                {formSubmitted ? (
                  <motion.div
                    className="form-success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                  >
                    <h3>Thanks for reaching out!</h3>
                    <p>I'll get back to you soon.</p>
                  </motion.div>
                ) : (
                  <motion.form
                    className="contact-form"
                    onSubmit={handleContactSubmit}
                    initial={{ opacity: 0 }}
                    whileInView={{ opacity: 1 }}
                    viewport={{ once: true }}
                  >
                    <input
                      type="text"
                      name="name"
                      placeholder="Your Name"
                      required
                    />
                    <input
                      type="email"
                      name="email"
                      placeholder="Your Email"
                      required
                    />
                    <textarea
                      name="message"
                      placeholder="Your Message"
                      rows="5"
                      required
                    />
                    <motion.button
                      type="submit"
                      disabled={formLoading}
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                    >
                      {formLoading ? 'Sending...' : 'Send Message'}
                    </motion.button>
                    {formError && <div className="form-error">{formError}</div>}
                  </motion.form>
                )}

                <div className="contact-links">
                  <a
                    href="https://github.com/aksh-13"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link"
                  >
                    <Icons.GitHub />
                  </a>
                  <a
                    href="https://www.linkedin.com/in/akshaj-shrotri"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="contact-link"
                  >
                    <Icons.LinkedIn />
                  </a>
                  <a
                    href="mailto:shrotriakshaj@gmail.com"
                    className="contact-link"
                  >
                    <Icons.Mail />
                  </a>
                </div>
              </div>
            </div>
          </section>
        </div>

        {/* Footer */}
        <footer className="footer">
          <p>© {new Date().getFullYear()} Akshaj Shrotri. Built with React & Framer Motion.</p>
        </footer>
      </motion.div>
    </>
  );
}

export default App;
