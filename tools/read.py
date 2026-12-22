"""Local text preview. Run from the project root. Never executes document content."""
import sys, re, subprocess, shutil, zipfile
from pathlib import Path
import xml.etree.ElementTree as ET

root=Path(__file__).resolve().parent.parent
if len(sys.argv)<2:
    sys.exit('python tools/read.py "materials/文件" [起页 [止页]]')
path=Path(sys.argv[1]).resolve()
if not any(root/d in path.parents for d in ('materials','material')):
    sys.exit('只读材料目录')
start=int(sys.argv[2]) if len(sys.argv)>2 else 1
end=int(sys.argv[3]) if len(sys.argv)>3 else start+9
if start<1 or end<start:
    sys.exit('页码从 1 开始')
if hasattr(sys.stdout,'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
def out(i,t):
    if start<=i<=end:
        print('---',i,'---')
        print(t.strip() or '[未提取到文本，请查看原页或 OCR]')
def lines(t):
    for i in range(0,len(t),40):
        out(i//40+1,'\n'.join(t[i:i+40]))
ext=path.suffix.lower()
if ext=='.pdf':
    if not shutil.which('pdftotext'):
        sys.exit('未检测到 pdftotext。请用代理的 PDF 阅读能力或已有工具。')
    data=subprocess.check_output(['pdftotext','-f',str(start),'-l',str(end),'-layout','-enc','UTF-8',str(path),'-']).decode()
    for i,page in enumerate(data.rstrip('\f').split('\f'),start):
        out(i,page)
elif ext in ('.pptx','.docx'):
    with zipfile.ZipFile(path) as z:
        def paragraphs(name):
            if z.getinfo(name).file_size>32000000:
                sys.exit('XML 太大，请使用其他文档工具')
            data=z.read(name)
            if b'<!DOCTYPE' in data.upper():
                sys.exit('非常规 XML，请用其他方式查看')
            return [''.join(t.text or '' for t in p.iter() if t.tag.endswith('}t')) for p in ET.fromstring(data).iter() if p.tag.endswith('}p')]
        if ext=='.docx':
            lines(paragraphs('word/document.xml'))
        else:
            nums=sorted(int(m[1]) for name in z.namelist() if (m:=re.fullmatch('ppt/slides/slide([0-9]+).xml',name)))
            for i in nums:
                if start<=i<=end:
                    out(i,'\n'.join(paragraphs('ppt/slides/slide%d.xml'%i)))
elif ext in ('.txt','.md','.csv','.tsv','.sql','.py','.java','.html','.css','.js','.cpp','.json'):
    data=path.read_bytes()
    try: text=data.decode('utf-8-sig')
    except UnicodeError: text=data.decode('gb18030',errors='replace')
    lines(text.splitlines())
else:
    sys.exit('请用代理的原生阅读工具查看此格式')
