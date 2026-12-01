import re

MONEY = r'(?:rs\.?|₹|inr|usd|\$|€|£)\s?\d[\d,]*'
# A bare keyword like "UPI", "Crypto" or "Aadhaar" is not evidence on its own (job titles, company names),
# so these two rules only fire when it appears in a REQUEST, e.g. "share your Aadhaar", "pay via UPI".
ASK  = r'\b(?:pay|paid|send|sent|transfer|deposit|share|submit|provide|give|upload|forward|mail|email|whatsapp|via|through|using)\b'
PAYW = r'(?:upi|google\s?pay|gpay|phonepe|paytm|western union|moneygram|wire transfer|gift cards?|bitcoin|crypto(?:currency)?)'
SENS = r'(?:aadhaar|aadhar|pan (?:card|number)|bank (?:details|account)|account number|debit card|credit card|cvv|otp|passport (?:copy|number)|ssn|social security)'
RULES = {
    # name: (severity, label, pattern)
    'payment_request': ('high', 'Asks you to pay a fee or deposit',
        r'(?:registration|security|processing|joining|training|application|verification|refundable|kit|onboarding)\s+(?:fee|fees|deposit|charges?)'
        r'|\b(?:pay|send|transfer|deposit)\b[^.!?]{0,40}' + MONEY +
        r'|' + MONEY + r'[^.!?]{0,30}\b(?:fee|deposit|charges?)\b'),
    'payment_app_or_wire': ('high', 'Asks for payment through UPI, wallets, wire transfer, gift cards or crypto',
        ASK + r'[^.!?]{0,50}?\b' + PAYW + r'\b'
        r'|\b' + PAYW + r'\b[^.!?]{0,30}\b(?:only|first|before joining|to confirm|to book|to reserve)\b'),
    'sensitive_info': ('high', 'Asks for Aadhaar, PAN, bank, card or ID details',
        ASK + r'[^.!?]{0,60}?\b' + SENS + r'\b'
        r'|\b' + SENS + r'\b[^.!?]{0,40}\b(?:required|needed|mandatory|to verify|to confirm|before joining)\b'),
    'messaging_only': ('medium', 'Contact only through WhatsApp or Telegram',
        r'\b(?:whatsapp|telegram|signal)\b'),
    'no_interview': ('medium', 'Promises a job with no interview, test or experience',
        r'\b(?:no|without)\s+(?:interview|test|assessment|experience|skills?)\b(?:\s+(?:needed|required|necessary))?'
        r'|\bguaranteed\s+(?:job|placement|selection|income|salary|earning)s?\b|\bdirect (?:joining|selection)\b'),
    'easy_money': ('medium', 'Promises unusually high or easy earnings',
        r'\bearn\b[^.!?]{0,30}' + MONEY + r'[^.!?]{0,12}(?:/|per|a)\s?(?:day|week|daily|weekly)'
        r'|\beasy money\b|\bearn (?:from home|online) daily\b|\bhigh (?:pay|income|salary)\b[^.!?]{0,20}\bno\b'),
    'free_email': ('medium', 'Contact uses a free email address',
        r'\b[\w.+-]+@(?:gmail|yahoo|outlook|hotmail|rediffmail|proton(?:mail)?|ymail)\.[a-z.]+\b|\bpersonal e-?mail\b'),
    'urgency': ('low', 'Pressure or urgency language',
        r'\b(?:urgent(?:ly)?|limited (?:seats|slots|vacancies)|hurry|apply (?:today|now|immediately)|immediate(?:ly)? (?:joining|start)|last date (?:today|tomorrow)|act fast|today only)\b'),
}
NEG = re.compile(r'(?:\bno\b|\bnever\b|\bnot\b|\bwithout\b|\bdo not\b|\bdon\'t\b|\bwon\'t\b|\bfree of\b)\W+(?:\w+\W+){0,12}$')
_COMPILED = {k: re.compile(p, re.I) for k, (_, _, p) in RULES.items()}

def find_flags(text):
    """Return [(rule, severity, label, matched_phrase)], skipping matches that are negated ('we never ask for a fee')."""
    found = []
    for name, rx in _COMPILED.items():
        sev, label, _ = RULES[name]
        for m in rx.finditer(text):
            before = re.split(r'[.!?;\n]', text[max(0, m.start() - 110):m.start()])[-1]   # negation only counts inside the same sentence
            if name not in ('no_interview',) and NEG.search(before):
                continue
            found.append((name, sev, label, m.group(0).strip()))
            break          # one example per rule is enough for the UI
    return found

def final_verdict(model_band, flags):
    sev = [f[1] for f in flags]
    high, med = sev.count('high'), sev.count('medium')
    if model_band == 'LIKELY FAKE' or high >= 1:
        return 'LIKELY FAKE'
    if (model_band == 'SUSPICIOUS' and len(flags) >= 1) or med >= 2:
        return 'SUSPICIOUS'
    return 'looks OK'
