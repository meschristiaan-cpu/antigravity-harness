interface AlertBannerProps {
    variant: 'success' | 'error';
    message: string;
}

export default function AlertBanner({ variant, message }: AlertBannerProps) {
    const isError = variant === 'error';

    return (
        <div
            role={isError ? 'alert' : 'status'}
            className={
                isError
                    ? 'rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-900'
                    : 'rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900'
            }
        >
            {message}
        </div>
    );
}
