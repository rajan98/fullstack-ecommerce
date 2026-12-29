/**
 * The analytics provider's script, only in production with features.analytics and an id set
 * (featureOptions.analytics). The queue stubs keep events fired before the script loads.
 */
import Script from 'next/script';
import { config } from '@/config';
import { isEnabled } from '@/config/features';

export function AnalyticsScript() {
  const { provider, id } = config.featureOptions.analytics;
  if (!isEnabled('analytics') || process.env.NODE_ENV !== 'production' || !id) return null;

  if (provider === 'ga4') {
    return (
      <>
        <Script id="ga4-init">
          {`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',${JSON.stringify(id)});`}
        </Script>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`} />
      </>
    );
  }
  return (
    <>
      <Script id="plausible-queue">
        {`window.plausible=window.plausible||function(){(window.plausible.q=window.plausible.q||[]).push(arguments)}`}
      </Script>
      <Script src="https://plausible.io/js/script.js" data-domain={id} />
    </>
  );
}
