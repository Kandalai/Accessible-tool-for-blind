import { BrowserRouter, Routes, Route, NavLink, Link, useLocation } from 'react-router-dom';
import Dashboard from './pages/Dashboard';
import UploadMaterial from './pages/UploadMaterial';
import AskQuestion from './pages/AskQuestion';
import LearningMaterials from './pages/LearningMaterials';
import Settings from './pages/Settings';
import { useCallback, useEffect, useRef, useState } from 'react';

function RouteMetadata() {
  const { pathname } = useLocation();
  useEffect(() => {
    const names = { '/': 'Home', '/upload': 'Upload Material', '/ask': 'Ask a Question', '/materials': 'My Materials', '/settings': 'Accessibility Settings' };
    document.title = `${names[pathname] || 'Learning Assistant'} | AI Learning Assistant`;
  }, [pathname]);
  return null;
}

// Status message context can be used to announce things globally
export default function App() {
  const [ariaMessage, setAriaMessage] = useState('');
  const announcementTimer = useRef(null);

  const announce = useCallback((message) => {
    window.clearTimeout(announcementTimer.current);
    setAriaMessage(message);
    announcementTimer.current = window.setTimeout(() => setAriaMessage(''), 5000);
  }, []);

  useEffect(() => () => window.clearTimeout(announcementTimer.current), []);

  useEffect(() => {
    try {
      const settings = JSON.parse(localStorage.getItem('learningAssistantSettings') || '{}');
      document.documentElement.dataset.contrast = settings.highContrast ? 'high' : 'standard';
      document.documentElement.style.fontSize = `${settings.textSize || 110}%`;
    } catch {
      document.documentElement.dataset.contrast = 'standard';
    }
  }, []);

  return (
    <BrowserRouter>
      <RouteMetadata />
      <a href="#main-content" className="skip-link">Skip to main content</a>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {ariaMessage}
      </div>
      
      <header role="banner" style={{ padding: '1rem', borderBottom: '2px solid black' }}>
        <div style={{ maxWidth: '800px', margin: '0 auto', display: 'flex', flexWrap: 'wrap', gap: '8px 16px', justifyContent: 'space-between', alignItems: 'center' }}>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}><Link className="site-title" to="/" aria-label="AI Learning Assistant home">AI Learning Assistant</Link></h1>
          <nav className="primary-nav" aria-label="Primary navigation">
            <NavLink to="/upload">Upload</NavLink>
            <NavLink to="/materials">Learning materials</NavLink>
            <NavLink to="/settings">Accessibility settings</NavLink>
          </nav>
        </div>
      </header>

      <main id="main-content" tabIndex="-1">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/upload" element={<UploadMaterial />} />
          <Route path="/ask" element={<AskQuestion />} />
          <Route path="/materials" element={<LearningMaterials announce={announce} />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
