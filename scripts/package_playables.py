"""Package a built Playables candidate reproducibly without adding network dependencies.
Build first with npm run build:playables. This checks structure, not official certification.
"""
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED
from html.parser import HTMLParser
import hashlib,json,posixpath,re
ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'dist-playables'
OUT=ROOT/'release'
VERSION=json.loads((ROOT/'package.json').read_text())['version']
SDK='https://www.youtube.com/game_api/v1'
MIB=1024*1024
MAX_FILE=30*MIB
SHOULD_FILE=512*1024

class Entry(HTMLParser):
 def __init__(self):super().__init__();self.scripts=[];self.local=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if tag=='script' and 'src' in a:self.scripts.append(a['src'])
  for key in ('src','href'):
   value=a.get(key)
   if value and value!=SDK:self.local.append(value)

def checked_relative(value):
 if not value or value.startswith(('/', '\\', '#')) or re.match(r'^[A-Za-z][A-Za-z0-9+.-]*:',value):
  raise ValueError('Non-relative path: '+value)
 normalized=posixpath.normpath(value)
 if normalized.startswith('../') or normalized=='..':raise ValueError('Uncontained path: '+value)
 return normalized

if not (SOURCE/'index.html').is_file():raise SystemExit('Run npm run build:playables first')
files=sorted(p for p in SOURCE.rglob('*') if p.is_file())
assert files and len(files)<=8000
assert not any(p.is_symlink() for p in files)
entry=Entry();entry.feed((SOURCE/'index.html').read_text())
assert entry.scripts and entry.scripts[0]==SDK and entry.scripts.count(SDK)==1,'SDK must be first script and appear once'
for name in entry.local:
 assert (SOURCE/checked_relative(name)).is_file(),f'Missing local dependency: {name}'
assert (SOURCE/'third-party/three-LICENSE.txt').is_file(),'Missing third party license'
# Conservative all-files budget (an upper bound on static bytes initially available).
sizes={p.relative_to(SOURCE).as_posix():p.stat().st_size for p in files}
assert sum(sizes.values())<30*MIB and max(sizes.values())<MAX_FILE
OUT.mkdir(exist_ok=True)
archive=OUT/f'sproutweave-{VERSION}-playables.zip'
with ZipFile(archive,'w',compression=ZIP_DEFLATED,compresslevel=9) as z:
 for p in files:
  name=p.relative_to(SOURCE).as_posix()
  assert checked_relative(name)==name
  info=ZipInfo(name,(1980,1,1,0,0,0));info.compress_type=ZIP_DEFLATED;info.external_attr=0o100644<<16
  z.writestr(info,p.read_bytes(),compress_type=ZIP_DEFLATED,compresslevel=9)
with ZipFile(archive) as z:
 assert z.testzip() is None
 assert z.namelist()==list(sizes)
 for name in sizes:assert z.read(name)==(SOURCE/name).read_bytes()
report={'version':VERSION,'entrypoint':'index.html','archive':archive.name,'sha256':hashlib.sha256(archive.read_bytes()).hexdigest(),'zip_bytes':archive.stat().st_size,'static_bytes':sum(sizes.values()),'largest_bytes':max(sizes.values()),'files':sizes,'all_files_under_512KiB':max(sizes.values())<SHOULD_FILE,'sdk_first':True,'status':'LOCAL_PACKAGE_PASS','official_certification':False}
(OUT/'playables-package-report.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
