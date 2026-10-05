from pathlib import Path
from zipfile import ZipFile,ZIP_DEFLATED
root=Path.cwd(); out=root.parent/'StudyTrack-Manager-Prototype.zip'
with ZipFile(out,'w',ZIP_DEFLATED) as z:
 for p in root.rglob('*'):
  rel=p.relative_to(root)
  if not p.is_file() or any(x in rel.parts for x in ['node_modules','.git','.sites-runtime','.openai','dist']):continue
  if rel.parts[0]=='data' and p.name!='.gitkeep':continue
  if p.name=='reference.jpg' or p.suffix=='.log':continue
  z.write(p,Path('studytrack-manager')/rel)
print(out)
