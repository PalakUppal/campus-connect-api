import { Router } from 'express';

const router = Router();

function getMlConfig() {
  return {
    mlUrl: process.env.ML_URL || 'http://localhost:8000',
    apiKey: process.env.ML_API_KEY || 'dev-key',
  };
}

// POST /predict -> forwards placement prediction to the Python ML service with server-side X-API-Key
router.post('/', async (req, res) => {
  const { mlUrl, apiKey } = getMlConfig();
  try {
    const upstream = await fetch(`${mlUrl}/predict`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-Key': apiKey,
      },
      body: JSON.stringify(req.body ?? {}),
    });

    const text = await upstream.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { detail: text || 'Unexpected response from ML service' };
    }
    return res.status(upstream.status).json(data);
  } catch {
    return res.status(502).json({
      detail: `Could not reach the ML service on ${mlUrl}`,
    });
  }
});

export default router;
