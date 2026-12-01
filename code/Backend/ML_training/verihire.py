"""VeriHire inference pipeline.

Loads the artifacts saved by the training notebook and scores postings with:
  calibrated LightGBM + DistilBERT -> 50/50 ensemble -> Platt calibration -> bands,
then combines the band with the rule layer in red_flags.py.

Needs, in the folder passed to VeriHire.load():
  lgb_pipeline.joblib, ensemble_calibration.joblib, distilbert_model/
and red_flags.py next to this file.
"""
import re
from pathlib import Path
# Import LightGBM before torch (they clash on macOS if torch loads first)
import lightgbm  # noqa: F401

import numpy as np
import pandas as pd
import joblib
from scipy.sparse import hstack, csr_matrix

from red_flags import find_flags, final_verdict

# ---------------------------------------------------------------- features
# These must stay identical to the training notebook (same order, same logic).
SCAM_WORDS = ['fee', 'registration', 'wire', 'transfer', 'western union', 'no experience',
              'immediate', 'urgent', 'earn', 'per week', 'per day', 'work from home',
              'whatsapp', 'telegram', 'investment', 'deposit', 'bank account', 'ssn']


def style_features(t):
    words = t.split()
    n = max(len(words), 1)
    low = t.lower()
    return [
        len(words), len(t),
        len(set(w.lower() for w in words)) / n,        # unique-word ratio
        sum(c.isupper() for c in t) / max(len(t), 1),  # capital-letter ratio
        t.count('!'),
        sum(low.count(k) for k in SCAM_WORDS),         # scam keyword count
        low.count('#email_'), low.count('#url_'), low.count('#phone_'),
    ]


def proxy_features(t):
    low = t.lower()
    return [
        int(bool(re.search(r'[$€£₹]|\b(salary|stipend|ctc|lpa|per hour|per month|per week|hourly)\b|\b\d+\s?k\b', low))),
        int(bool(re.search(r'requirement|qualification|must have|proficien|years of experience|skills', low))),
        int(bool(re.search(r'benefit|insurance|vacation|bonus|perk|401k|paid leave', low))),
        int(bool(re.search(r'about us|our company|who we are|we are a|our mission', low))),
        int(bool(re.search(r'responsibilit|duties|you will', low))),
        int(bool(re.search(r'apply|send your|submit', low))),
    ]


def clean_text(t):
    t = re.sub(r'<[^>]+>', ' ', str(t))
    return re.sub(r'\s+', ' ', t).strip()


# EMSCAD replaced URLs, emails and phone numbers with placeholder tokens, so external
# text must be converted the same way before the models see it.
_URL_RX = re.compile(r'(?:https?://|www\.)\S+', re.I)
_EMAIL_RX = re.compile(r'[\w.+-]+@[\w-]+\.[\w.-]+')
_PHONE_RX = re.compile(r'(?<![\w.])(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){9,11}\d(?![\w])')


def normalize_external(t):
    t = _EMAIL_RX.sub(' #EMAIL_x# ', t)
    t = _URL_RX.sub(' #URL_x# ', t)
    t = _PHONE_RX.sub(' #PHONE_x# ', t)
    return re.sub(r'\s+', ' ', t).strip()


def _logit(p):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return np.log(p / (1 - p)).reshape(-1, 1)


# ---------------------------------------------------------------- pipeline
class VeriHire:
    def __init__(self, tfidf, lgb_cal, platt, thr_likely, thr_susp, weights=(0.5, 0.5),
                 bert_tok=None, bert_model=None, device='cpu'):
        self.tfidf, self.lgb_cal, self.platt = tfidf, lgb_cal, platt
        self.thr_likely, self.thr_susp, self.weights = float(thr_likely), float(thr_susp), weights
        self.bert_tok, self.bert_model, self.device = bert_tok, bert_model, device

    @classmethod
    def load(cls, base='.', bert_dir='distilbert_model'):
        base = Path(base)
        lg = joblib.load(base / 'lgb_pipeline.joblib')          # LightGBM first ...
        ec = joblib.load(base / 'ensemble_calibration.joblib')
        import torch                                              # ... then torch / transformers
        from transformers import AutoTokenizer, AutoModelForSequenceClassification
        device = 'cuda' if torch.cuda.is_available() else ('mps' if torch.backends.mps.is_available() else 'cpu')
        tok = AutoTokenizer.from_pretrained(str(base / bert_dir))
        bert = AutoModelForSequenceClassification.from_pretrained(str(base / bert_dir)).to(device).eval()
        return cls(lg['tfidf'], lg['lgb_cal'], ec['platt'], ec['thr_likely_fake'], ec['thr_suspicious'],
                   tuple(ec.get('weights', (0.5, 0.5))), tok, bert, device)

    # -- model scores
    def _lgb(self, texts):
        X = hstack([self.tfidf.transform(texts),
                    csr_matrix(np.array([style_features(t) for t in texts])),
                    csr_matrix(np.array([proxy_features(t) for t in texts]))]).tocsr()
        return self.lgb_cal.predict_proba(X)[:, 1]

    def _bert(self, texts, batch=32):
        import torch
        out = []
        with torch.no_grad():
            for i in range(0, len(texts), batch):
                enc = self.bert_tok(texts[i:i + batch], truncation=True, max_length=256,
                                    padding=True, return_tensors='pt').to(self.device)
                logits = self.bert_model(**enc).logits.float().cpu().numpy()
                e = np.exp(logits - logits.max(axis=1, keepdims=True))
                out.append((e / e.sum(axis=1, keepdims=True))[:, 1])
        return np.concatenate(out) if out else np.array([])

    def score(self, texts):
        """Model-only scores and band for a list of posting texts."""
        texts = [normalize_external(clean_text(t)) for t in texts]
        lgb_p, bert_p = self._lgb(texts), self._bert(texts)
        ens = self.weights[1] * lgb_p + self.weights[0] * bert_p      # weights = (bert, lgb)
        final = self.platt.predict_proba(_logit(ens))[:, 1]
        band = np.where(final >= self.thr_likely, 'LIKELY FAKE',
                        np.where(final >= self.thr_susp, 'SUSPICIOUS', 'looks OK'))
        return pd.DataFrame({'lgb': lgb_p.round(3), 'bert': bert_p.round(3),
                             'final': final.round(3), 'band': band})

    def full_verdict(self, texts, min_words=80):
        """Model score + rule layer -> final verdict. Text shorter than min_words is judged by the rules
        only (the model is unreliable on short text) and gets 'NOT ENOUGH TEXT' if no rule fires."""
        texts = list(texts)
        res = self.score(texts)
        clean = [clean_text(t) for t in texts]
        flags = [find_flags(t) for t in clean]
        res['words'] = [len(t.split()) for t in clean]
        res['rules'] = [[f[0] for f in fl] for fl in flags]
        verdict = []
        for band, fl, w in zip(res['band'], flags, res['words']):
            if w >= min_words:
                verdict.append(final_verdict(band, fl))
            else:
                v = final_verdict('looks OK', fl)
                if v == 'looks OK':
                    v = 'SUSPICIOUS' if band == 'LIKELY FAKE' else 'NOT ENOUGH TEXT'   # short text: low-confidence model warning
                verdict.append(v)
        res['verdict'] = verdict
        return res

    def analyze(self, text, min_words=80):
        """One posting -> dict ready to return from an API endpoint."""
        r = self.full_verdict([text], min_words).iloc[0]
        fl = find_flags(clean_text(text))
        return {'verdict': r['verdict'], 'fake_probability': float(r['final']), 'model_band': r['band'],
                'words': int(r['words']),
                'flags': [{'rule': f[0], 'severity': f[1], 'label': f[2], 'match': f[3]} for f in fl]}
