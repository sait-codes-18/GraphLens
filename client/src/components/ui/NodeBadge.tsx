import type { RiskLevel } from '../../../../shared/types.ts';

export const TYPE_META: Record<
  string,
  { color: string; border: string; badge: string; short: string }
> = {
  Application: {
    color: '#D4A048',
    border: 'border-[#D4A048]/35',
    badge: 'text-[#E5C17B] bg-[#D4A048]/10 border-[#D4A048]/30',
    short: 'APP',
  },
  Program: {
    color: '#8B7AE8',
    border: 'border-[#8B7AE8]/35',
    badge: 'text-[#B5A9F4] bg-[#8B7AE8]/10 border-[#8B7AE8]/30',
    short: 'PRG',
  },
  Table: {
    color: '#4B89DC',
    border: 'border-[#4B89DC]/35',
    badge: 'text-[#89B5EF] bg-[#4B89DC]/10 border-[#4B89DC]/30',
    short: 'TBL',
  },
  Field: {
    color: '#38A89D',
    border: 'border-[#38A89D]/35',
    badge: 'text-[#73CDC4] bg-[#38A89D]/10 border-[#38A89D]/30',
    short: 'FLD',
  },
  BusinessRule: {
    color: '#D46A6A',
    border: 'border-[#D46A6A]/35',
    badge: 'text-[#E89B9B] bg-[#D46A6A]/10 border-[#D46A6A]/30',
    short: 'RULE',
  },
  ExternalService: {
    color: '#64748B',
    border: 'border-[#64748B]/35',
    badge: 'text-slate-300 bg-slate-500/10 border-slate-500/30',
    short: 'EXT',
  },
};

export function getTypeMeta(type: string) {
  return (
    TYPE_META[type] ?? {
      color: '#8A8F9E',
      border: 'border-white/[0.12]',
      badge: 'text-zinc-300 bg-white/[0.04] border-white/[0.12]',
      short: type.slice(0, 4).toUpperCase(),
    }
  );
}

export function TypeBadge({ type }: { type: string }) {
  const meta = getTypeMeta(type);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium tracking-wide ${meta.badge}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: meta.color }}
      />
      {type}
    </span>
  );
}

export function RiskBadge({
  level,
  score,
}: {
  level: RiskLevel;
  score?: number;
}) {
  const styles: Record<RiskLevel, string> = {
    High: 'border-[#E05252]/35 bg-[#E05252]/12 text-[#F28B82]',
    Medium: 'border-[#D4A048]/35 bg-[#D4A048]/12 text-[#E5C17B]',
    Low: 'border-[#38A89D]/35 bg-[#38A89D]/12 text-[#73CDC4]',
  };
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium ${styles[level]}`}
    >
      <span>{level} Risk</span>
      {score !== undefined && (
        <span className="font-mono text-[10px] opacity-85">({score})</span>
      )}
    </span>
  );
}
