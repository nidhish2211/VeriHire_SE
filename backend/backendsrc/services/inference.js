const bands = ['LIKELY FAKE', 'SUSPICIOUS', 'looks OK'];
const severities = ['low', 'medium', 'high'];
const isText = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max;

async function analyze(text) {
  const origin = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
  const token = process.env.ML_SERVICE_TOKEN;
  const timeout = Number(process.env.ML_TIMEOUT_MS || 30000);
  if (!token) throw Object.assign(new Error('Inference token is missing'), { status: 503 });
  try {
    const response = await fetch(new URL('/analyze', origin), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ text }),
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    });
    if (response.status === 422) throw Object.assign(new Error('Posting text rejected'), { status: 400 });
    if (!response.ok) throw new Error(`Inference returned HTTP ${response.status}`);
    const { verdict, model_band, fake_probability, words, flags, modelVersion } = await response.json();
    if (
      ![...bands, 'NOT ENOUGH TEXT'].includes(verdict) || !bands.includes(model_band) ||
      !Number.isFinite(fake_probability) || fake_probability < 0 || fake_probability > 1 ||
      !Number.isInteger(words) || words < 1 || !isText(modelVersion, 128) ||
      !Array.isArray(flags) || flags.length > 32 || !flags.every(flag =>
        flag && isText(flag.rule, 100) && severities.includes(flag.severity) && isText(flag.label, 250))
    ) throw new Error('Inference response failed validation');
    return {
      verdict, model_band, fake_probability, words, modelVersion,
      flags: flags.map(({ rule, severity, label }) => ({ rule, severity, label })),
    };
  } catch (error) {
    throw Object.assign(new Error('Inference request failed', { cause: error }), {
      status: error.status || (error.name === 'TimeoutError' ? 504 : 503),
    });
  }
}

module.exports = { analyze };
