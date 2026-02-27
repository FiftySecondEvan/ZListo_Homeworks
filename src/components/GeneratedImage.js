import React, { useState } from 'react';
import './GeneratedImage.css';

/**
 * Renders a Gemini-generated image with enlarge + download.
 * Props:
 *   image         – { data: base64, mimeType }
 *   prompt        – string (the generation prompt)
 *   generatedText – optional accompanying text from Gemini
 *   error         – optional error message
 */
export default function GeneratedImage({ image, prompt, generatedText, error }) {
  const [enlarged, setEnlarged] = useState(false);

  if (error) {
    return (
      <div className="gen-img-error">
        ⚠️ Image generation failed: {error}
      </div>
    );
  }

  if (!image?.data) return null;

  const src = `data:${image.mimeType};base64,${image.data}`;

  const handleDownload = () => {
    const ext = image.mimeType?.includes('png') ? 'png' : 'jpg';
    const a = document.createElement('a');
    a.href = src;
    a.download = `generated_image.${ext}`;
    a.click();
  };

  return (
    <>
      <div className="gen-img-container">
        <div className="gen-img-header">
          <span className="gen-img-label">🎨 Generated Image</span>
          <div className="gen-img-actions">
            <button className="gen-img-btn" onClick={() => setEnlarged(true)} title="Enlarge">⛶</button>
            <button className="gen-img-btn" onClick={handleDownload} title="Download">⬇</button>
          </div>
        </div>
        <img
          src={src}
          alt={prompt || 'Generated image'}
          className="gen-img-preview"
          onClick={() => setEnlarged(true)}
        />
        {generatedText && (
          <p className="gen-img-caption">{generatedText}</p>
        )}
      </div>

      {enlarged && (
        <div className="gen-img-modal-backdrop" onClick={() => setEnlarged(false)}>
          <div className="gen-img-modal" onClick={(e) => e.stopPropagation()}>
            <div className="gen-img-header">
              <span className="gen-img-label">🎨 Generated Image</span>
              <div className="gen-img-actions">
                <button className="gen-img-btn" onClick={handleDownload} title="Download">⬇</button>
                <button className="gen-img-btn" onClick={() => setEnlarged(false)} title="Close">✕</button>
              </div>
            </div>
            <img src={src} alt={prompt || 'Generated image'} className="gen-img-full" />
          </div>
        </div>
      )}
    </>
  );
}
