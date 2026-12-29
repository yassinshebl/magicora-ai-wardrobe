interface MagicoraLogoProps {
  variant?: 'horizontal' | 'stacked' | 'mark';
  tone?: 'default' | 'light';
  className?: string;
}

export function MagicoraLogo({
  variant = 'horizontal',
  tone = 'default',
  className = '',
}: MagicoraLogoProps) {
  if (variant === 'mark') {
    const src =
      tone === 'light'
        ? '/brand/watermark-m-ivory.png'
        : '/brand/watermark-m-burgundy.png';
    return (
      <span className={`inline-flex items-center ${className}`}>
        <img
          src={src}
          alt="MAGiCORA"
          className="h-10 w-auto object-contain select-none"
          draggable={false}
        />
      </span>
    );
  }

  if (variant === 'stacked') {
    return (
      <div className={`flex flex-col items-center ${className}`}>
        <img
          src="/brand/hero-logo.png"
          alt="MAGiCORA — Your Style. Your Magic."
          className="h-44 w-auto object-contain select-none"
          draggable={false}
        />
      </div>
    );
  }

  const headerSrc =
    tone === 'light'
      ? '/brand/header-logo-ivory.png'
      : '/brand/header-logo.png';

  return (
    <div dir="ltr" className={`inline-flex items-center ${className}`}>
      <img
        src={headerSrc}
        alt="MAGiCORA"
        className="h-9 w-auto object-contain select-none"
        draggable={false}
      />
    </div>
  );
}
