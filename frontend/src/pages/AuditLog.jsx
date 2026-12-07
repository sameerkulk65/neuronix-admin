import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PageHeader, Pager, fmtDateTime } from '../components/ui.jsx';

export default function AuditLog() {
  const [page, setPage] = useState(1);
  const [res, setRes] = useState({ items: [], pages: 1 });
  useEffect(() => { api.get(`/audit?page=${page}`).then(setRes).catch(() => {}); }, [page]);
  return (
    <>
      <PageHeader title="Audit log" subtitle="Record of important changes" />
      <div className="card overflow-x-auto">
        <table className="w-full"><thead className="border-b border-navy-100 bg-navy-50"><tr><th className="th">When</th><th className="th">User</th><th className="th">Action</th><th className="th">Details</th><th className="th">IP</th></tr></thead>
          <tbody className="divide-y divide-navy-50">
            {res.items.length === 0 && <tr><td className="td text-navy-700/70" colSpan={5}>No activity yet.</td></tr>}
            {res.items.map((a) => <tr key={a._id}><td className="td whitespace-nowrap">{fmtDateTime(a.createdAt)}</td><td className="td">{a.userEmail}</td><td className="td"><code className="rounded bg-navy-50 px-1.5 py-0.5 text-xs">{a.action}</code></td><td className="td">{a.summary}</td><td className="td text-xs text-navy-700/70">{a.ip}</td></tr>)}
          </tbody></table>
        <Pager page={page} pages={res.pages} onPage={setPage} />
      </div>
    </>
  );
}
