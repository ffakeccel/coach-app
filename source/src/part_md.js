// ---------- Markdown ----------
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function inline(s){
  const codes=[];
  s=s.replace(/`([^`]+)`/g,(m,c)=>{codes.push(c);return '\u0000'+(codes.length-1)+'\u0000'});
  s=esc(s);
  s=s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener">$1</a>');
  s=s.replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>');
  s=s.replace(/(^|[^*])\*([^*\s][^*]*)\*/g,'$1<em>$2</em>');
  s=s.replace(/~~([^~]+)~~/g,'<del>$1</del>');
  s=s.replace(/\u0000(\d+)\u0000/g,(m,i)=>'<code>'+esc(codes[+i])+'</code>');
  return s;
}
function md(src){
  const lines=src.replace(/\r/g,'').split('\n');let out='',i=0;
  const isTableSep=l=>/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(l);
  const cells=l=>l.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>inline(c.trim()));
  while(i<lines.length){
    let l=lines[i];
    if(/^\s*```/.test(l)){let b=[];i++;while(i<lines.length&&!/^\s*```/.test(lines[i]))b.push(lines[i++]);i++;out+='<pre><code>'+esc(b.join('\n'))+'</code></pre>';continue}
    if(/^\s*$/.test(l)){i++;continue}
    let m;
    if(m=l.match(/^\s*(#{1,6})\s+(.*)$/)){const n=Math.min(m[1].length+1,4);out+=`<h${n}>${inline(m[2])}</h${n}>`;i++;continue}
    if(/^\s*([-*_])\s*\1\s*\1[\s\1]*$/.test(l)){out+='<hr>';i++;continue}
    if(l.includes('|')&&i+1<lines.length&&isTableSep(lines[i+1])){
      let h=cells(l);i+=2;let rows=[];while(i<lines.length&&lines[i].includes('|')&&lines[i].trim())rows.push(cells(lines[i++]));
      out+='<div class="tbl"><table><thead><tr>'+h.map(c=>'<th>'+c+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';continue}
    if(/^\s*>/.test(l)){let b=[];while(i<lines.length&&/^\s*>/.test(lines[i]))b.push(lines[i++].replace(/^\s*>\s?/,''));out+='<blockquote>'+md(b.join('\n'))+'</blockquote>';continue}
    if(/^\s*([-*+]|\d+[.)])\s+/.test(l)){
      const ordered=/^\s*\d+[.)]/.test(l);let items=[];
      while(i<lines.length&&(/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])||(/^\s{2,}\S/.test(lines[i])&&items.length))){
        const ln=lines[i];
        if(/^\s{2,}([-*+]|\d+[.)])\s+/.test(ln)&&items.length){items[items.length-1].sub.push(ln.trim());}
        else if(/^\s*([-*+]|\d+[.)])\s+/.test(ln)) items.push({t:ln.replace(/^\s*([-*+]|\d+[.)])\s+/,''),sub:[]});
        else items[items.length-1].t+=' '+ln.trim();
        i++;
      }
      const tag=ordered?'ol':'ul';
      out+=`<${tag}>`+items.map(it=>'<li>'+inline(it.t)+(it.sub.length?md(it.sub.join('\n')):'')+'</li>').join('')+`</${tag}>`;continue}
    let p=[];while(i<lines.length&&!/^\s*$/.test(lines[i])&&!/^\s*(#{1,6}\s|```|>|([-*+]|\d+[.)])\s+)/.test(lines[i])&&!(lines[i].includes('|')&&i+1<lines.length&&isTableSep(lines[i+1])))p.push(lines[i++]);
    if(!p.length){p.push(lines[i++]);}
    out+='<p>'+p.map(inline).join('<br>')+'</p>';
  }
  return out;
}
