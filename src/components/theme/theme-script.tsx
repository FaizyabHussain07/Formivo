/**
 * Runs before first paint so a stored preference is applied without a flash.
 * Dark is the default for everyone else.
 *
 * This stays a server component: rendering the script here keeps it in the served
 * HTML instead of the client React tree.
 */
export function ThemeScript() {
  return (
    <script
      id="formivo-theme"
      dangerouslySetInnerHTML={{
        __html: `(function(){try{var t=localStorage.getItem("formivo-theme");document.documentElement.dataset.theme=t==="light"?"light":"dark"}catch(e){}})();`,
      }}
    />
  );
}
