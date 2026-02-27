import React from 'react';
import './VideoCard.css';

/**
 * Clickable YouTube video card.
 * Props:
 *   video – { title, thumbnail, video_url, video_id, view_count, duration, like_count }
 */
export default function VideoCard({ video }) {
  if (!video) return null;

  const {
    title,
    thumbnail,
    video_url,
    video_id,
    view_count,
    duration,
    like_count,
  } = video;

  const url = video_url || `https://www.youtube.com/watch?v=${video_id}`;
  const thumb =
    thumbnail || `https://img.youtube.com/vi/${video_id}/hqdefault.jpg`;

  const fmtNum = (n) => {
    if (n == null) return '—';
    const num = Number(n);
    if (num >= 1e6) return `${(num / 1e6).toFixed(1)}M`;
    if (num >= 1e3) return `${(num / 1e3).toFixed(1)}K`;
    return num.toLocaleString();
  };

  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="video-card-link"
    >
      <div className="video-card">
        <div className="video-card-thumb-wrap">
          <img src={thumb} alt={title} className="video-card-thumb" />
          {duration && <span className="video-card-duration">{duration}</span>}
        </div>
        <div className="video-card-info">
          <p className="video-card-title">{title}</p>
          <div className="video-card-stats">
            {view_count != null && (
              <span>👀 {fmtNum(view_count)} views</span>
            )}
            {like_count != null && (
              <span>👍 {fmtNum(like_count)}</span>
            )}
          </div>
        </div>
      </div>
    </a>
  );
}
