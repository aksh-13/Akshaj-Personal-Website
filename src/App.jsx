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

function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [text, setText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [loopNum, setLoopNum] = useState(0);
  const [typingSpeed, setTypingSpeed] = useState(150);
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
    const handleTyping = () => {
      const i = loopNum % phrases.length;
      const fullText = phrases[i];

      setText(
        isDeleting
          ? fullText.substring(0, text.length - 1)
          : fullText.substring(0, text.length + 1)
      );

      setTypingSpeed(isDeleting ? 30 : 150);

      if (!isDeleting && text === fullText) {
        setTimeout(() => setIsDeleting(true), 500);
      } else if (isDeleting && text === '') {
        setIsDeleting(false);
        setLoopNum(loopNum + 1);
      }
    };

    const timer = setTimeout(handleTyping, typingSpeed);

    return () => clearTimeout(timer);
  }, [text, isDeleting, loopNum, typingSpeed]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollPosition = window.scrollY;
      const headerHeight = headerRef.current?.offsetHeight || 0;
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
      <div className="star-field">
        <div className="layer"></div>
        <div className="layer"></div>
        <div className="layer"></div>
      </div>
      <div className={`main-content ${!isLoading ? 'zoom-in' : ''}`}>
        <div id="root">
          <nav className="navbar">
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
            <a href={resume} download="Akshaj_Shrotri_Resume.pdf">Resume</a>
            <a href="https://www.linkedin.com/in/akshaj-shrotri-54907a202/" target="_blank" rel="noopener noreferrer">
              <img src={linkedinLogo} alt="LinkedIn" className="navbar-logo" />
            </a>
            <a href="https://github.com/aksh-13" target="_blank" rel="noopener noreferrer">
              <img src={githubLogo} alt="GitHub" className="navbar-logo" />
            </a>
          </nav>

          <header id="home" ref={headerRef} className="header">
            <div className="header-left">
              <div className="name">Akshaj Shrotri</div>
              <div className="typewriter">
                I am {text}
                <span className="blink-caret"></span>
              </div>
            </div>
            <div className="profile-photo">
              <img src={portraitImg} alt="Akshaj Shrotri" />
            </div>
          </header>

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
              <div className="thank-you">Thank you for reaching out!<br />I'll get back to you soon.</div>
            ) : (
              <form className="contact-form" onSubmit={handleContactSubmit}>
                <input type="text" name="name" placeholder="Your Name" required />
                <input type="email" name="email" placeholder="Your Email" required />
                <textarea name="message" placeholder="Your Message" rows="5" required></textarea>
                <button type="submit" disabled={formLoading}>{formLoading ? 'Sending...' : 'Send Message'}</button>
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