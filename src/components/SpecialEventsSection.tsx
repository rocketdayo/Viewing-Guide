import React from 'react';
import { MapPin, Clock, Users, Sparkles, Calendar } from 'lucide-react';
import { SpecialEvent } from '../types';
import { useI18n } from '../utils/i18n';

interface SpecialEventsSectionProps {
  events: SpecialEvent[];
}

export const SpecialEventsSection: React.FC<SpecialEventsSectionProps> = ({ events }) => {
  const { language } = useI18n();
  const en = language === 'en';
  const list = Array.isArray(events) ? events : [];

  const kinds: string[] = [];
  list.forEach((ev) => {
    if (ev.kind && !kinds.includes(ev.kind)) kinds.push(ev.kind);
  });

  return (
    <section className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6">
      <div className="border-b border-slate-200 pb-4">
        <span className="section-eyebrow">SPECIAL EVENTS</span>
        <h2 className="mt-1 font-serif text-2xl font-bold text-slate-900">
          {en ? 'Special Events' : '特設企画'}
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          {en ? 'Events registered in the data sheet.' : 'データ管理シートに登録された特設企画の一覧です。'}
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
          {en ? 'No special events yet.' : '現在、特設企画の登録はありません。'}
        </div>
      ) : (
        kinds.map((kind) => {
          const group = list.filter((ev) => ev.kind === kind);
          return (
            <div key={kind} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-900 px-3 py-1 text-xs font-bold text-white">
                  <Sparkles className="h-3.5 w-3.5" />
                  {kind}
                </span>
                <span className="text-xs text-slate-500">
                  {en ? `${group.length} events` : `${group.length}件`}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {group.map((ev) => {
                  const timeRange = [ev.startTime, ev.endTime].filter(Boolean).join('〜');
                  return (
                    <div key={ev.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
                      <h3 className="text-sm font-bold text-slate-900">{ev.title}</h3>
                      <div className="space-y-1 text-xs text-slate-600">
                        {(ev.date || timeRange) && (
                          <p className="flex items-center gap-1.5">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{[ev.date, timeRange].filter(Boolean).join(' ')}</span>
                          </p>
                        )}
                        {ev.location && (
                          <p className="flex items-center gap-1.5">
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{ev.location}</span>
                          </p>
                        )}
                        {ev.organizer && (
                          <p className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{en ? `Organizer: ${ev.organizer}` : `主催: ${ev.organizer}`}</span>
                          </p>
                        )}
                        {ev.audience && (
                          <p className="flex items-center gap-1.5">
                            <Users className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                            <span>{en ? `Audience: ${ev.audience}` : `対象: ${ev.audience}`}</span>
                          </p>
                        )}
                      </div>
                      {ev.body && (
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">{ev.body}</p>
                      )}
                      {ev.note && (
                        <p className="rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-500">{ev.note}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })
      )}
    </section>
  );
};
