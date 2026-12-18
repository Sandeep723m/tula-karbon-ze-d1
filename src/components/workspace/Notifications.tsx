import { useEffect, useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, Circle, Clock3, FileCheck2, MessageSquareWarning } from 'lucide-react';
import type { DemoRole } from './profiles';
import { Button, Status } from './Controls';

type Notice = {
  id: string;
  title: string;
  detail: string;
  time: string;
  state: 'Action required' | 'In progress' | 'Completed' | 'Information';
  href: string;
  icon: 'review' | 'query' | 'report' | 'record';
};

const noticeFixtures: Record<DemoRole, Notice[]> = {
  'Tenant Admin': [
    { id: 'review-queue', title: 'Records are ready for internal review', detail: 'New activity submissions are waiting in the review queue.', time: 'Today', state: 'Action required', href: '#review', icon: 'review' },
    { id: 'factor-request', title: 'Emission factor request recorded', detail: 'The requested factor is still awaiting an authorised update.', time: 'Yesterday', state: 'In progress', href: '#factors', icon: 'record' },
    { id: 'period-report', title: 'Reporting period status updated', detail: 'Review the current period readiness before preparing a filing.', time: 'This week', state: 'Information', href: '#close', icon: 'report' },
  ],
  'Data Entry Admin (Hyderabad)': [
    { id: 'returned-record', title: 'A record was returned for correction', detail: 'Open Activity records to review feedback and resubmit the corrected record.', time: 'Today', state: 'Action required', href: '#records', icon: 'record' },
    { id: 'evidence-needed', title: 'Evidence is needed for a collection task', detail: 'Attach the supporting document before submitting the activity.', time: 'Today', state: 'Action required', href: '#add-record', icon: 'review' },
    { id: 'record-approved', title: 'A submitted record was approved', detail: 'The record is now included in the internally reviewed activity.', time: 'This week', state: 'Completed', href: '#records', icon: 'report' },
  ],
  Reviewer: [
    { id: 'review-records', title: 'Submitted records are awaiting review', detail: 'Check the activity values, evidence and calculation basis.', time: 'Today', state: 'Action required', href: '#review', icon: 'review' },
    { id: 'review-feedback', title: 'A verifier finding needs coordination', detail: 'Review the finding and coordinate a response with the record owner.', time: 'Yesterday', state: 'In progress', href: '#queries', icon: 'query' },
    { id: 'period-ready', title: 'Internal review status changed', detail: 'The reporting period is ready for the next review step.', time: 'This week', state: 'Information', href: '#review', icon: 'report' },
  ],
  Verifier: [
    { id: 'package-submitted', title: 'A reporting package is assigned to you', detail: 'Review the submitted inventory, evidence and calculation details.', time: 'Today', state: 'Action required', href: '#review', icon: 'review' },
    { id: 'finding-response', title: 'An organisation responded to a finding', detail: 'Reassess the revised record and its evidence before closing the finding.', time: 'Yesterday', state: 'In progress', href: '#queries', icon: 'query' },
    { id: 'report-upload', title: 'Verification report is ready to complete', detail: 'Upload the authorised signed PDF when the package review is complete.', time: 'This week', state: 'Information', href: '#filings', icon: 'report' },
  ],
};

const storageKey = (role: DemoRole) => `tula-notifications-read:${role}`;

function loadReadIds(role: DemoRole): string[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(storageKey(role)) ?? '[]');
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch { return []; }
}

export function unreadNotificationCount(role: DemoRole) {
  const read = new Set(loadReadIds(role));
  return noticeFixtures[role].filter(notice => !read.has(notice.id)).length;
}

function NoticeIcon({ kind }: { kind: Notice['icon'] }) {
  const Icon = kind === 'query' ? MessageSquareWarning : kind === 'report' ? FileCheck2 : kind === 'record' ? Clock3 : Bell;
  return <span className="notification-icon"><Icon size={18} aria-hidden="true" /></span>;
}

function noticeTone(state: Notice['state']): 'success' | 'warning' | 'error' | 'info' | 'inactive' {
  if (state === 'Action required') return 'warning';
  if (state === 'In progress') return 'info';
  if (state === 'Completed') return 'success';
  return 'inactive';
}

export function NotificationsPage({ role }: { role: DemoRole }) {
  const [readIds, setReadIds] = useState<string[]>(() => loadReadIds(role));
  const [filter, setFilter] = useState<'All' | 'Unread'>('All');
  const notices = noticeFixtures[role];
  const readSet = useMemo(() => new Set(readIds), [readIds]);

  useEffect(() => {
    setReadIds(loadReadIds(role));
    setFilter('All');
  }, [role]);

  function saveReadIds(next: string[]) {
    setReadIds(next);
    try { localStorage.setItem(storageKey(role), JSON.stringify(next)); } catch { /* Read state remains active for this view. */ }
    window.dispatchEvent(new CustomEvent('tula-notifications-updated', { detail: { role } }));
  }

  const visible = filter === 'Unread' ? notices.filter(notice => !readSet.has(notice.id)) : notices;
  const unreadCount = notices.filter(notice => !readSet.has(notice.id)).length;

  return <div className="page-content notifications-page">
    <header className="notifications-heading">
      <div><span className="notifications-kicker"><Bell size={16} aria-hidden="true" /> Notifications</span><h2>Updates for your role</h2></div>
      <Button variant="secondary" onClick={() => saveReadIds(notices.map(notice => notice.id))} disabled={!unreadCount}>
        <CheckCheck size={17} aria-hidden="true" /> Mark all read
      </Button>
    </header>
    <section className="reporting-card notifications-panel" aria-label="Notifications">
      <div className="notifications-toolbar" role="group" aria-label="Filter notifications">
        {(['All', 'Unread'] as const).map(option => <button key={option} type="button" aria-pressed={filter === option} onClick={() => setFilter(option)}>
          {option}{option === 'Unread' && <span>{unreadCount}</span>}
        </button>)}
        <span className="notifications-total">{notices.length} updates</span>
      </div>
      {visible.length ? <ul className="notifications-list">
        {visible.map(notice => {
          const isRead = readSet.has(notice.id);
          return <li key={notice.id} className={`notification-row${isRead ? ' is-read' : ' is-unread'}`}>
            {!isRead && <span className="notification-unread-dot" aria-label="Unread"><Circle size={9} fill="currentColor" aria-hidden="true" /></span>}
            <NoticeIcon kind={notice.icon} />
            <div className="notification-copy"><div className="notification-title-line"><a href={notice.href}>{notice.title}</a><Status tone={noticeTone(notice.state)}>{notice.state}</Status></div>
              <p>{notice.detail}</p><span className="notification-time">{notice.time}</span></div>
            <button className="notification-mark-read" type="button" disabled={isRead} onClick={() => saveReadIds([...readIds, notice.id])} aria-label={isRead ? `${notice.title}, read` : `Mark ${notice.title} as read`}>
              {isRead ? <Check size={17} aria-hidden="true" /> : 'Mark read'}
            </button>
          </li>;
        })}
      </ul> : <div className="notifications-empty"><CheckCheck size={22} aria-hidden="true" /><p>You're all caught up.</p></div>}
    </section>
  </div>;
}
