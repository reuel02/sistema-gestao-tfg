interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  subtitle?: string;
}

const sizeClasses: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'h-9 w-9',
  md: 'h-11 w-11',
  lg: 'h-16 w-16',
};

export function BrandLogo({ size = 'md', showWordmark = true, subtitle }: BrandLogoProps) {
  return (
    <div className="flex items-center gap-3 min-w-0">
      <div
        className={`${sizeClasses[size]} shrink-0 rounded-lg bg-brand-logo-bg border border-outline-strong overflow-hidden flex items-center justify-center`}
      >
        <img
          src="/brand/tfg-logo.jpg"
          alt="Logo oficial TFG Imports"
          className="h-full w-full object-contain"
          width={150}
          height={150}
        />
      </div>
      {showWordmark && (
        <div className="min-w-0">
          <p className="text-base font-semibold tracking-tight text-on-surface truncate">
            TFG Imports
          </p>
          {subtitle && (
            <p className="text-xs text-muted truncate">{subtitle}</p>
          )}
        </div>
      )}
    </div>
  );
}
