import urllib.request,json,http.cookiejar
base='http://127.0.0.1:8080'
jar=http.cookiejar.CookieJar();op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))
for path in ['/','/dashboard','/planner']:
 r=op.open(base+path); html=r.read().decode(); assert r.status==200 and 'StudyTrack' in html and 'Alturos' not in html; print(path,'OK')
r=json.load(op.open(base+'/api')); token=r['csrf'];assert r['state'] is None
state={'tasks':[{'id':'test-assignment','title':'QA assignment','subject':'Quality assurance','type':'Project','due':'2026-10-10','priority':'High','notes':'Test persistence','steps':[{'id':'test-step','title':'Verify persistence','done':False,'date':'2026-10-05','minutes':25}]}],'sessions':[]}
def post(value,csrf=token):
 req=urllib.request.Request(base+'/api',data=json.dumps({'state':value}).encode(),headers={'Content-Type':'application/json','X-CSRF-Token':csrf});return op.open(req)
assert json.load(post(state))['saved'];assert json.load(op.open(base+'/api'))['state']==state
state['tasks'][0]['steps'][0]['done']=True;post(state);assert json.load(op.open(base+'/api'))['state']['tasks'][0]['steps'][0]['done'];print('Create, save, complete, read back: OK')
try:post(state,'invalid');raise AssertionError('CSRF accepted')
except urllib.error.HTTPError as e:assert e.code==403;print('CSRF rejection: OK')
state['tasks'][0]['due']='2026-99-99'
try:post(state);raise AssertionError('Invalid date accepted')
except urllib.error.HTTPError as e:assert e.code==422;print('Invalid date rejection: OK')
assert json.load(op.open(base+'/api'))['state']['tasks'][0]['due']=='2026-10-10'
for path in ['/assets/style.css','/assets/workspace.css','/assets/tailwind.css','/assets/app.js','/assets/study.js','/assets/studytrack-logo.png']:
 assert op.open(base+path).status==200
print('All local assets: OK')
