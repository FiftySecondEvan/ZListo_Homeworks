// ── JSON Tool Declarations for YouTube channel data ──────────────────────────

export const JSON_TOOL_DECLARATIONS = [
  {
    name: 'compute_stats_json',
    description:
      'Compute descriptive statistics (mean, median, std, min, max) for any numeric field in the loaded YouTube channel JSON data. Use this when the user asks for statistics, average, or distribution of a numeric field like view_count, like_count, comment_count, or duration.',
    parameters: {
      type: 'OBJECT',
      properties: {
        field: {
          type: 'STRING',
          description:
            'The numeric field name from the video objects. Must be one of: view_count, like_count, comment_count, duration.',
        },
      },
      required: ['field'],
    },
  },
  {
    name: 'plot_metric_vs_time',
    description:
      'Plot any numeric field (views, likes, comments, duration, etc.) vs time for the channel videos. The plot will be rendered as an interactive React chart in the chat. Use this when the user asks to plot, chart, or graph any metric over time.',
    parameters: {
      type: 'OBJECT',
      properties: {
        metric: {
          type: 'STRING',
          description:
            'The numeric field to plot on the Y axis. Must be one of: view_count, like_count, comment_count, duration.',
        },
        title: {
          type: 'STRING',
          description: 'Optional chart title. If not provided, a default will be generated.',
        },
      },
      required: ['metric'],
    },
  },
  {
    name: 'play_video',
    description:
      'Play/open a YouTube video from the loaded channel data. Use this when the user asks to play, open, watch, or show a specific video. The user may specify by title (partial match), ordinal (e.g. "first", "third"), or by "most viewed", "least viewed", etc. Returns the video title, thumbnail, and URL for display as a clickable card.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description:
            'The user\'s video selection query. Can be a partial title match, an ordinal like "first" or "third", or keywords like "most viewed", "least viewed", "most liked", "newest", "oldest".',
        },
      },
      required: ['query'],
    },
  },
  {
    name: 'generateImage',
    description:
      'Generate an image based on a text prompt. Optionally use an anchor/reference image that was dragged into the chat. Use this when the user asks to generate, create, draw, or make an image.',
    parameters: {
      type: 'OBJECT',
      properties: {
        prompt: {
          type: 'STRING',
          description: 'Detailed text description of the image to generate.',
        },
      },
      required: ['prompt'],
    },
  },
];

// ── Client-side execution of JSON tools ──────────────────────────────────────

function median(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function std(arr) {
  const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
  const variance = arr.reduce((sum, val) => sum + (val - mean) ** 2, 0) / arr.length;
  return Math.sqrt(variance);
}

export function executeJsonTool(toolName, args, jsonData) {
  const videos = jsonData?.videos || [];

  if (toolName === 'compute_stats_json') {
    const { field } = args;
    const values = videos.map((v) => Number(v[field])).filter((n) => !isNaN(n));
    if (!values.length) return { error: `No numeric values found for field "${field}"` };
    const sum = values.reduce((a, b) => a + b, 0);
    const mean = sum / values.length;
    return {
      field,
      count: values.length,
      mean: Math.round(mean * 100) / 100,
      median: Math.round(median(values) * 100) / 100,
      std: Math.round(std(values) * 100) / 100,
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }

  if (toolName === 'plot_metric_vs_time') {
    const { metric, title } = args;
    const chartData = videos
      .filter((v) => v[metric] !== undefined && v[metric] !== null)
      .map((v, idx) => ({
        date: v.release_date || v.publish_date || `Video ${idx + 1}`,
        value: Number(v[metric]),
        title: v.title,
      }))
      .filter((d) => !isNaN(d.value))
      .sort((a, b) => {
        const da = new Date(a.date), db = new Date(b.date);
        return isNaN(da) || isNaN(db) ? 0 : da - db;
      });

    if (!chartData.length) return { error: `No data for metric "${metric}"` };

    return {
      _chartType: 'metric_vs_time',
      metric,
      title: title || `${metric.replace(/_/g, ' ')} vs Time`,
      data: chartData,
    };
  }

  if (toolName === 'play_video') {
    const { query } = args;
    const q = query.toLowerCase();

    let video = null;

    // Ordinals
    const ordinals = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, eighth: 7, ninth: 8, tenth: 9, last: videos.length - 1 };
    for (const [word, idx] of Object.entries(ordinals)) {
      if (q.includes(word) && idx < videos.length) {
        video = videos[idx];
        break;
      }
    }

    // Number ordinal (e.g. "video 3")
    if (!video) {
      const numMatch = q.match(/(?:video|#)\s*(\d+)/);
      if (numMatch) {
        const idx = parseInt(numMatch[1]) - 1;
        if (idx >= 0 && idx < videos.length) video = videos[idx];
      }
    }

    // Sort-based selectors
    if (!video) {
      if (q.includes('most viewed') || q.includes('most views') || q.includes('popular')) {
        video = [...videos].sort((a, b) => (b.view_count || 0) - (a.view_count || 0))[0];
      } else if (q.includes('least viewed') || q.includes('fewest views')) {
        video = [...videos].sort((a, b) => (a.view_count || 0) - (b.view_count || 0))[0];
      } else if (q.includes('most liked') || q.includes('most likes')) {
        video = [...videos].sort((a, b) => (b.like_count || 0) - (a.like_count || 0))[0];
      } else if (q.includes('newest') || q.includes('most recent') || q.includes('latest')) {
        video = [...videos].sort((a, b) => new Date(b.release_date || b.publish_date || 0) - new Date(a.release_date || a.publish_date || 0))[0];
      } else if (q.includes('oldest')) {
        video = [...videos].sort((a, b) => new Date(a.release_date || a.publish_date || 0) - new Date(b.release_date || b.publish_date || 0))[0];
      } else if (q.includes('longest')) {
        video = [...videos].sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
      } else if (q.includes('shortest')) {
        video = [...videos].sort((a, b) => (a.duration || 0) - (b.duration || 0))[0];
      }
    }

    // Title search (fuzzy)
    if (!video) {
      const match = videos.find((v) => v.title?.toLowerCase().includes(q));
      if (match) video = match;
    }

    // Keyword search in title
    if (!video) {
      const words = q.split(/\s+/).filter((w) => w.length > 2);
      for (const v of videos) {
        const t = v.title?.toLowerCase() || '';
        if (words.some((w) => t.includes(w))) {
          video = v;
          break;
        }
      }
    }

    if (!video) return { error: `Could not find a video matching "${query}"` };

    return {
      _chartType: 'play_video',
      title: video.title,
      thumbnail: video.thumbnail,
      video_url: video.video_url,
      video_id: video.video_id,
      view_count: video.view_count,
      duration: video.duration,
    };
  }

  if (toolName === 'generateImage') {
    // This is handled specially — returns a marker for the Chat component
    return { _chartType: 'generateImage', prompt: args.prompt };
  }

  return { error: `Unknown tool: ${toolName}` };
}
