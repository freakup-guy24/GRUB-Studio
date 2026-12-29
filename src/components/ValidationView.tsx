import { AlertTriangle, CheckCircle2, Monitor, XCircle } from 'lucide-react';
import type { BuildSessionSummary, ValidationCheck } from '../types/theme.ts';

interface ValidationViewProps {
  session: BuildSessionSummary;
}

export function ValidationView({ session }: ValidationViewProps) {
  const verified = session.validation.filter((c) => c.category === 'verified');
  const envOrWarn = session.validation.filter(
    (c) => c.category === 'environment' || c.category === 'warning'
  );
  const manual = session.validation.filter((c) => c.category === 'grub_required');

  const iconFor = (status: ValidationCheck['status']) => {
    switch (status) {
      case 'pass':
        return <CheckCircle2 className="w-4 h-4 text-[#86D0A7] shrink-0 mt-0.5" />;
      case 'warn':
        return <AlertTriangle className="w-4 h-4 text-[#E8C88E] shrink-0 mt-0.5" />;
      case 'fail':
        return <XCircle className="w-4 h-4 text-[#E89B9B] shrink-0 mt-0.5" />;
      case 'manual':
        return <Monitor className="w-4 h-4 text-[#A49EB2] shrink-0 mt-0.5" />;
    }
  };

  const labelFor = (status: ValidationCheck['status']) => {
    switch (status) {
      case 'pass':
        return 'Passed';
      case 'warn':
        return 'Notice';
      case 'fail':
        return 'Failed';
      case 'manual':
        return 'GRUB Required';
    }
  };

  const renderGroup = (title: string, description: string, items: ValidationCheck[]) => (
    <section className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
      <div className="px-6 py-4 border-b border-white/[0.07]">
        <h2 className="text-sm font-semibold text-[#F1EFF5]">{title}</h2>
        <p className="text-xs text-[#767085] mt-0.5">{description}</p>
      </div>
      <div className="divide-y divide-white/[0.06]">
        {items.map((item) => (
          <div key={item.id} className="px-6 py-3.5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3 min-w-0">
              {iconFor(item.status)}
              <div className="min-w-0">
                <p className="text-sm text-[#F1EFF5] font-medium">{item.label}</p>
                <p className="text-xs text-[#A49EB2] mt-0.5 leading-relaxed">{item.detail}</p>
              </div>
            </div>
            <span className="text-xs font-mono text-[#767085] shrink-0 whitespace-nowrap">
              {labelFor(item.status)}
            </span>
          </div>
        ))}
      </div>
    </section>
  );

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-[#F1EFF5]">
          Validation &amp; Installer Dry-Run
        </h1>
        <p className="text-sm text-[#A49EB2]">
          Verified checks executed on the generated repository separated from tests that require a
          live GRUB2 boot environment.
        </p>
      </div>

      {renderGroup(
        'Verified During Build',
        'Executed automatically against your real extracted assets and generated scripts.',
        verified
      )}

      {envOrWarn.length > 0 &&
        renderGroup(
          'Environment Notes & Warnings',
          'Items depending on tools not installed in this build container or missing optional source files.',
          envOrWarn
        )}

      {renderGroup(
        'Requires Live GRUB2 Boot Environment',
        'These checks cannot be executed inside a cloud build container and should be verified on target hardware or QEMU.',
        manual
      )}

      {session.dryRunOutput && (
        <section className="border border-white/[0.08] bg-[#131119] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-white/[0.07]">
            <h2 className="text-sm font-semibold text-[#F1EFF5]">
              Actual ./install.sh --dry-run Output
            </h2>
          </div>
          <pre className="p-5 text-xs font-mono text-[#DCD7E6] leading-relaxed overflow-x-auto whitespace-pre-wrap">
            {session.dryRunOutput}
          </pre>
        </section>
      )}
    </div>
  );
}
