// Build-time configuration uses only non-secret repository variables.
const fs=require('node:fs');
const proxy=process.env.PUBLIC_VISION_PROXY||'',siteKey=process.env.TURNSTILE_SITE_KEY||'';
if(Boolean(proxy)!==Boolean(siteKey))throw Error('Set both PUBLIC_VISION_PROXY and TURNSTILE_SITE_KEY, or neither.');
if(proxy){
 const u=new URL(proxy);
 if(u.protocol!=='https:'||u.username||u.password||u.search||u.hash||u.pathname!=='/api/vision'||!u.hostname.endsWith('.workers.dev'))throw Error('PUBLIC_VISION_PROXY must be the HTTPS Worker /api/vision URL.');
 if(!/^[A-Za-z0-9_-]{10,100}$/.test(siteKey))throw Error('Invalid public Turnstile site key.');
}
fs.writeFileSync('dist/public-config.js','window.TICKET_PUBLIC_CONFIG = Object.freeze('+JSON.stringify({visionProxy:proxy,turnstileSiteKey:siteKey})+');\n');
console.log(proxy?'Public AI configured (public URL and site key only).':'Offline OCR and personal API key mode; shared AI not configured.');
