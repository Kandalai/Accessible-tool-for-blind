import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMaterials, removeMaterial, selectMaterial } from '../utils/materials';

export default function LearningMaterials({ announce }) {
  const [materials, setMaterials] = useState(getMaterials);
  const [selectedId, setSelectedId] = useState(() => sessionStorage.getItem('learningAssistantCurrentMaterialId') || getMaterials()[0]?.id || null);
  const headingRef = useRef(null);
  const selected = materials.find((material) => material.id === selectedId);

  useEffect(() => {
    announce(`${materials.length} learning materials available.`);
    headingRef.current?.focus();
  }, [announce, materials.length]);

  function choose(material) {
    setSelectedId(material.id);
    selectMaterial(material);
    announce(`${material.name} selected. Ask a Question will use this material.`);
  }

  function remove(id) {
    const updated = removeMaterial(id);
    setMaterials(updated);
    const current = sessionStorage.getItem('learningAssistantCurrentMaterialId');
    setSelectedId(current || updated[0]?.id || null);
    announce('Material removed from this browser tab.');
    window.requestAnimationFrame(() => headingRef.current?.focus());
  }

  return (
    <section>
      <h2 tabIndex="-1" ref={headingRef}>My Learning Materials</h2>
      {materials.length === 0 ? (
        <div className="card"><p>No materials saved in this browser tab yet.</p><Link className="btn-high-contrast" to="/upload">Upload Learning Material</Link></div>
      ) : (
        <div className="materials-layout">
          <ul className="card materials-list" aria-label="Saved learning materials">
            {materials.map((material) => (
              <li key={material.id}>
                <button type="button" className="material-select" aria-current={material.id === selectedId ? 'true' : undefined} onClick={() => choose(material)}>
                  <strong>{material.name}</strong><span>{new Date(material.uploadedAt).toLocaleString()}</span>
                </button>
                <button type="button" className="remove-button" onClick={() => remove(material.id)} aria-label={`Remove ${material.name}`}>Remove</button>
              </li>
            ))}
          </ul>
          {selected && (
            <article className="card" aria-label={`Analysis of ${selected.name}`}>
              <h3>{selected.name}</h3>
              <p><strong>Uploaded:</strong> {new Date(selected.uploadedAt).toLocaleString()}</p>
              {selected.analysis.text_content && <><h4>Extracted Text</h4><p className="preserve-lines">{selected.analysis.text_content}</p></>}
              {selected.analysis.visual_analysis && <><h4>Visual Analysis</h4><p className="preserve-lines">{selected.analysis.visual_analysis}</p></>}
              {!selected.analysis.text_content && !selected.analysis.visual_analysis && <p>No text or visual details were returned for this file.</p>}
              <p>This material is selected for questions.</p>
              <Link to="/ask">Ask a Question about this material</Link>
            </article>
          )}
        </div>
      )}
      <p><Link to="/upload">Upload another material</Link></p>
    </section>
  );
}
