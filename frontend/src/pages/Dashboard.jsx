import { useNavigate } from 'react-router-dom';
import { Upload, BookOpen } from 'lucide-react';
import { useEffect, useRef } from 'react';

export default function Dashboard() {
  const navigate = useNavigate();
  const headingRef = useRef(null);

  useEffect(() => {
    if (headingRef.current) {
      headingRef.current.focus();
    }
  }, []);

  return (
    <div className="dashboard">
      <h2 tabIndex="-1" ref={headingRef}>Learn from your materials</h2>
      <p>Upload a document or presentation to get a clear explanation and ask questions about it.</p>
      
      <div className="actions" style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginTop: '32px' }}>
        <button
          className="btn-high-contrast"
          onClick={() => navigate('/upload')}
          aria-label="Upload learning material"
        >
          <Upload aria-hidden="true" size={24} />
          Upload Material
        </button>
        
        <button
          className="btn-high-contrast"
          onClick={() => navigate('/materials')}
          aria-label="View my learning materials"
        >
          <BookOpen aria-hidden="true" size={24} />
          My Materials
        </button>

      </div>
    </div>
  );
}
