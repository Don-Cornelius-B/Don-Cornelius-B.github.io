/**
 * Loading screen for the city sample. It is plain HTML in the page, shown by a few lines of inline script, so it
 * appears (with a way out to /resume/) before any JavaScript bundle has loaded. Progress is set by editing one
 * injected <style>, which never touches React's markup. Dev and sample builds only: see next.config.mjs.
 */
const script = `(function(){
var look=new URLSearchParams(location.search).get('look');
if(look!=='illustrated'&&look!=='pixel')return;
var style=document.createElement('style'),p=0,over=false;
document.head.appendChild(style);
function paint(){style.textContent='#sample-loading{display:flex!important}#sample-loading-bar{width:'+p+'%}#sample-loading-pct::after{content:"'+p+'%"}'}
window.__sampleLoading={set:function(v){v=Math.round(v);if(!over&&v>p){p=v;paint()}},done:function(){over=true;style.textContent=''}};
window.__sampleLoading.set(5);
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#sample-loading a')){try{localStorage.setItem('portfolio-mode','recruiter')}catch(_){}}},true);
})();`;

export function SampleLoading() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: script }} />
      <div id="sample-loading" className="fixed inset-0 z-[60] hidden flex-col items-center justify-center gap-4 bg-slate-950 px-6 text-center text-white">
        <p role="status" className="text-lg font-bold">
          Loading the city…
        </p>
        <div className="h-2 w-64 max-w-full overflow-hidden rounded bg-slate-700" aria-hidden="true">
          <div id="sample-loading-bar" className="h-full w-0 rounded bg-teal-300 transition-[width] duration-300 motion-reduce:transition-none" />
        </div>
        <p id="sample-loading-pct" className="text-sm text-slate-300" aria-hidden="true" />
        <a
          href="/resume/"
          className="mt-2 inline-flex min-h-11 items-center rounded border-2 border-teal-300 px-4 py-2 text-sm font-semibold text-teal-200 hover:bg-teal-300 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Recruiter view
        </a>
      </div>
    </>
  );
}
