import { GA_MEASUREMENT_ID, isGaMeasurementId } from "@/lib/analytics/config";

/**
 * The Google tag loads from the document head, where Google's installer and Tag
 * Assistant expect it. Analytics storage is granted immediately; ad storage and
 * personalization stay denied because the site runs no advertising.
 */
export function GaScript() {
  if (!isGaMeasurementId(GA_MEASUREMENT_ID)) return null;

  const debugMode = process.env.NEXT_PUBLIC_ENVIRONMENT === "production" ? "" : ",debug_mode:true";

  return (
    <>
      <script
        id="formivo-ga-bootstrap"
        dangerouslySetInnerHTML={{
          __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=window.gtag||gtag;gtag("consent","default",{ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied",analytics_storage:"granted"});gtag("js",new Date());gtag("config","${GA_MEASUREMENT_ID}",{send_page_view:false${debugMode}});window.__formivoGaConfigured=true;`,
        }}
      />
      <script
        id="formivo-ga"
        async
        src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
      />
    </>
  );
}
