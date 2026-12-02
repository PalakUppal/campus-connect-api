import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../app.js';

describe('POST /predict ML proxy', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards valid payload with X-API-Key and returns ML response', async () => {
    const mlResponse = {
      placed_probability: 0.9299,
      label: 'likely',
      model_version: 'v1',
    };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(mlResponse), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const payload = { cgpa: 8.2, internships: 2, projects: 4, coding_score: 75 };
    const res = await request(app).post('/predict').send(payload);

    expect(res.status).toBe(200);
    expect(res.body).toEqual(mlResponse);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/predict$/);
    expect(options.headers['X-API-Key']).toBeTruthy();
  });

  it('preserves 422 validation errors from the ML service', async () => {
    const errBody = { detail: [{ loc: ['body', 'cgpa'], msg: 'Input should be less than or equal to 10' }] };
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify(errBody), {
          status: 422,
          headers: { 'Content-Type': 'application/json' },
        })
      )
    );

    const res = await request(app)
      .post('/predict')
      .send({ cgpa: 15, internships: 2, projects: 4, coding_score: 75 });

    expect(res.status).toBe(422);
    expect(res.body).toEqual(errBody);
  });

  it('returns 502 when the ML service is unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));

    const res = await request(app)
      .post('/predict')
      .send({ cgpa: 8.2, internships: 2, projects: 4, coding_score: 75 });

    expect(res.status).toBe(502);
    expect(res.body.detail).toMatch(/Could not reach the ML service/);
  });
});
