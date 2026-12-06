// Reconstruct permitted rich-text nodes. Never attach parsed, untrusted HTML directly to the live DOM.
const tags=new Set('p div span br b strong i em u s strike del sub sup h1 h2 h3 h4 h5 h6 ul ol li table thead tbody tfoot tr th td colgroup col blockquote pre code hr font a'.split(' '));
const drop=new Set(['script','style','iframe','object','embed','svg','math','form','input','button','textarea','select','link','meta','base','template','noscript']);
const styles=new Set('color background-color font-family font-size font-weight font-style text-decoration text-decoration-line text-align vertical-align white-space line-height width height max-width min-width padding padding-left padding-right margin margin-left margin-right border border-color border-width border-style border-collapse'.split(' '));
const safeStyle=(v:string)=>v.length<=250&&!/[\\<>@]/.test(v)&&!/(?:url|expression|var|attr|image|import|javascript|data)\s*[:(]/i.test(v)&&/^[\w\s#.,%()+\-"'\/]+$/.test(v);
const safeHref=(v:string)=>{try{const u=new URL(v);return u.protocol==='https:'||u.protocol==='http:'?u.href:null}catch{return null}};
export function sanitizeRecapHTML(html:string):string{
 const template=document.createElement('template');template.innerHTML=html;const out=document.createElement('div');
 function copy(node:Node,parent:Node){
  if(node.nodeType===Node.TEXT_NODE){parent.appendChild(document.createTextNode(node.textContent||''));return;}
  if(node.nodeType!==Node.ELEMENT_NODE)return;const el=node as HTMLElement;const name=el.localName.toLowerCase();if(drop.has(name)||el.namespaceURI!=='http://www.w3.org/1999/xhtml')return;
  if(!tags.has(name)){for(const child of Array.from(node.childNodes))copy(child,parent);return;}
  const clean=document.createElement(name);
  for(const prop of styles){const v=el.style?.getPropertyValue(prop)||'';if(v&&safeStyle(v))clean.style.setProperty(prop,v);}
  if(name==='a'){const href=safeHref(el.getAttribute('href')||'');if(href){clean.setAttribute('href',href);clean.setAttribute('target','_blank');clean.setAttribute('rel','noopener noreferrer');}}
  for(const attr of ['align','valign','colspan','rowspan','span','start','size','color','face','width','height']){const v=el.getAttribute(attr);if(v===null)continue;if(['colspan','rowspan','span','start','size'].includes(attr)){if(/^\d{1,2}$/.test(v)&&Number(v)>0)clean.setAttribute(attr,v);}else if(safeStyle(v))clean.setAttribute(attr,v);}
  parent.appendChild(clean);for(const child of Array.from(node.childNodes))copy(child,clean);
 }
 for(const child of Array.from(template.content.childNodes))copy(child,out);return out.innerHTML;
}
export function recapHTML(value:string){return /<\/?[a-z][\s\S]*>/i.test(value)?sanitizeRecapHTML(value):value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/\n/g,'<br>');}
