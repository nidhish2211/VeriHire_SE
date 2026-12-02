import { useEffect, useState } from 'react';
import { api } from './api';

export function useVerificationData(path) {
  const [result, setResult] = useState({ path: null });
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    api(path, { signal: controller.signal })
      .then(data => setResult({ path, data }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ path, error: error.message });
      });
    return () => controller.abort();
  }, [path]);
  return { ...(result.path === path ? result : {}), loading: Boolean(path && result.path !== path) };
}

export const riskLabel = verdict => ({
  'LIKELY FAKE': 'HIGH', SUSPICIOUS: 'MEDIUM', 'looks OK': 'LOW',
})[verdict] || 'INSUFFICIENT';

export function displayVerification(item) {
  return {
    ...item,
    id: item._id,
    posting: item.title || 'Posting text',
    company: item.company || '—',
    risk: riskLabel(item.verdict),
    confidence: `${(item.fake_probability * 100).toFixed(1)}%`,
    date: new Date(item.createdAt).toLocaleDateString(),
    description: `${item.flags.length} detected signals`,
  };
}

export function signalPercentages(summary) {
  const count = summary?.counts.reduce((total, item) => total + item.count, 0) || 0;
  return (summary?.signals || []).map(signal => ({
    ...signal, percentage: Math.round(signal.count * 100 / count),
  }));
}

export function activitySeries(activity, timeframe) {
  const now = new Date();
  const days = { '7 DAYS': 7, '30 DAYS': 30, '90 DAYS': 90 }[timeframe];
  if (!days) {
    const years = new Map();
    for (const { _id, checks } of activity) {
      const year = _id.slice(0, 4);
      years.set(year, (years.get(year) || 0) + checks);
    }
    return [...years].map(([label, checks]) => ({ label, checks }));
  }
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1);
  const size = Math.ceil(days / 7);
  const buckets = Array.from({ length: Math.ceil(days / size) }, (_, i) => ({
    label: new Date(start + i * size * 86400000).toISOString().slice(5, 10), checks: 0,
  }));
  for (const { _id, checks } of activity) {
    const day = Math.floor((Date.parse(_id) - start) / 86400000);
    if (day >= 0 && day < days) buckets[Math.floor(day / size)].checks += checks;
  }
  return buckets;
}
