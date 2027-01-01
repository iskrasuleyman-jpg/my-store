# Обновляет apps.json -> manifest, sw.js и теги установки в каждой игре. Запуск: python3 tools-build-pwa.py
import json,os,re,hashlib
for a in json.load(open('apps.json'))['apps']:
    d=a['web'];i=a['id'];p=d+'index.html'
    s=open(p,encoding='utf-8').read();s=re.sub(r'<!--pwa-->.*?<!--/pwa-->\n?','',s,flags=re.S)
    tag=f'<!--pwa--><link rel="manifest" href="manifest.webmanifest"><link rel="apple-touch-icon" href="../../icons/{i}.jpg"><meta name="apple-mobile-web-app-title" content="{a["name"]}"><meta name="apple-mobile-web-app-capable" content="yes"><script src="../../pwa.js" defer></script><!--/pwa-->\n'
    s=re.sub(r'<link rel="apple-touch-icon"(?! href="\.\./\.\./)[^>]*>\n?','',s).replace('</head>',tag+'</head>',1)
    open(p,'w',encoding='utf-8').write(s)
    json.dump({"name":a['name'],"short_name":a['name'],"start_url":"./","scope":"./","display":"standalone","background_color":a.get('bg','#000000'),"theme_color":a.get('bg','#000000'),"icons":[{"src":f"../../icons/{i}.jpg","sizes":"256x256","type":"image/jpeg"}]},open(d+'manifest.webmanifest','w'),ensure_ascii=False,indent=1)
    files=[];h=hashlib.md5()
    for r,_,fs in os.walk(d):
        for f in sorted(fs):
            q=os.path.join(r,f);rel=os.path.relpath(q,d)
            if rel in('sw.js',) or rel.startswith('asr') or os.path.getsize(q)>6e6: continue
            files.append(rel);h.update(open(q,'rb').read())
    files=['./']+sorted(f for f in files if f!='index.html')
    open(d+'sw.js','w').write('const NAME = "%s-%s";\nconst FILES = %s;\nimportScripts("../../sw-core.js");\n'%(i,h.hexdigest()[:10],json.dumps(files,ensure_ascii=False)))
