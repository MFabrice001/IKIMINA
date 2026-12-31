import React, { useState, useMemo, useRef } from 'react';
import {
  Upload,
  FileSpreadsheet,
  Download,
  Printer,
  Sheet,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Search,
  RefreshCw,
} from 'lucide-react';
import {
  formatRwf,
  formatDate,
  formatPaymentMethod,
  downloadCsv,
  downloadExcel,
  getStatusBadgeClass,
} from '../utils/cooperative';

// Parse CSV/TSV line respecting quoted fields
function parseDelimitedLine(line, delimiter) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseNumericAmount(raw) {
  if (raw == null) return 0;
  const cleaned = String(raw).replace(/[^0-9.,-]/g, '');
  if (!cleaned) return 0;
  // Handle European/comma thousands cleanly
  const normalized =
    cleaned.includes(',') && cleaned.includes('.')
      ? cleaned.replace(/,/g, '')
      : cleaned.includes(',') && cleaned.split(',')[1]?.length === 3
      ? cleaned.replace(/,/g, '')
      : cleaned.replace(',', '.');
  const num = parseFloat(normalized);
  return Number.isNaN(num) ? 0 : Math.abs(num);
}

function parseStatementText(text, sourceLabel) {
  const rawLines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (rawLines.length < 2) {
    throw new Error('The uploaded statement must contain a header row and at least one transaction row.');
  }

  // Auto-detect delimiter
  const sample = rawLines[0];
  const commaCount = (sample.match(/,/g) || []).length;
  const semiCount = (sample.match(/;/g) || []).length;
  const tabCount = (sample.match(/\t/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount > semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const headerCandidates = rawLines.slice(0, Math.min(20, rawLines.length)).map((line) => parseDelimitedLine(line, delimiter).map((h) => h.toLowerCase()));
  const headerRowIndex = headerCandidates.findIndex((candidate) =>
    candidate.some((h) => /amount|value|credit|debit|paid|deposit|withdraw|inflow|outflow/.test(h))
  );
  if (headerRowIndex < 0) throw new Error('Could not identify a transaction header. Include columns for date, reference, amount, credit, or debit.');
  const headers = headerCandidates[headerRowIndex];

  const findCol = (keywords) => headers.findIndex((h) => keywords.some((k) => h.includes(k)));
  const refIdx = findCol(['ref', 'txid', 'transaction id', 'receipt', 'id', 'code']);
  const dateIdx = findCol(['date', 'time', 'timestamp']);
  const amtIdx = findCol(['amount', 'value', 'total', 'rwf', 'credit', 'debit']);
  const creditIdx = findCol(['credit', 'deposit', 'inflow', 'paid in']);
  const debitIdx = findCol(['debit', 'withdraw', 'outflow', 'paid out']);
  const descIdx = findCol(['desc', 'narration', 'detail', 'note', 'particular', 'name', 'sender', 'party', 'counterparty']);
  const channelIdx = findCol(['channel', 'provider', 'method', 'source', 'type']);

  const rows = [];
  for (let i = headerRowIndex + 1; i < rawLines.length; i += 1) {
    const cols = parseDelimitedLine(rawLines[i], delimiter);
    if (cols.every((c) => !c)) continue;

    let amount = 0;
    let direction = 'CREDIT';
    if (creditIdx >= 0 || debitIdx >= 0) {
      const creditVal = creditIdx >= 0 ? parseNumericAmount(cols[creditIdx]) : 0;
      const debitVal = debitIdx >= 0 ? parseNumericAmount(cols[debitIdx]) : 0;
      if (creditVal > 0) {
        amount = creditVal;
        direction = 'CREDIT';
      } else if (debitVal > 0) {
        amount = debitVal;
        direction = 'DEBIT';
      }
    }
    if (amount === 0 && amtIdx >= 0) {
      const rawAmt = String(cols[amtIdx] || '');
      amount = parseNumericAmount(rawAmt);
      if (rawAmt.trim().startsWith('-')) direction = 'DEBIT';
    }
    if (amount === 0) continue;

    const reference = refIdx >= 0 ? (cols[refIdx] || `ROW-${i}`) : `ROW-${i}`;
    rows.push({
      rowIndex: i,
      date: dateIdx >= 0 ? cols[dateIdx] : '',
      reference: reference.trim(),
      description: descIdx >= 0 ? cols[descIdx] : '',
      channel: channelIdx >= 0 ? cols[channelIdx] : sourceLabel,
      amount,
      direction,
    });
  }

  if (rows.length === 0) {
    throw new Error('No valid transaction rows with amounts were detected. Check that your CSV includes Date, Reference, and Amount columns.');
  }
  return rows;
}

const normalizeRef = (ref) => String(ref || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export default function ReconciliationView({ systemTransactions = [], onNotify }) {
  const [sourceType, setSourceType] = useState('MTN_MOMO');
  const [fileName, setFileName] = useState('');
  const [statementRows, setStatementRows] = useState([]);
  const [parseError, setParseError] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef(null);

  const handleFile = async (file) => {
    if (!file) return;
    setParseError('');
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['csv', 'tsv', 'txt'].includes(ext)) {
      setParseError(
        `".${ext}" files need to be exported as CSV from your Bank or MoMo portal before automated comparison. You can download a sample template below.`
      );
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseStatementText(text, sourceType);
      setFileName(file.name);
      setStatementRows(parsed);
      if (onNotify) {
        onNotify(`Loaded ${parsed.length} statement rows from ${file.name}.`, 'success');
      }
    } catch (err) {
      setParseError(err.message || 'Could not parse statement file.');
      setStatementRows([]);
    }
  };

  const handleDownloadSample = (preset) => {
    const headers = ['Date', 'Reference', 'Description', 'Amount', 'Direction', 'Channel'];
    const rows = systemTransactions.slice(0, 4).map((t) => [
      t.date ? t.date.slice(0, 10) : new Date().toISOString().slice(0, 10),
      t.reference,
      `${t.memberName} - ${t.description}`,
      t.amount,
      t.direction,
      preset === 'BANK' ? 'BANK_TRANSFER' : 'MTN_MOMO',
    ]);

    // Add one intentional amount mismatch & one external-only entry so users can verify detection immediately
    if (systemTransactions[0]) {
      rows[0][3] = Number(systemTransactions[0].amount) + 2500;
    }
    rows.push([
      new Date().toISOString().slice(0, 10),
      preset === 'BANK' ? 'BK-EXT-99412' : 'MOMO-EXT-44109',
      'Unrecorded deposit (missing from system)',
      35000,
      'CREDIT',
      preset === 'BANK' ? 'BANK_TRANSFER' : 'MTN_MOMO',
    ]);

    downloadCsv(
      preset === 'BANK' ? 'sample_bank_statement.csv' : 'sample_momo_statement.csv',
      headers,
      rows
    );
  };

  // Run reconciliation comparison
  const comparison = useMemo(() => {
    if (statementRows.length === 0) return [];

    const matchedSystemIds = new Set();
    const results = [];

    statementRows.forEach((stRow) => {
      const stRef = normalizeRef(stRow.reference);
      let sysMatch = systemTransactions.find(
        (tx) => !matchedSystemIds.has(tx.id) && stRef && normalizeRef(tx.reference) === stRef
      );

      // Fallback: fuzzy reference containment
      if (!sysMatch && stRef.length >= 5) {
        sysMatch = systemTransactions.find((tx) => {
          if (matchedSystemIds.has(tx.id)) return false;
          const txRef = normalizeRef(tx.reference);
          return txRef.length >= 5 && (txRef.includes(stRef) || stRef.includes(txRef));
        });
      }

      // Fallback: exact amount + same day window
      if (!sysMatch) {
        sysMatch = systemTransactions.find((tx) => {
          if (matchedSystemIds.has(tx.id)) return false;
          if (Math.abs(tx.amount - stRow.amount) > 0.01) return false;
          if (!stRow.date || !tx.date) return false;
          const d1 = new Date(stRow.date);
          const d2 = new Date(tx.date);
          if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) return false;
          return Math.abs(d1.getTime() - d2.getTime()) <= 2 * 86400000;
        });
      }

      if (sysMatch) {
        matchedSystemIds.add(sysMatch.id);
        const diff = stRow.amount - sysMatch.amount;
        const isExact = Math.abs(diff) < 1;
        results.push({
          key: `ST-${stRow.rowIndex}`,
          status: isExact ? 'MATCHED' : 'MISMATCH',
          statement: stRow,
          system: sysMatch,
          variance: diff,
        });
      } else {
        results.push({
          key: `ST-${stRow.rowIndex}`,
          status: 'ONLY_STATEMENT',
          statement: stRow,
          system: null,
          variance: stRow.amount,
        });
      }
    });

    systemTransactions.forEach((tx) => {
      if (!matchedSystemIds.has(tx.id)) {
        results.push({
          key: `SYS-${tx.id}`,
          status: 'ONLY_SYSTEM',
          statement: null,
          system: tx,
          variance: -tx.amount,
        });
      }
    });

    return results;
  }, [statementRows, systemTransactions]);

  const stats = useMemo(() => {
    const matched = comparison.filter((r) => r.status === 'MATCHED');
    const mismatch = comparison.filter((r) => r.status === 'MISMATCH');
    const onlyStatement = comparison.filter((r) => r.status === 'ONLY_STATEMENT');
    const onlySystem = comparison.filter((r) => r.status === 'ONLY_SYSTEM');
    const netVariance = comparison.reduce((acc, r) => acc + r.variance, 0);
    return {
      totalStatement: statementRows.length,
      matched: matched.length,
      mismatch: mismatch.length,
      onlyStatement: onlyStatement.length,
      onlySystem: onlySystem.length,
      netVariance,
    };
  }, [comparison, statementRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return comparison.filter((row) => {
      if (statusFilter !== 'ALL' && row.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        row.statement?.reference,
        row.statement?.description,
        row.system?.reference,
        row.system?.memberName,
        row.system?.description,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [comparison, statusFilter, search]);

  const handleExportReport = () => {
    if (comparison.length === 0) return;
    const headers = [
        'Status',
        'Statement Ref',
        'Statement Date',
        'Statement Amount (RWF)',
        'System Ref',
        'System Member',
        'System Date',
        'System Amount (RWF)',
        'Variance (RWF)',
      ];
    const rows = comparison.map((r) => [
        r.status,
        r.statement?.reference || '',
        r.statement?.date || '',
        r.statement?.amount ?? '',
        r.system?.reference || '',
        r.system?.memberName || '',
        r.system?.date ? r.system.date.slice(0, 10) : '',
        r.system?.amount ?? '',
        r.variance,
      ]);
    downloadCsv(`reconciliation_report_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (onNotify) onNotify('Reconciliation report exported as CSV.', 'success');
  };

  const statusLabels = {
    MATCHED: 'Matched',
    MISMATCH: 'Amount Mismatch',
    ONLY_STATEMENT: 'Missing in System',
    ONLY_SYSTEM: 'Missing in Statement',
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Statement Reconciliation</h1>
          <p className="page-subtitle">
            Upload a Bank, MTN MoMo, or Airtel Money statement to compare against system ledger transactions.
          </p>
        </div>

        <div className="page-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleDownloadSample('MOMO')}
          >
            <Download size={15} />
            <span>Sample MoMo CSV</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => handleDownloadSample('BANK')}
          >
            <Download size={15} />
            <span>Sample Bank CSV</span>
          </button>
          {comparison.length > 0 && (
            <>
            <button type="button" className="btn btn-primary" onClick={handleExportReport}>
              <Download size={15} />
              <span>Export CSV</span>
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => {
              const headers = ['Status', 'Statement Ref', 'Statement Date', 'Statement Amount (RWF)', 'System Ref', 'System Member', 'System Date', 'System Amount (RWF)', 'Variance (RWF)'];
              downloadExcel(`reconciliation_report_${new Date().toISOString().slice(0, 10)}.xls`, headers, comparison.map((r) => [r.status, r.statement?.reference || '', r.statement?.date || '', r.statement?.amount ?? '', r.system?.reference || '', r.system?.memberName || '', r.system?.date ? r.system.date.slice(0, 10) : '', r.system?.amount ?? '', r.variance]));
            }}><Sheet size={15} /><span>Export Excel</span></button>
            <button type="button" className="btn btn-secondary" onClick={() => window.print()}><Printer size={15} /><span>Print</span></button>
            </>
          )}
        </div>
      </div>

      {/* Upload Statement Card */}
      <div className="card" style={{ marginBottom: '18px' }}>
        <div className="form-grid" style={{ alignItems: 'center' }}>
          <div className="stack-sm">
            <div className="form-group">
              <label className="form-label">Statement Provider</label>
              <select
                className="form-select"
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
              >
                <option value="MTN_MOMO">MTN Mobile Money Statement (CSV)</option>
                <option value="AIRTEL_MOMO">Airtel Money Statement (CSV)</option>
                <option value="BANK_TRANSFER">Bank Statement — BK / I&amp;M / Equity (CSV)</option>
              </select>
            </div>
            <p className="form-hint">
              System automatically detects Reference/TxID, Date, Description, Amount, Credit, and Debit columns.
              Currently comparing against <strong>{systemTransactions.length}</strong> system ledger transactions.
            </p>
          </div>

          <div>
            <div
              className={`dropzone ${dragging ? 'dragging' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                handleFile(e.dataTransfer.files?.[0]);
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.tsv,.txt"
                hidden
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <Upload size={22} className="text-muted" style={{ margin: '0 auto 6px' }} />
              <div style={{ fontWeight: 600, fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                {fileName ? `Loaded: ${fileName}` : 'Drop Bank or MoMo CSV statement here'}
              </div>
              <div className="form-hint" style={{ marginTop: '3px' }}>
                Click to browse (.csv, .tsv, .txt)
              </div>
            </div>
          </div>
        </div>

        {parseError && (
          <div className="callout callout-danger" style={{ marginTop: '14px' }}>
            <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '1px' }} />
            <span>{parseError}</span>
          </div>
        )}
      </div>

      {/* Summary KPIs when statement loaded */}
      {comparison.length > 0 && (
        <>
          <div className="kpi-grid">
            <div className="kpi-card">
              <div className="kpi-label">
                <span>Matched Transactions</span>
                <CheckCircle2 size={15} className="text-success" />
              </div>
              <div className="kpi-value">{stats.matched}</div>
              <div className="kpi-meta">
                of {stats.totalStatement} statement rows verified
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Amount Mismatches</span>
                <AlertTriangle size={15} className="text-warning" />
              </div>
              <div className="kpi-value">{stats.mismatch}</div>
              <div className="kpi-meta">Reference matched, amount differs</div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Unmatched Entries</span>
                <XCircle size={15} className="text-danger" />
              </div>
              <div className="kpi-value">{stats.onlyStatement + stats.onlySystem}</div>
              <div className="kpi-meta">
                {stats.onlyStatement} in statement • {stats.onlySystem} in system
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-label">
                <span>Net Variance</span>
                <FileSpreadsheet size={15} className="text-muted" />
              </div>
              <div className="kpi-value" style={{ color: stats.netVariance === 0 ? 'var(--success-text)' : 'var(--danger-text)' }}>
                {stats.netVariance > 0 ? '+' : ''}
                {formatRwf(stats.netVariance)}
              </div>
              <div className="kpi-meta">Statement minus system totals</div>
            </div>
          </div>

          <div className="card card-flush">
            <div className="filter-bar" style={{ justifyContent: 'space-between' }}>
              <div className="segmented">
                {[
                  { id: 'ALL', label: `All (${comparison.length})` },
                  { id: 'MATCHED', label: `Matched (${stats.matched})` },
                  { id: 'MISMATCH', label: `Mismatch (${stats.mismatch})` },
                  { id: 'ONLY_STATEMENT', label: `Statement Only (${stats.onlyStatement})` },
                  { id: 'ONLY_SYSTEM', label: `System Only (${stats.onlySystem})` },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented-btn ${statusFilter === opt.id ? 'active' : ''}`}
                    onClick={() => setStatusFilter(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <Search size={14} className="text-muted" style={{ position: 'absolute', left: '9px' }} />
                  <input
                    className="form-input"
                    style={{ paddingLeft: '30px', width: '210px' }}
                    placeholder="Filter by reference or member"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setStatementRows([]);
                    setFileName('');
                    setStatusFilter('ALL');
                  }}
                >
                  <RefreshCw size={14} />
                  <span>Reset</span>
                </button>
              </div>
            </div>

            <div className="table-scroll">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Statement Reference</th>
                    <th>Statement Date</th>
                    <th className="col-num">Statement Amount</th>
                    <th>System Reference</th>
                    <th>Member / Channel</th>
                    <th className="col-num">System Amount</th>
                    <th className="col-num">Variance</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={8}>
                        <div className="empty-state">
                          <div>No comparison rows match the current filter.</div>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filtered.map((row) => (
                      <tr key={row.key}>
                        <td>
                          <span className={getStatusBadgeClass(row.status)}>
                            <span className="badge-dot" />
                            {statusLabels[row.status]}
                          </span>
                        </td>
                        <td className="mono">{row.statement?.reference || '—'}</td>
                        <td>{row.statement?.date ? formatDate(row.statement.date) : '—'}</td>
                        <td className="col-num">
                          {row.statement ? formatRwf(row.statement.amount) : '—'}
                        </td>
                        <td className="mono">{row.system?.reference || '—'}</td>
                        <td>
                          {row.system ? (
                            <div>
                              <div style={{ fontWeight: 500 }}>{row.system.memberName}</div>
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                                {formatPaymentMethod(row.system.channel)} • {formatDate(row.system.date)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-muted">{row.statement?.description || 'Not recorded'}</span>
                          )}
                        </td>
                        <td className="col-num">
                          {row.system ? formatRwf(row.system.amount) : '—'}
                        </td>
                        <td
                          className="col-num"
                          style={{
                            fontWeight: 600,
                            color:
                              Math.abs(row.variance) < 1
                                ? 'var(--success-text)'
                                : 'var(--danger-text)',
                          }}
                        >
                          {row.variance === 0 ? '0 RWF' : `${row.variance > 0 ? '+' : ''}${formatRwf(row.variance)}`}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {comparison.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <FileSpreadsheet size={30} />
            <div className="empty-state-title">No statement uploaded yet</div>
            <div style={{ maxWidth: '460px' }}>
              Upload a CSV export from your Bank, MTN MoMo, or Airtel Money account above—or click
              <strong> Sample MoMo CSV</strong> / <strong>Sample Bank CSV</strong> to download a test file matching your current ledger.
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

