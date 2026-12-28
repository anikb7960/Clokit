interface GoogleSignInButtonProps {
  onClick: () => void;
  label?: string;
  fullWidth?: boolean;
  className?: string;
}

/** Official Google Identity button styling with the 4-color Google "G" mark. */
export function GoogleSignInButton({
  onClick,
  label = 'Continue with Google',
  fullWidth = true,
  className = '',
}: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${fullWidth ? 'w-full' : 'inline-flex px-6'} h-11 rounded-[4px] bg-white border border-[#747775] text-[#1F1F1F] text-[14px] font-medium tracking-[0.01em] inline-flex items-center justify-center gap-3 shadow-[0_1px_2px_rgba(0,0,0,0.08)] hover:bg-[#F8F9FA] hover:border-[#5E6160] hover:shadow-[0_1px_3px_rgba(0,0,0,0.14)] active:bg-[#F1F3F4] active:scale-[0.99] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4285F4]/40 focus-visible:ring-offset-1 ${className}`}
    >
      <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
        />
      </svg>
      <span className="whitespace-nowrap">{label}</span>
    </button>
  );
}
