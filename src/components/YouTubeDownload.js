import { useState } from 'react';
import './YouTubeDownload.css';

export default function YouTubeDownload() {
  const [url, setUrl] = useState('');
  const [maxVideos, setMaxVideos] = useState(10);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('');
  const [channelData, setChannelData] = useState(null);
  const [error, setError] = useState('');

  const handleDownload = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setProgress(0);
    setStatus('Fetching channel info...');
    setError('');
    setChannelData(null);

    try {
      const res = await fetch('/api/youtube/channel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim(), maxVideos: Math.min(Math.max(1, maxVideos), 100) }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || 'Failed to fetch channel data');
      }

      // Read streaming JSON response for progress
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        // Process newline-delimited JSON messages
        const lines = buffer.split('\n');
        buffer = lines.pop(); // keep incomplete line

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const msg = JSON.parse(line);
            if (msg.type === 'progress') {
              setProgress(msg.percent);
              setStatus(msg.message);
            } else if (msg.type === 'complete') {
              setChannelData(msg.data);
              setProgress(100);
              setStatus(`Done! Downloaded ${msg.data.videos.length} videos from ${msg.data.channel_name}`);
            } else if (msg.type === 'error') {
              throw new Error(msg.message);
            }
          } catch (e) {
            // JSON parse error — might be partial chunk, ignore
          }
        }
      }
    } catch (err) {
      setError(err.message);
      setStatus('');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveJson = () => {
    if (!channelData) return;
    const blob = new Blob([JSON.stringify(channelData, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${channelData.channel_name || 'channel'}_data.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="yt-download">
      <div className="yt-download-card">
        <h2>YouTube Channel Download</h2>
        <p className="yt-subtitle">Enter a YouTube channel URL to download video metadata</p>

        <div className="yt-form">
          <input
            type="text"
            placeholder="https://www.youtube.com/@channelname"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            disabled={loading}
            className="yt-url-input"
          />

          <div className="yt-options">
            <label className="yt-max-label">
              Max videos:
              <input
                type="number"
                min={1}
                max={100}
                value={maxVideos}
                onChange={(e) => setMaxVideos(Number(e.target.value))}
                disabled={loading}
                className="yt-max-input"
              />
            </label>
            <button
              onClick={handleDownload}
              disabled={loading || !url.trim()}
              className="yt-download-btn"
            >
              {loading ? 'Downloading...' : 'Download Channel Data'}
            </button>
          </div>
        </div>

        {loading && (
          <div className="yt-progress">
            <div className="yt-progress-bar">
              <div className="yt-progress-fill" style={{ width: `${progress}%` }} />
            </div>
            <p className="yt-progress-text">{status} ({Math.round(progress)}%)</p>
          </div>
        )}

        {error && <p className="yt-error">{error}</p>}

        {channelData && !loading && (
          <div className="yt-result">
            <div className="yt-result-header">
              <h3>{channelData.channel_name}</h3>
              <span className="yt-video-count">{channelData.videos.length} videos</span>
            </div>
            <div className="yt-video-list">
              {channelData.videos.slice(0, 5).map((v, i) => (
                <div key={i} className="yt-video-item">
                  <span className="yt-video-title">{v.title}</span>
                  <span className="yt-video-views">{Number(v.view_count).toLocaleString()} views</span>
                </div>
              ))}
              {channelData.videos.length > 5 && (
                <p className="yt-more">...and {channelData.videos.length - 5} more</p>
              )}
            </div>
            <button onClick={handleSaveJson} className="yt-save-btn">
              Download JSON
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
