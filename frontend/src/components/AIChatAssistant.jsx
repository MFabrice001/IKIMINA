import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, X, Lock, Mic, MicOff, Volume2, VolumeX } from 'lucide-react';
import { aiAPI } from '../services/api';
import {
  formatRwf,
  getRoleLabel,
  isStaffRole,
  computeSummaryFromData,
} from '../utils/cooperative';

// Lightweight safe renderer for **bold** and newlines (avoids raw asterisks)
function FormattedText({ text }) {
  const lines = String(text || '').split('\n');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
      {lines.map((line, i) => {
        const parts = line.split(/(\*\*[^*]+\*\*)/g);
        return (
          <div key={i} style={{ minHeight: line.trim() === '' ? '6px' : undefined }}>
            {parts.map((part, j) => {
              if (part.startsWith('**') && part.endsWith('**')) {
                return <strong key={j}>{part.slice(2, -2)}</strong>;
              }
              return <span key={j}>{part}</span>;
            })}
          </div>
        );
      })}
    </div>
  );
}

export default function AIChatAssistant({
  currentUser,
  members = [],
  contributions = [],
  loans = [],
  repayments = [],
  policy,
  openSignal = 0,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [inputQuery, setInputQuery] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [providerLabel, setProviderLabel] = useState('IKIMINA Ledger AI');
  const [isListening, setIsListening] = useState(false);
  const [isVoiceOn, setIsVoiceOn] = useState(false);

  const endRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    if (openSignal > 0) setIsOpen(true);
  }, [openSignal]);

  const activeUser = currentUser || { fullName: 'Member', role: 'ROLE_MEMBER', sharesBalance: 0, socialFundBalance: 0 };
  const staff = isStaffRole(activeUser.role);

  useEffect(() => {
    aiAPI
      .getStatus()
      .then((res) => {
        if (res.data?.provider) setProviderLabel(res.data.provider);
      })
      .catch(() => {
        setProviderLabel('IKIMINA Ledger AI');
      });
  }, []);

  useEffect(() => {
    setMessages([
      {
        id: 'welcome',
        sender: 'assistant',
        text: staff
          ? `Hello ${activeUser.fullName}. I can analyze live cooperative liquidity, pending approvals, member credit requests, policy rules, and statement reconciliation.`
          : `Hello ${activeUser.fullName}. I have scoped access strictly to your personal account (${getRoleLabel(activeUser.role)}). Ask me about your shares, social fund, or loan eligibility.`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  }, [activeUser.email, activeUser.fullName, activeUser.role, staff]);

  useEffect(() => {
    if (isOpen && endRef.current) {
      endRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isTyping]);

  const speak = (text) => {
    if (!isVoiceOn || !window.speechSynthesis) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(String(text).replace(/[*#•]/g, ' '));
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    } catch {
      // ignore TTS errors
    }
  };

  const toggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;
    try {
      const rec = new SpeechRecognition();
      recognitionRef.current = rec;
      rec.lang = 'en-US';
      rec.interimResults = true;
      rec.onstart = () => setIsListening(true);
      rec.onresult = (e) => {
        const transcript = Array.from(e.results)
          .map((r) => r[0].transcript)
          .join('');
        setInputQuery(transcript);
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  // Accurate local fallback grounded in live frontend state
  const generateLocalReply = (rawQuery) => {
    const q = rawQuery.toLowerCase();
    const maxMult = Number(policy?.maxLoanMultiple) || 3;
    const sharePrice = Number(policy?.sharePriceRwf) || 5000;
    const rate = Number(policy?.interestRatePercent) || 5;
    const myBalance = Number(activeUser.sharesBalance) || 0;
    const myShares = Number(activeUser.totalSharesCount) || 0;
    const mySocial = Number(activeUser.socialFundBalance) || 0;
    const maxLoan = myBalance * maxMult;

    if (
      !staff &&
      (q.includes('other member') ||
        q.includes('all members') ||
        q.includes('someone else') ||
        q.includes('everyone') ||
        (q.includes('balance of') && !q.includes('my')))
    ) {
      return `Access restricted: As a Member account, I can only share records for **${activeUser.fullName}**. I cannot reveal balances or details of other members.`;
    }

    const summary = computeSummaryFromData(members, contributions, loans, repayments);

    if (staff && (q.includes('pending') || q.includes('approval') || q.includes('queue'))) {
      return `**Pending Queue Summary**\n• Deposits awaiting verification: **${summary.pendingContributionsCount}**\n• Credit requests awaiting decision: **${summary.pendingLoansCount}**\nOpen **Manage Shares** or **Credit Approvals** to process them.`;
    }

    if (
      staff &&
      (q.includes('liquid') || q.includes('pool') || q.includes('summary') || q.includes('treasury') || q.includes('cooperative') || q.includes('total'))
    ) {
      return `**Cooperative Treasury Snapshot**\n• Total members: **${summary.totalMembersCount}**\n• Shares equity: **${formatRwf(summary.totalSharesEquityRwf)}**\n• Social fund: **${formatRwf(summary.totalSocialFundRwf)}**\n• Active loans: **${formatRwf(summary.totalActiveLoansPrincipalRwf)}** (${summary.activeLoansCount} loans)\n• Net liquid cash pool: **${formatRwf(summary.netLiquidCashPoolRwf)}**`;
    }

    if (q.includes('reconcil') || q.includes('statement') || q.includes('momo') || q.includes('bank')) {
      return `**Bank & MoMo Reconciliation**\n1. Open the **Reconciliation** tab in the sidebar.\n2. Upload your Bank, MTN MoMo, or Airtel Money CSV export.\n3. Review matched rows, amount mismatches, and unmatched entries.\n4. Export the discrepancy report as CSV.`;
    }

    if (q.includes('share') || q.includes('balance') || q.includes('equity') || q.includes('holding')) {
      return `**Your Share Account (${activeUser.fullName})**\n• Total shares held: **${myShares}**\n• Share balance: **${formatRwf(myBalance)}**\n• Unit share price: **${formatRwf(sharePrice)}**\n• KYC status: **${activeUser.kycStatus || 'VERIFIED'}**`;
    }

    if (q.includes('social') || q.includes('welfare') || q.includes('emergency') || q.includes('fund')) {
      return `Your **Social Welfare Fund** balance is **${formatRwf(mySocial)}**. This reserve covers emergency medical support and bereavement benefits per cooperative bylaws.`;
    }

    if (q.includes('loan') || q.includes('credit') || q.includes('borrow') || q.includes('eligib')) {
      const myLoans = loans.filter((l) => l.user?.email === activeUser.email || l.user?.id === activeUser.id);
      const outstanding = myLoans
        .filter((l) => l.status === 'DISBURSED' || l.status === 'APPROVED')
        .reduce((acc, l) => acc + Math.max(0, (Number(l.totalRepayable) || 0) - (Number(l.amountRepaid) || 0)), 0);
      return `**Credit Eligibility (${activeUser.fullName})**\n• Max capacity (${maxMult}x shares): **${formatRwf(maxLoan)}**\n• Flat interest rate: **${rate}%**\n• Current outstanding balance: **${formatRwf(outstanding)}**\n• Active/recent applications: **${myLoans.length}**`;
    }

    if (q.includes('policy') || q.includes('rate') || q.includes('rule') || q.includes('fine')) {
      return `**Cooperative Policy**\n• Default share price: **${formatRwf(sharePrice)}**\n• Max borrowing multiple: **${maxMult}x**\n• Loan interest rate: **${rate}% flat**\n• Max tenure: **${policy?.maxDurationMonths || 12} months**\n• Late fine: **${formatRwf(policy?.defaultLateFineRwf || 2000)}**`;
    }

    if (q.includes('theme') || q.includes('dark') || q.includes('black') || q.includes('white') || q.includes('display')) {
      return `You can switch between **White (light)** and **Black (dark)** display modes using the toggle button in the top header bar or under **Settings**.`;
    }

    return `I am ready to help, **${activeUser.fullName}**. Ask about your share balance (**${formatRwf(myBalance)}**), social fund (**${formatRwf(mySocial)}**), credit eligibility (up to **${formatRwf(maxLoan)}**), or cooperative policy${staff ? ', pending approvals, treasury summary, and statement reconciliation' : ''}.`;
  };

  const handleSend = async (text = inputQuery) => {
    const trimmed = String(text || '').trim();
    if (!trimmed || isTyping) return;

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        sender: 'user',
        text: trimmed,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setInputQuery('');
    setIsTyping(true);

    let replyText = '';
    try {
      const res = await aiAPI.chat(trimmed);
      replyText = res.data?.reply || generateLocalReply(trimmed);
      if (res.data?.provider) setProviderLabel(res.data.provider);
    } catch {
      replyText = generateLocalReply(trimmed);
    }

    setMessages((prev) => [
      ...prev,
      {
        id: `a-${Date.now()}`,
        sender: 'assistant',
        text: replyText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
    setIsTyping(false);
    speak(replyText);
  };

  const suggestions = staff
    ? ['Cooperative summary', 'Pending approvals', 'How to reconcile statements?']
    : ['What is my share balance?', 'Am I eligible for a loan?', 'What is my social fund?'];

  return (
    <>
      <button
        type="button"
        className="ai-fab"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Toggle financial assistant"
      >
        {isOpen ? <X size={16} /> : <MessageSquare size={16} />}
        <span>{isOpen ? 'Close Assistant' : 'Assistant'}</span>
      </button>

      {isOpen && (
        <div className="ai-panel" role="dialog" aria-label="IKIMINA Financial Assistant">
          <div className="ai-panel-header">
            <div>
              <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--text-primary)' }}>
                IKIMINA Assistant
              </div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                {providerLabel}
              </div>
            </div>
            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                type="button"
                className={`icon-btn ${isVoiceOn ? 'active' : ''}`}
                style={{ width: '30px', height: '30px' }}
                onClick={() => {
                  const next = !isVoiceOn;
                  setIsVoiceOn(next);
                  if (!next && window.speechSynthesis) window.speechSynthesis.cancel();
                }}
                title={isVoiceOn ? 'Mute spoken replies' : 'Enable spoken replies'}
              >
                {isVoiceOn ? <Volume2 size={14} /> : <VolumeX size={14} />}
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: '30px', height: '30px' }}
                onClick={() => setIsOpen(false)}
                title="Close"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          <div className="ai-scope-bar">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Lock size={12} />
              Scope: {staff ? 'Cooperative Ledger' : activeUser.fullName}
            </span>
            <span className="badge badge-success">Online</span>
          </div>

          <div className="ai-messages">
            {messages.map((m) => (
              <div key={m.id} className={`ai-bubble ${m.sender}`}>
                <FormattedText text={m.text} />
                <div className="ai-bubble-meta">{m.timestamp}</div>
              </div>
            ))}
            {isTyping && (
              <div className="ai-bubble assistant text-muted">Analyzing ledger...</div>
            )}
            <div ref={endRef} />
          </div>

          <div className="ai-suggestions">
            {suggestions.map((s) => (
              <button key={s} type="button" className="ai-chip" onClick={() => handleSend(s)}>
                {s}
              </button>
            ))}
          </div>

          <form
            className="ai-composer"
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
          >
            <input
              type="text"
              value={inputQuery}
              onChange={(e) => setInputQuery(e.target.value)}
              placeholder={isListening ? 'Listening...' : 'Ask about shares, loans, policy...'}
            />
            <button
              type="button"
              className={`icon-btn ${isListening ? 'active' : ''}`}
              style={{ width: '34px', height: '34px', flexShrink: 0 }}
              onClick={toggleMic}
              title="Voice input"
            >
              {isListening ? <MicOff size={15} /> : <Mic size={15} />}
            </button>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              style={{ height: '34px', width: '34px', padding: 0, flexShrink: 0 }}
              disabled={!inputQuery.trim() || isTyping}
              title="Send message"
            >
              <Send size={14} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
