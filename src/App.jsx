import './App.css';
import experience1Image from './assets/mac_robomaster_logo.jpeg'; // Replace with the actual path to your image
import experience2Image from './assets/Sauka_logo.png'; // Replace with the actual path to your image
import project1Image from './assets/sustainabuy.jpeg'; // Replace with the actual path to your image
import project2Image from './assets/rapidfire.png'; // Replace with the actual path to your image
import project3Image from './assets/chooseflix.png'; // Replace with the actual path to your image
import resume from './assets/Akshaj_Shrotri_SWE_Resume.pdf'; // Replace with the actual path to your resume
import portraitImg from './assets/Akshaj-2.png';
import linkedinLogo from './assets/linkedin-logo.png'; // Import the LinkedIn logo
import githubLogo from './assets/github-logo.png'; // Import the GitHub logo
import React, { useEffect, useState, useRef } from 'react';

function LoadingScreen({ onLoadingComplete }) {
  const [progress, setProgress] = useState(0);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [showFlash, setShowFlash] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prevProgress) => {
        if (prevProgress >= 100) {
          clearInterval(timer);
          // Start transition sequence
          setIsTransitioning(true);
          setTimeout(() => {
            setShowFlash(true);
            setTimeout(() => {
              onLoadingComplete();
            }, 300);
          }, 500);
          return 100;
        }
        return prevProgress + 1;
      });
    }, 30);

    return () => clearInterval(timer);
  }, [onLoadingComplete]);

  return (
    <>
      <div className={`loading-screen ${isTransitioning ? 'fade-out' : ''}`}>
        <div className={`tv-frame ${isTransitioning ? 'zoom' : ''}`}>
          <div className="tv-screen">
            <div className="loading-content">
              <h1>Akshaj Shrotri</h1>
              <div className="loading-bar-container">
                <div className="loading-bar" style={{ width: `${progress}%` }}></div>
              </div>
              <p className="loading-text">Loading Experience...</p>
            </div>
          </div>
        </div>
      </div>
      <div className={`flash ${showFlash ? 'active' : ''}`} />
    </>
  );
}

function ExperienceCard({ image, title, dates, description, skills }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div 
      className="experience-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <img src={image} alt={title} />
      <div className="experience-card-content">
        <h3>{title}</h3>
        <p className="dates">{dates}</p>
        {typeof description === 'string' ? <p>{description}</p> : description}
        <p className="skills">{skills}</p>
      </div>
    </div>
  );
}

function ProjectCard({ image, title, description, link }) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <a 
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="project-card"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <img src={image} alt={title} />
      <h3>{title}</h3>
      <p>{description}</p>
    </a>
  );
}

function OdometerRoll({ phrases }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRolling, setIsRolling] = useState(false);
  const [rollDirection, setRollDirection] = useState(1);
  const [rollProgress, setRollProgress] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      if (!isRolling) {
        setIsRolling(true);
        setRollDirection(1);
        setRollProgress(0);
        
        // Start rolling animation
        const rollDuration = 1000; // 1 second for roll animation
        const rollSteps = 60;
        const stepDuration = rollDuration / rollSteps;
        
        let step = 0;
        const rollInterval = setInterval(() => {
          step++;
          setRollProgress(step / rollSteps);
          
          if (step >= rollSteps) {
            clearInterval(rollInterval);
            setCurrentIndex((prev) => (prev + 1) % phrases.length);
            setIsRolling(false);
          }
        }, stepDuration);
      }
    }, 3000); // Change phrase every 3 seconds

    return () => clearInterval(interval);
  }, [isRolling, phrases.length]);

  const currentPhrase = phrases[currentIndex];
  const nextPhrase = phrases[(currentIndex + 1) % phrases.length];

  return (
    <div className="odometer-container">
      <div className="odometer-roll">
        <div 
          className="odometer-current"
          style={{
            transform: `translateY(${isRolling ? -100 + (rollProgress * 100) : 0}%)`,
            opacity: isRolling ? 1 - rollProgress : 1
          }}
        >
          {currentPhrase}
        </div>
        {isRolling && (
          <div 
            className="odometer-next"
            style={{
              transform: `translateY(${rollProgress * 100 - 100}%)`,
              opacity: rollProgress
            }}
          >
            {nextPhrase}
          </div>
        )}
      </div>
    </div>
  );
}

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('home');
  const headerRef = useRef(null);
  const [formSubmitted, setFormSubmitted] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState(null);

  const phrases = [
    'a Creative Thinker.',
    'a Problem Solver.',
    'a Software Engineer.',
    'a Lifelong Learner.'
  ];

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const experienceSection = document.getElementById('experience');
      const projectsSection = document.getElementById('projects');
      const contactSection = document.getElementById('contact');
      
      if (contactSection && scrollPosition + window.innerHeight > contactSection.offsetTop + 100) {
        setActiveSection('contact');
      } else if (projectsSection && scrollPosition + 200 > projectsSection.offsetTop) {
        setActiveSection('projects');
      } else if (experienceSection && scrollPosition + 200 > experienceSection.offsetTop) {
        setActiveSection('experience');
      } else {
        setActiveSection('home');
      }
    };
    
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  async function handleContactSubmit(e) {
    e.preventDefault();
    setFormLoading(true);
    setFormError(null);
    const form = e.target;
    const data = new FormData(form);
    
    try {
      const response = await fetch('https://formspree.io/f/xldneyvr', {
        method: 'POST',
        body: data,
        headers: {
          Accept: 'application/json',
        },
      });
      
      if (response.ok) {
        setFormSubmitted(true);
      } else {
        setFormError('Something went wrong. Please try again later.');
      }
    } catch (err) {
      setFormError('Something went wrong. Please try again later.');
    }
    
    setFormLoading(false);
  }

  if (isLoading) {
    return <LoadingScreen onLoadingComplete={() => setIsLoading(false)} />;
  }

  return (
    <>
      <div className="bg"></div>
      <div className="bg-pattern"></div>
      <div className="star-field">
        <div className="layer"></div>
        <div className="layer"></div>
        <div className="layer"></div>
      </div>
      
      <div className={`main-content ${!isLoading ? 'zoom-in' : ''}`}>
        <nav className="navbar">
          <div>
            <a 
              href="#home" 
              className={activeSection === 'home' ? 'active' : ''}
              onClick={() => setActiveSection('home')}
            >
              Home
            </a>
            <a 
              href="#experience" 
              className={activeSection === 'experience' ? 'active' : ''}
              onClick={() => setActiveSection('experience')}
            >
              Experience
            </a>
            <a 
              href="#projects" 
              className={activeSection === 'projects' ? 'active' : ''}
              onClick={() => setActiveSection('projects')}
            >
              Projects
            </a>
            <a 
              href="#contact" 
              className={activeSection === 'contact' ? 'active' : ''}
              onClick={() => setActiveSection('contact')}
            >
              Contact
            </a>
            <a href={resume} target="_blank" rel="noopener noreferrer">
              Resume
            </a>
            <a href="https://www.linkedin.com/in/akshaj-shrotri-54907a202/" target="_blank" rel="noopener noreferrer">
              <img src={linkedinLogo} alt="LinkedIn" className="navbar-logo" />
            </a>
            <a href="https://github.com/aksh-13" target="_blank" rel="noopener noreferrer">
              <img src={githubLogo} alt="GitHub" className="navbar-logo" />
            </a>
          </div>
        </nav>

        <div id="root">
          <header id="home" ref={headerRef} className="header">
            <div className="header-left">
              <div className="name">Akshaj Shrotri</div>
              <div className="typewriter">
                I am <OdometerRoll phrases={phrases} />
              </div>
            </div>
            <div className="profile-photo">
              <img src={portraitImg} alt="Akshaj Shrotri" />
            </div>
          </header>
          {/* Animated Down Arrow */}
          <div className="down-arrow-container">
            <button
              className="down-arrow-btn"
              aria-label="Scroll to Experience"
              onClick={() => {
                const exp = document.getElementById('experience');
                if (exp) exp.scrollIntoView({ behavior: 'smooth' });
              }}
            >
              <svg className="down-arrow-svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </div>

          <section id="experience" className="experience">
            <h2>Experience</h2>
            <div className="experience-cards">
              <ExperienceCard
                image={experience2Image}
                title="Software Product Developer Intern - SAUKA Events"
                dates="May 2025 - August 2025 | Toronto, ON"
                description={
                  <ul className="exp-bullets">
                    <li>Engineered a real-time Point of Sale system using React.js, Firebase, and Node.js, enabling simultaneous order processing across multiple devices with sub-second latency, handling 150+ concurrent users and processing 500+ orders per event.</li>
                    <li>Implemented a secure, role-based authentication system with Firebase Auth, supporting three distinct user roles (guests, bartenders, and admins), resulting in a 40% reduction in order errors and improved operational efficiency.</li>
                    <li>Reduced staffing requirements by 25% through automation, leading to a projected annual revenue increase of $50,000.</li>
                    <li>Served as a founding intern, driving MVP development while following Agile methodologies and Scrum practices including sprint planning, daily standups, and retrospectives.</li>
                  </ul>
                }
                skills="Skills Acquired: React, Node.js, JavaScript, Firebase, Agile, Scrum"
              />
              <ExperienceCard
                image={experience1Image}
                title="Computer Vision Engineer - MAC Robomaster"
                dates="October 2024 - Present"
                description="At MAC Robomaster, I am currently optimizing computer vision for robotics, improving machine learning models, and integrating systems for seamless bot functionality."
                skills="Skills Acquired: Python, OpenCV, MoonDream2, Machine Learning"
              />
            </div>
          </section>

          <section id="projects" className="projects">
            <h2>Projects</h2>
            <div className="projects-cards">
              <ProjectCard
                image={project1Image}
                title="Sustain-A-Buy"
                description="Developed a Chrome extension that analyzes the carbon footprint of Amazon products and recommends sustainable alternatives using AI, winning Best Sustainability Hack at a GDSC hackathon."
                link="https://github.com/aksh-13/SustainaBuy"
              />
              <ProjectCard
                image={project2Image}
                title="RapidFire Alerts"
                description="Built a real-time wildfire alert system leveraging NASA FIRMS API, OpenStreetMaps, and AI-driven safety guidance, developed within 36 hours at DeltaHacks XI."
                link="https://github.com/arunt1130/delta-hacks-2025"
              />
              <ProjectCard
                image={project3Image}
                title="ChooseFlix"
                description="Created a dynamic movie search engine integrating TMDB API with React.js, optimizing search functionality for real-time movie discovery and user engagement."
                link="https://github.com/aksh-13/ChooseFlix"
              />
            </div>
          </section>

          <section id="contact" className="contact-section">
            <h2>Contact Me</h2>
            {formSubmitted ? (
              <div className="thank-you">
                Thank you for reaching out!<br />
                I'll get back to you soon.
              </div>
            ) : (
              <form className="contact-form" onSubmit={handleContactSubmit}>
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
                ></textarea>
                <button type="submit" disabled={formLoading}>
                  {formLoading ? 'Sending...' : 'Send Message'}
                </button>
                {formError && <div className="form-error">{formError}</div>}
              </form>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

export default App;