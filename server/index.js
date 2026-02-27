require('dotenv').config();
const express = require('express');
const { MongoClient, ObjectId } = require('mongodb');
const bcrypt = require('bcryptjs');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

const URI = process.env.REACT_APP_MONGODB_URI || process.env.MONGODB_URI || process.env.REACT_APP_MONGO_URI;
const DB = 'chatapp';

let db;

async function connect() {
  const client = await MongoClient.connect(URI);
  db = client.db(DB);
  console.log('MongoDB connected');
}

app.get('/', (req, res) => {
  res.send(`
    <html>
      <body style="font-family:sans-serif;padding:2rem;background:#00356b;color:white;min-height:100vh;display:flex;align-items:center;justify-content:center;margin:0">
        <div style="text-align:center">
          <h1>Chat API Server</h1>
          <p>Backend is running. Use the React app at <a href="http://localhost:3000" style="color:#ffd700">localhost:3000</a></p>
          <p><a href="/api/status" style="color:#ffd700">Check DB status</a></p>
        </div>
      </body>
    </html>
  `);
});

app.get('/api/status', async (req, res) => {
  try {
    const usersCount = await db.collection('users').countDocuments();
    const sessionsCount = await db.collection('sessions').countDocuments();
    res.json({ usersCount, sessionsCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Users ────────────────────────────────────────────────────────────────────

app.post('/api/users', async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = String(username).trim().toLowerCase();
    const existing = await db.collection('users').findOne({ username: name });
    if (existing) return res.status(400).json({ error: 'Username already exists' });
    const hashed = await bcrypt.hash(password, 10);
    await db.collection('users').insertOne({
      username: name,
      password: hashed,
      email: email ? String(email).trim().toLowerCase() : null,
      firstName: firstName ? String(firstName).trim() : '',
      lastName: lastName ? String(lastName).trim() : '',
      createdAt: new Date().toISOString(),
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/users/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password)
      return res.status(400).json({ error: 'Username and password required' });
    const name = username.trim().toLowerCase();
    const user = await db.collection('users').findOne({ username: name });
    if (!user) return res.status(401).json({ error: 'User not found' });
    const ok = await bcrypt.compare(password, user.password);
    if (!ok) return res.status(401).json({ error: 'Invalid password' });
    res.json({ ok: true, username: name, firstName: user.firstName || '', lastName: user.lastName || '' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Sessions ─────────────────────────────────────────────────────────────────

app.get('/api/sessions', async (req, res) => {
  try {
    const { username } = req.query;
    if (!username) return res.status(400).json({ error: 'username required' });
    const sessions = await db
      .collection('sessions')
      .find({ username })
      .sort({ createdAt: -1 })
      .toArray();
    res.json(
      sessions.map((s) => ({
        id: s._id.toString(),
        agent: s.agent || null,
        title: s.title || null,
        createdAt: s.createdAt,
        messageCount: (s.messages || []).length,
      }))
    );
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/sessions', async (req, res) => {
  try {
    const { username, agent } = req.body;
    if (!username) return res.status(400).json({ error: 'username required' });
    const { title } = req.body;
    const result = await db.collection('sessions').insertOne({
      username,
      agent: agent || null,
      title: title || null,
      createdAt: new Date().toISOString(),
      messages: [],
    });
    res.json({ id: result.insertedId.toString() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/sessions/:id', async (req, res) => {
  try {
    await db.collection('sessions').deleteOne({ _id: new ObjectId(req.params.id) });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/sessions/:id/title', async (req, res) => {
  try {
    const { title } = req.body;
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(req.params.id) },
      { $set: { title } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── Messages ─────────────────────────────────────────────────────────────────

app.post('/api/messages', async (req, res) => {
  try {
    const { session_id, role, content, imageData, charts, toolCalls } = req.body;
    if (!session_id || !role || content === undefined)
      return res.status(400).json({ error: 'session_id, role, content required' });
    const msg = {
      role,
      content,
      timestamp: new Date().toISOString(),
      ...(imageData && {
        imageData: Array.isArray(imageData) ? imageData : [imageData],
      }),
      ...(charts?.length && { charts }),
      ...(toolCalls?.length && { toolCalls }),
    };
    await db.collection('sessions').updateOne(
      { _id: new ObjectId(session_id) },
      { $push: { messages: msg } }
    );
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/messages', async (req, res) => {
  try {
    const { session_id } = req.query;
    if (!session_id) return res.status(400).json({ error: 'session_id required' });
    const doc = await db
      .collection('sessions')
      .findOne({ _id: new ObjectId(session_id) });
    const raw = doc?.messages || [];
    const msgs = raw.map((m, i) => {
      const arr = m.imageData
        ? Array.isArray(m.imageData)
          ? m.imageData
          : [m.imageData]
        : [];
      return {
        id: `${doc._id}-${i}`,
        role: m.role,
        content: m.content,
        timestamp: m.timestamp,
        images: arr.length
          ? arr.map((img) => ({ data: img.data, mimeType: img.mimeType }))
          : undefined,
        charts: m.charts?.length ? m.charts : undefined,
        toolCalls: m.toolCalls?.length ? m.toolCalls : undefined,
      };
    });
    res.json(msgs);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─────────────────────────────────────────────────────────────────────────────

// ── YouTube Channel Data Download ────────────────────────────────────────────

const { YoutubeTranscript } = require('youtube-transcript');

async function fetchYouTubeChannelData(channelUrl, maxVideos, sendProgress) {
  // Extract channel handle or ID from URL
  const handleMatch = channelUrl.match(/@([\w.-]+)/);
  const idMatch = channelUrl.match(/channel\/(UC[\w-]+)/);

  // Step 1: Find the channel — resolve handle to channel ID using oembed + scraping
  sendProgress(2, 'Resolving channel...');

  // Fetch channel page HTML to extract channel ID
  const pageRes = await fetch(channelUrl, {
    headers: { 'Accept-Language': 'en-US,en;q=0.9' }
  });
  if (!pageRes.ok) throw new Error('Could not reach YouTube channel page');
  const html = await pageRes.text();

  // Extract channel ID from meta tag or JSON
  let channelId = null;
  const cidMatch = html.match(/"channelId":"(UC[\w-]+)"/);
  if (cidMatch) channelId = cidMatch[1];
  if (!channelId) {
    const metaMatch = html.match(/<meta\s+itemprop="channelId"\s+content="(UC[\w-]+)"/);
    if (metaMatch) channelId = metaMatch[1];
  }
  if (!channelId && idMatch) channelId = idMatch[1];
  if (!channelId) throw new Error('Could not find channel ID. Check the URL.');

  // Extract channel name
  let channelName = 'Unknown Channel';
  const nameMatch = html.match(/"name":"([^"]+)"/);
  if (nameMatch) channelName = nameMatch[1];

  sendProgress(5, `Found channel: ${channelName}`);

  // Step 2: Get video IDs from RSS feed (no API key needed, up to 15 recent) 
  // For more, we'll scrape the channel videos page
  sendProgress(8, 'Fetching video list...');

  let videoIds = [];

  // Try RSS feed first (gets ~15 recent videos)
  try {
    const rssRes = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${channelId}`);
    if (rssRes.ok) {
      const rssText = await rssRes.text();
      const idMatches = [...rssText.matchAll(/<yt:videoId>([\w-]+)<\/yt:videoId>/g)];
      videoIds = idMatches.map(m => m[1]);
    }
  } catch (e) { /* fallback below */ }

  // If RSS isn't enough, scrape channel page for more video IDs
  if (videoIds.length < maxVideos) {
    const vidMatches = [...html.matchAll(/"videoId":"([\w-]{11})"/g)];
    const scraped = [...new Set(vidMatches.map(m => m[1]))];
    // Merge, keeping RSS order first
    const idSet = new Set(videoIds);
    for (const id of scraped) {
      if (!idSet.has(id)) {
        videoIds.push(id);
        idSet.add(id);
      }
    }
  }

  videoIds = videoIds.slice(0, maxVideos);
  if (!videoIds.length) throw new Error('No videos found for this channel');

  sendProgress(12, `Found ${videoIds.length} videos. Downloading metadata...`);

  // Step 3: Fetch metadata for each video using oembed + noembed / page scraping
  const videos = [];

  for (let i = 0; i < videoIds.length; i++) {
    const vid = videoIds[i];
    const pct = 12 + Math.round((i / videoIds.length) * 80);
    sendProgress(pct, `Downloading video ${i + 1}/${videoIds.length}...`);

    try {
      // Fetch video page to extract metadata from JSON-LD / ytInitialPlayerResponse
      const videoPageRes = await fetch(`https://www.youtube.com/watch?v=${vid}`, {
        headers: { 'Accept-Language': 'en-US,en;q=0.9' }
      });
      const videoHtml = await videoPageRes.text();

      // Extract data from ytInitialPlayerResponse
      let title = '', description = '', duration = 0, publishDate = '';
      let viewCount = 0, likeCount = 0, commentCount = 0;

      // Title
      const titleMatch = videoHtml.match(/"title":"([^"]*?)"/);
      if (titleMatch) title = JSON.parse(`"${titleMatch[1]}"`);

      // Description (short)
      const descMatch = videoHtml.match(/"shortDescription":"((?:[^"\\]|\\.)*)"/);
      if (descMatch) {
        try { description = JSON.parse(`"${descMatch[1]}"`); } catch { description = descMatch[1]; }
      }

      // Duration in seconds
      const durMatch = videoHtml.match(/"lengthSeconds":"(\d+)"/);
      if (durMatch) duration = parseInt(durMatch[1]);

      // Publish date (ISO 8601: "2024-08-17T07:59:43-07:00")
      const dateMatch = videoHtml.match(/"publishDate":"(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) publishDate = dateMatch[1];
      if (!publishDate) {
        const dateMatch2 = videoHtml.match(/"uploadDate":"(\d{4}-\d{2}-\d{2})/);
        if (dateMatch2) publishDate = dateMatch2[1];
      }

      // View count
      const viewMatch = videoHtml.match(/"viewCount":"(\d+)"/);
      if (viewMatch) viewCount = parseInt(viewMatch[1]);

      // Like count (approximate from ytInitialData)
      const likeMatch = videoHtml.match(/"label":"([\d,]+) likes"/);
      if (likeMatch) likeCount = parseInt(likeMatch[1].replace(/,/g, ''));

      // Comment count
      const commentMatch = videoHtml.match(/"commentCount":"(\d+)"/);
      if (commentMatch) commentCount = parseInt(commentMatch[1]);

      // Try to get transcript
      let transcript = '';
      try {
        const transcriptData = await YoutubeTranscript.fetchTranscript(vid);
        transcript = transcriptData.map(t => t.text).join(' ');
      } catch { /* no transcript available */ }

      videos.push({
        title,
        description: description.slice(0, 2000),
        transcript: transcript.slice(0, 5000),
        duration,
        release_date: publishDate,
        view_count: viewCount,
        like_count: likeCount,
        comment_count: commentCount,
        video_url: `https://www.youtube.com/watch?v=${vid}`,
        video_id: vid,
        thumbnail: `https://img.youtube.com/vi/${vid}/hqdefault.jpg`,
      });
    } catch (err) {
      console.error(`Failed to fetch video ${vid}:`, err.message);
      // skip this video
    }
  }

  sendProgress(95, 'Finalizing...');

  return {
    channel_name: channelName,
    channel_url: channelUrl,
    channel_id: channelId,
    download_date: new Date().toISOString(),
    video_count: videos.length,
    videos,
  };
}

app.post('/api/youtube/channel', async (req, res) => {
  try {
    const { url, maxVideos = 10 } = req.body;
    if (!url) return res.status(400).json({ error: 'URL required' });

    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Transfer-Encoding', 'chunked');

    const sendProgress = (percent, message) => {
      res.write(JSON.stringify({ type: 'progress', percent, message }) + '\n');
    };

    const data = await fetchYouTubeChannelData(url, Math.min(maxVideos, 100), sendProgress);
    res.write(JSON.stringify({ type: 'complete', data }) + '\n');
    res.end();
  } catch (err) {
    // If headers already sent, send error as NDJSON
    if (res.headersSent) {
      res.write(JSON.stringify({ type: 'error', message: err.message }) + '\n');
      res.end();
    } else {
      res.status(500).json({ error: err.message });
    }
  }
});

// ── Image generation proxy (Gemini) ──────────────────────────────────────────

app.post('/api/generate-image', async (req, res) => {
  try {
    const { prompt, anchorImage } = req.body;
    if (!prompt) return res.status(400).json({ error: 'prompt required' });

    const { GoogleGenerativeAI } = require('@google/generative-ai');
    const apiKey = process.env.REACT_APP_GEMINI_API_KEY || process.env.GEMINI_API_KEY;
    if (!apiKey) return res.status(500).json({ error: 'No Gemini API key configured' });

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash-exp-image-generation' });

    const parts = [];
    parts.push({ text: `Generate an image based on this prompt: ${prompt}` });
    if (anchorImage) {
      parts.push({
        inlineData: { mimeType: anchorImage.mimeType || 'image/png', data: anchorImage.data },
      });
    }

    const result = await model.generateContent({
      contents: [{ role: 'user', parts }],
      generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
    });

    const response = result.response;
    const respParts = response.candidates?.[0]?.content?.parts || [];

    let imageData = null;
    let text = '';
    for (const part of respParts) {
      if (part.inlineData) {
        imageData = { data: part.inlineData.data, mimeType: part.inlineData.mimeType };
      }
      if (part.text) text += part.text;
    }

    if (!imageData) return res.status(500).json({ error: 'No image generated' });
    res.json({ image: imageData, text });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3001;

connect()
  .then(() => {
    app.listen(PORT, () => console.log(`Server on http://localhost:${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
