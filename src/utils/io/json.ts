import { Project } from '../../types/project';

export function exportProjectToJSON(project: Project): string {
  const projectCopy = JSON.parse(JSON.stringify(project));
  
  projectCopy.loadedFonts = projectCopy.loadedFonts.map((font: { data: ArrayBuffer }) => ({
    ...font,
    data: arrayBufferToBase64(font.data),
  }));

  return JSON.stringify(projectCopy, null, 2);
}

export function importProjectFromJSON(jsonString: string): Project {
  const project = JSON.parse(jsonString);
  
  project.loadedFonts = project.loadedFonts.map((font: { data: string }) => ({
    ...font,
    data: base64ToArrayBuffer(font.data),
  }));

  return project;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function downloadJSON(jsonContent: string, fileName: string): void {
  const blob = new Blob([jsonContent], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName.endsWith('.json') ? fileName : `${fileName}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function readJSONFile(file: File): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const content = e.target?.result as string;
        resolve(JSON.parse(content));
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = reject;
    reader.readAsText(file);
  });
}
