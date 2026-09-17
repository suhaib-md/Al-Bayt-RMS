import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const base=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const workspace=path.resolve(base,'../..');
const repo=path.join(workspace,'albayt');
const require=createRequire(path.join(repo,'package.json'));
const ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const write=(p,s)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,s);};
const hash=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
const selected=[...walk(path.join(repo,'src')).filter(p=>/\.(tsx|ts|css)$/.test(p)&&!p.includes(path.sep+'api'+path.sep)),path.join(repo,'package.json'),path.join(repo,'postcss.config.mjs')];
const manifest=[],inventory=[],classes={};
for(const file of selected){
 const rel=path.relative(repo,file).replaceAll('\\','/'),content=read(file);
 write(path.join(base,'reference/webapp',rel),content);
 manifest.push({source:'albayt/'+rel,sha256:hash(file),snapshot:'reference/webapp/'+rel});
 if(!file.endsWith('.tsx'))continue;
 const ast=ts.createSourceFile(file,content,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const entry={file:rel,props:[],classes:[],events:[],elements:{},imports:[]};
 const visit=node=>{
   if(ts.isTypeAliasDeclaration(node)&&['Props','Errors'].includes(node.name.text))entry.props.push(node.getText(ast));
   if(ts.isImportDeclaration(node))entry.imports.push(node.moduleSpecifier.text);
   if(ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node)){const tag=node.tagName.getText(ast);entry.elements[tag]=(entry.elements[tag]||0)+1;}
   if(ts.isJsxAttribute(node)){
     const name=node.name.getText(ast),line=ast.getLineAndCharacterOfPosition(node.getStart(ast)).line+1;
     if(name==='className'){
       entry.classes.push({line,expression:node.initializer?.getText(ast)||''});
       const gather=n=>{if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||ts.isTemplateHead(n)||ts.isTemplateMiddle(n)||ts.isTemplateTail(n)){for(const c of n.text.trim().split(/\s+/).filter(Boolean)){(classes[c]??=[]).push({file:rel,line});}}ts.forEachChild(n,gather);};
       if(node.initializer)gather(node.initializer);
     }
     if(/^on[A-Z]|^aria-|^role$|^tabIndex$/.test(name))entry.events.push({line,name,value:node.initializer?.getText(ast)||''});
   }
   ts.forEachChild(node,visit);
 };visit(ast);inventory.push(entry);
}
write(path.join(base,'reference/source-manifest.json'),JSON.stringify({captured:'2026-09-16',scope:'UI source and supporting types/helpers; excludes secrets, backend routes and customer data',files:manifest},null,2));
write(path.join(base,'reference/component-inventory.json'),JSON.stringify(inventory,null,2));
write(path.join(base,'reference/utility-inventory.json'),JSON.stringify(Object.fromEntries(Object.entries(classes).sort()),null,2));
const global=read(path.join(repo,'src/app/globals.css'));
const theme=global.match(/@theme\s*\{([\s\S]*?)\n\}/)[1];
const colors=Object.fromEntries([...theme.matchAll(/--color-([\w-]+):\s*(#[\da-fA-F]+)/g)].map(m=>[m[1],m[2]]));
const tw=read(path.join(repo,'node_modules/tailwindcss/theme.css'));
write(path.join(base,'reference/tailwind-theme.css'),tw);
const defaults=Object.fromEntries([...tw.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m=>[m[1],m[2].replace(/\s+/g,' ')]));
const observed=Object.keys(classes);
const tokens={meta:{version:'1.0',source:'albayt/src/app/globals.css and installed Tailwind theme',status:'Extracted website values; rms object is proposed extension',rootFontPx:16},brand:colors,font:{sans:'"Inter", ui-sans-serif, system-ui, sans-serif',display:'"Playfair Display", ui-serif, Georgia, serif'},contextual:{'gold-hover':'#B8943C','sand-hover':'#DDD0B8','gold-text':'#8A6B1A'},defaults,observedUtilities:observed,rms:{textMuted:'#706758',textAccent:'#80621F',borderControl:'#938675',danger:'#9D4029',success:'#44603B',warning:'#80621F',info:'#385A75',controlHeight:44,headerHeight:64,sidebarWidth:208,orderPanelWidth:360,spaceUnit:4,radius:4,layer:{base:0,sticky:20,sidebar:30,header:40,drawer:50,modal:60,toast:70}}};
write(path.join(base,'tokens/tokens.json'),JSON.stringify(tokens,null,2));
write(path.join(base,'tokens/brand.css'),'/* Extracted from the webapp. Framework-independent variables. */\n:root {\n'+theme+'\n  --color-gold-hover: #B8943C;\n  --color-gold-text: #8A6B1A;\n  --color-sand-hover: #DDD0B8;\n}\n');
write(path.join(base,'tokens/tailwind-theme.css'),'/* Import after Tailwind v4. Exact website brand tokens plus named existing literals. */\n@theme {\n'+theme+'\n  --color-gold-hover: #B8943C;\n  --color-gold-text: #8A6B1A;\n  --color-sand-hover: #DDD0B8;\n}\n');
let fontCss='/* Existing Next.js build font-face declarations, copied for offline design preview. */\n';
for(const file of fs.readdirSync(path.join(repo,'.next/dev/static/chunks')).filter(f=>/internal_font_google_(inter|playfair).*single\.css$/.test(f))){
 const css=read(path.join(repo,'.next/dev/static/chunks',file));
 for(const face of css.matchAll(/@font-face\s*\{[\s\S]*?\}/g)){
   fontCss+=face[0].replaceAll('../media/','./')+'\n';
   for(const match of face[0].matchAll(/\.\.\/media\/([^"')]+)/g)){
     const src=path.join(repo,'.next/dev/static/media',match[1]),out=path.join(base,'assets/fonts',match[1]);
     fs.mkdirSync(path.dirname(out),{recursive:true});fs.copyFileSync(src,out);
   }
 }
}
write(path.join(base,'assets/fonts/fonts.css'),fontCss);
for(const name of ['al-bayt-circular-seal.svg','al-bayt-circular-seal.jpg','favicon.ico']){
 fs.copyFileSync(path.join(workspace,'brand/assets',name),path.join(base,'assets',name));
}
write(path.join(base,'assets/PROVENANCE.md'),'# Asset provenance\n\nSeal and favicon: copies from the workspace brand/assets directory. The existing website header uses a text wordmark; the seal is a supplied brand asset, not an image used by Header.tsx.\n\nFonts: existing Inter (100–900) and Playfair Display (400–900), normal-style WOFF2 subsets copied from the webapp Next.js build cache; font-face declarations preserve original unicode ranges and metrics. No network font request is needed. These are third-party font assets, not newly authored artwork. Source families: https://fonts.google.com/specimen/Inter and https://fonts.google.com/specimen/Playfair+Display. Retain upstream font licence notices when packaging the final RMS distribution.\n\nDish and hero photography are referenced by Sanity records, not stored as source assets. This package does not include customer data, credentials, downloaded restaurant photographs or map content. Preview layouts use clearly labelled sample menu content.\n');
let md='# Complete source inventory\n\nGenerated from the current source. These are source expressions, including conditional branches, not guaranteed computed browser styles. Helper-generated class strings remain available in the complete snapshots.\n\n';
for(const c of inventory){md+='## '+c.file+'\n\n[Exact source](../reference/webapp/'+c.file+')\n\n'+(c.props.length?'```ts\n'+c.props.join('\n')+'\n```\n\n':'No declared Props alias; inspect source for inline or route props.\n\n')+'### Class expressions\n\n';for(const x of c.classes)md+='- Line '+x.line+': `'+x.expression.replaceAll('`','').replace(/\s+/g,' ')+'`\n';md+='\n### Events and accessibility attributes\n\n';for(const x of c.events)md+='- Line '+x.line+': `'+x.name+'='+x.value.replaceAll('`','').replace(/\s+/g,' ')+'`\n';md+='\n';}
write(path.join(base,'docs/source-inventory.md'),md);
const luminance=hex=>{const c=hex.replace('#','').match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
const contrast=(a,b)=>{let x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const pairs=[['Midnight on cream',colors.midnight,colors.cream],['Midnight on gold',colors.midnight,colors.gold],['Gold on white',colors.gold,'#FFFFFF'],['Gold on cream',colors.gold,colors.cream],['Warm gray on white',colors['warm-gray'],'#FFFFFF'],['Warm gray on cream',colors['warm-gray'],colors.cream],['Warm gray on midnight',colors['warm-gray'],colors.midnight],['Terracotta on cream',colors.terracotta,colors.cream],['Sand border on white',colors.sand,'#FFFFFF'],['RMS muted on cream','#706758',colors.cream],['RMS accent on cream','#80621F',colors.cream],['RMS danger on cream','#9D4029',colors.cream],['RMS control border on cream','#938675',colors.cream]].map(([name,fg,bg])=>({name,fg,bg,ratio:Number(contrast(fg,bg).toFixed(2)),normalTextAA:contrast(fg,bg)>=4.5,largeTextAA:contrast(fg,bg)>=3}));
write(path.join(base,'reference/contrast.json'),JSON.stringify(pairs,null,2));
console.log(JSON.stringify({files:manifest.length,tsx:inventory.length,utilities:observed.length,contrast:pairs},null,2));
