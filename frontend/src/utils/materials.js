const MATERIALS_KEY = 'learningAssistantMaterials';
const CURRENT_ANALYSIS_KEY = 'learningAssistantAnalysis';

export function getMaterials() {
  try {
    const materials = JSON.parse(sessionStorage.getItem(MATERIALS_KEY) || '[]');
    return Array.isArray(materials) ? materials : [];
  } catch {
    return [];
  }
}

export function saveMaterial(name, analysis) {
  const savedAnalysis = {
    ...analysis,
    text_content: typeof analysis.text_content === 'string' ? analysis.text_content.slice(0, 60000) : '',
  };
  if (analysis.text_content?.length > savedAnalysis.text_content.length) {
    savedAnalysis.text_content += '\n\n[Text shortened in saved copy. The full extraction was shown after upload.]';
  }
  const material = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name,
    uploadedAt: new Date().toISOString(),
    analysis: savedAnalysis,
  };
  const materials = [material, ...getMaterials()].slice(0, 5);
  try {
    sessionStorage.setItem(MATERIALS_KEY, JSON.stringify(materials));
    sessionStorage.setItem(CURRENT_ANALYSIS_KEY, JSON.stringify(savedAnalysis));
    sessionStorage.setItem('learningAssistantCurrentMaterialId', material.id);
  } catch {
    // Keep upload success independent from browser storage quota or privacy settings.
  }
  return material;
}

export function selectMaterial(material) {
  sessionStorage.setItem(CURRENT_ANALYSIS_KEY, JSON.stringify(material.analysis));
  sessionStorage.setItem('learningAssistantCurrentMaterialId', material.id);
}

export function removeMaterial(id) {
  const materials = getMaterials().filter((material) => material.id !== id);
  sessionStorage.setItem(MATERIALS_KEY, JSON.stringify(materials));
  const currentId = sessionStorage.getItem('learningAssistantCurrentMaterialId');
  if (currentId === id) {
    const next = materials[0];
    if (next) selectMaterial(next);
    else {
      sessionStorage.removeItem('learningAssistantCurrentMaterialId');
      sessionStorage.removeItem(CURRENT_ANALYSIS_KEY);
    }
  }
  return materials;
}

export function getCurrentAnalysis() {
  try {
    return JSON.parse(sessionStorage.getItem(CURRENT_ANALYSIS_KEY) || 'null');
  } catch {
    return null;
  }
}
